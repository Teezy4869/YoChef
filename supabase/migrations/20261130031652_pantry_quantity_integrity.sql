-- =============================================================================
-- Pantry and shopping quantity integrity (20261124155148), audit findings
-- YC-SEC-05 and YC-INV-01..04 (docs/security/YO_CHEF_SECURITY_AUDIT.md,
-- docs/inventory/YO_CHEF_FRIDGE_DATA_AUDIT.md).
--
-- 1. Quantities must be finite. numeric accepts 'NaN' and 'Infinity' and both
--    pass "quantity > 0"; NaN sorts above every number, so "<= 1000000" rejects
--    both. NOT VALID: enforced for every new or changed row, existing rows are
--    not re-checked here (VALIDATE CONSTRAINT once v2 data is checked).
-- 2. convert_pantry_qty() compares NFC-normalized units and knows 'gram' and
--    'mg'. Same unit table as mobile/src/features/pantry/units.ts
--    (supabase/tests/pantry_units.test.mjs checks both agree).
-- 3. add_or_merge_pantry_items() refuses (22023) a unit that cannot be
--    converted to the stock's unit. Before, it silently REPLACED the stock
--    ("500 ml" + "2 hộp" became "2 hộp"). It also refuses non-finite amounts.
-- 4. deduct_pantry_ingredients() skips an item sent without a unit instead of
--    reading its amount in the stock's unit ("2" deducted from "1 lít" deleted
--    the whole stock).
-- Signatures, grants and RLS are unchanged; all functions stay SECURITY INVOKER.
-- =============================================================================

alter table public.user_pantry
  add constraint user_pantry_quantity_finite check (quantity <= 1000000) not valid;
alter table public.shopping_list_items
  add constraint shopping_list_items_quantity_finite check (quantity is null or quantity <= 1000000) not valid;

-- Returns the quantity in p_to_unit, or NULL when either unit is unknown, the
-- units measure different things (mass vs volume), or the amount is not a
-- positive finite number. Spoons are the metric 5 ml / 15 ml convention.
create or replace function public.convert_pantry_qty(
  p_qty       numeric,
  p_from_unit text,
  p_to_unit   text
)
returns numeric
language sql
immutable
set search_path = ''
as $$
  with units (name, dim, factor) as (
    values ('g', 'mass', 1::numeric), ('gam', 'mass', 1), ('gram', 'mass', 1),
           ('mg', 'mass', 0.001), ('kg', 'mass', 1000), ('lạng', 'mass', 100),
           ('ml', 'volume', 1), ('l', 'volume', 1000), ('lít', 'volume', 1000), ('lit', 'volume', 1000),
           ('thìa cà phê', 'volume', 5), ('muỗng cà phê', 'volume', 5),
           ('thìa canh', 'volume', 15), ('muỗng canh', 'volume', 15)
  ),
  k as (
    select normalize(lower(btrim(coalesce(p_from_unit, ''))), nfc) as f,
           normalize(lower(btrim(coalesce(p_to_unit, ''))), nfc) as t
  )
  select case
    -- 'Infinity' < 'NaN' in numeric order, so this rejects both.
    when p_qty is null or not (p_qty > 0 and p_qty < 'Infinity'::numeric) then null
    when k.f = '' or k.t = '' then null
    when k.f = k.t then p_qty
    when uf.dim is null or ut.dim is null or uf.dim <> ut.dim then null
    -- 6 decimals: 1 mg is still 0.000001 kg, never 0.
    else round(p_qty * uf.factor / ut.factor, 6)
  end
  from k
  left join units uf on uf.name = k.f
  left join units ut on ut.name = k.t;
$$;

create or replace function public.add_or_merge_pantry_items(
  p_items             jsonb,
  p_shopping_item_ids uuid[] default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_item       jsonb;
  v_ing_id     uuid;
  v_qty        numeric;
  v_unit       text;
  v_existing   record;
  v_converted  numeric;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'p_items must be a JSON array' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_ing_id := nullif(btrim(coalesce(v_item->>'ingredient_id', '')), '')::uuid;
    v_qty := (v_item->>'quantity')::numeric;
    v_unit := normalize(nullif(btrim(coalesce(v_item->>'unit', '')), ''), nfc);

    if v_ing_id is null or v_qty is null or not (v_qty > 0 and v_qty <= 1000000) or v_unit is null then
      raise exception 'Each pantry item requires ingredient_id, a quantity between 0 and 1000000, and unit'
        using errcode = '22023';
    end if;

    select id, quantity, unit
    into v_existing
    from public.user_pantry
    where user_id = v_uid and ingredient_id = v_ing_id
    for update;

    if not found then
      insert into public.user_pantry (user_id, ingredient_id, quantity, unit)
      values (v_uid, v_ing_id, round(v_qty, 4), v_unit);
    else
      v_converted := public.convert_pantry_qty(v_qty, v_unit, v_existing.unit);
      if v_converted is null then
        -- Never overwrite stock measured in another unit: the caller asks the user.
        raise exception 'unit "%" cannot be converted to the stock unit "%"', v_unit, v_existing.unit
          using errcode = '22023', detail = v_ing_id::text;
      end if;
      update public.user_pantry
      set quantity = round(v_existing.quantity + v_converted, 4)
      where id = v_existing.id;
    end if;
  end loop;

  if p_shopping_item_ids is not null and array_length(p_shopping_item_ids, 1) > 0 then
    delete from public.shopping_list_items sli
    using public.shopping_lists sl
    where sli.shopping_list_id = sl.id
      and sl.user_id = v_uid
      and sli.id = any(p_shopping_item_ids);
  end if;
end;
$$;

create or replace function public.deduct_pantry_ingredients(
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_item      jsonb;
  v_ing_id    uuid;
  v_qty       numeric;
  v_unit      text;
  v_existing  record;
  v_deduct    numeric;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'p_items must be a JSON array' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_ing_id := nullif(btrim(coalesce(v_item->>'ingredient_id', '')), '')::uuid;
    v_qty := (v_item->>'quantity')::numeric;
    v_unit := nullif(btrim(coalesce(v_item->>'unit', '')), '');

    -- No unit: the amount cannot be read in the stock's unit, so nothing is deducted.
    if v_ing_id is not null and v_unit is not null then
      select id, quantity, unit
      into v_existing
      from public.user_pantry
      where user_id = v_uid and ingredient_id = v_ing_id
      for update;

      if found then
        v_deduct := public.convert_pantry_qty(v_qty, v_unit, v_existing.unit);
        if v_deduct is not null then
          if v_existing.quantity <= v_deduct then
            delete from public.user_pantry where id = v_existing.id;
          else
            update public.user_pantry
            set quantity = round(v_existing.quantity - v_deduct, 4)
            where id = v_existing.id;
          end if;
        end if;
      end if;
    end if;
  end loop;
end;
$$;

revoke all on function public.convert_pantry_qty(numeric, text, text) from public, anon, authenticated;
revoke all on function public.add_or_merge_pantry_items(jsonb, uuid[]) from public, anon, authenticated;
revoke all on function public.deduct_pantry_ingredients(jsonb) from public, anon, authenticated;
grant execute on function public.convert_pantry_qty(numeric, text, text) to authenticated;
grant execute on function public.add_or_merge_pantry_items(jsonb, uuid[]) to authenticated;
grant execute on function public.deduct_pantry_ingredients(jsonb) to authenticated;
