-- A pantry row may have no amount: quantity and unit both NULL mean "the user has
-- it", for what is never measured (spices, "to taste"). One such row per ingredient,
-- beside any measured rows. It never converts, so it is never deducted; the user
-- deletes it when it runs out.
--
-- add_or_merge_pantry_items() accepts an item without quantity and unit. The rest of
-- it, its signature, the table grants and RLS are unchanged.

alter table public.user_pantry
  alter column quantity drop not null,
  alter column unit drop not null,
  add constraint user_pantry_quantity_with_unit check ((quantity is null) = (unit is null)),
  drop constraint user_pantry_user_ingredient_unit_unique,
  add constraint user_pantry_user_ingredient_unit_unique unique nulls not distinct (user_id, ingredient_id, unit);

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

    -- Neither amount nor unit: the user has it, whatever the amount.
    if v_ing_id is not null and v_qty is null and v_unit is null then
      insert into public.user_pantry (user_id, ingredient_id)
      values (v_uid, v_ing_id)
      on conflict do nothing;
      continue;
    end if;

    if v_ing_id is null or v_qty is null or not (v_qty > 0 and v_qty <= 1000000) or v_unit is null then
      raise exception 'Each pantry item requires ingredient_id, a quantity between 0 and 1000000, and unit'
        using errcode = '22023';
    end if;

    select id, quantity, unit
    into v_existing
    from public.user_pantry
    where user_id = v_uid and ingredient_id = v_ing_id
      and public.convert_pantry_qty(v_qty, v_unit, unit) is not null
    order by created_at, id
    limit 1
    for update;

    if not found then
      insert into public.user_pantry (user_id, ingredient_id, quantity, unit)
      values (v_uid, v_ing_id, round(v_qty, 4), v_unit);
    else
      v_converted := public.convert_pantry_qty(v_qty, v_unit, v_existing.unit);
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

revoke all on function public.add_or_merge_pantry_items(jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.add_or_merge_pantry_items(jsonb, uuid[]) to authenticated;
