-- Nutrition is an estimate for the reader: a required line without an amount ("vừa
-- ăn") or whose ingredient is UNAVAILABLE (water, MSG) no longer turns every total
-- into NULL. It is left out, stays listed in the breakdown and lowers completeness.
-- Every other gap (no mapping, no conversion) still blocks the totals.

create or replace function private.compute_recipe_nutrition(p_recipe_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  keys       text[] := array['energy_kcal', 'protein_g', 'fat_g', 'carbs_g', 'sodium_mg', 'saturated_fat_g', 'fiber_g', 'sugar_g'];
  mandatory  text[] := array['energy_kcal', 'protein_g', 'fat_g', 'carbs_g', 'sodium_mg'];
  v_servings int;
  rec        record;
  v_reasons  text[];
  v_all      text[] := '{}';
  v_grams    numeric;
  v_factor   numeric;
  v_any_unverified boolean;
  v_row      jsonb;
  v_totals   jsonb := '{}'::jsonb;
  v_known    int := 0;
  v_required int := 0;
  v_breakdown jsonb := '[]'::jsonb;
  v_optional uuid[] := '{}';
  v_blocked  boolean := false;
  v_status   text;
  v_per      jsonb;
  k          text;
  v_val      numeric;
begin
  select r.default_servings into v_servings from public.recipes r where r.id = p_recipe_id;
  foreach k in array keys loop
    v_totals := v_totals || jsonb_build_object(k, 0);
  end loop;

  for rec in
    select ri.ingredient_id, ri.quantity, lower(btrim(ri.unit)) as unit, ri.quantity_basis, ri.is_optional, i.name,
           n.mapping_status, n.basis, to_jsonb(n) as nutrition
    from public.recipe_ingredients ri
    join public.ingredients i on i.id = ri.ingredient_id
    left join public.ingredient_nutrition n on n.ingredient_id = ri.ingredient_id
    where ri.recipe_id = p_recipe_id
    order by ri.sort_order
  loop
    if rec.is_optional then
      v_optional := v_optional || rec.ingredient_id;
      continue;
    end if;
    v_required := v_required + 1;
    v_reasons := '{}';
    v_grams := null;

    if rec.quantity is null then
      v_reasons := array_append(v_reasons, 'missing_quantity');
    elsif rec.quantity <= 0 then
      v_reasons := array_append(v_reasons, 'invalid_quantity');
    elsif rec.unit is null or rec.unit = '' then
      v_reasons := array_append(v_reasons, 'missing_unit');
    else
      -- A verified ingredient rule wins, then a verified global rule.
      select c.grams_per_unit into v_factor
      from public.nutrition_unit_conversions c
      where c.unit = rec.unit and c.verified_at is not null
        and (c.ingredient_id = rec.ingredient_id or c.ingredient_id is null)
      order by c.ingredient_id nulls last
      limit 1;
      if v_factor is null then
        select exists (
          select 1 from public.nutrition_unit_conversions c
          where c.unit = rec.unit and (c.ingredient_id = rec.ingredient_id or c.ingredient_id is null)
        ) into v_any_unverified;
        v_reasons := array_append(v_reasons, case when v_any_unverified then 'unverified_conversion' else 'no_verified_conversion' end);
      else
        v_grams := rec.quantity * v_factor;
      end if;
    end if;

    if rec.mapping_status is null or rec.mapping_status = 'UNMAPPED' then
      v_reasons := array_append(v_reasons, 'unmapped_nutrition');
    elsif rec.mapping_status = 'UNAVAILABLE' then
      v_reasons := array_append(v_reasons, 'unavailable_nutrition');
    elsif rec.mapping_status <> 'VERIFIED' or rec.basis is null then
      v_reasons := array_append(v_reasons, 'unverified_mapping');
    end if;

    if v_reasons && array['missing_quantity', 'unavailable_nutrition'] then
      -- "To taste", or no food data exists (water, MSG): left out of the totals, listed in the breakdown.
      null;
    elsif cardinality(v_reasons) > 0 then
      -- This ingredient cannot contribute: every total becomes unknown.
      v_blocked := true;
    else
      foreach k in array keys loop
        v_val := (rec.nutrition ->> k)::numeric;
        if v_val is null then
          v_totals := jsonb_set(v_totals, array[k], 'null'::jsonb);
          if k = any (mandatory) then
            v_reasons := array_append(v_reasons, 'missing_nutrient');
          end if;
        else
          v_known := v_known + 1;
          if v_totals -> k <> 'null'::jsonb then
            v_totals := jsonb_set(v_totals, array[k], to_jsonb((v_totals ->> k)::numeric + v_grams / 100 * v_val));
          end if;
        end if;
      end loop;
    end if;

    v_all := v_all || v_reasons;
    v_breakdown := v_breakdown || jsonb_build_object(
      'ingredient_id', rec.ingredient_id, 'name', rec.name, 'grams', v_grams, 'reasons', to_jsonb(v_reasons));
  end loop;

  if v_blocked then
    foreach k in array keys loop
      v_totals := jsonb_set(v_totals, array[k], 'null'::jsonb);
    end loop;
  end if;

  if v_required = 0 or v_servings is null or v_servings <= 0 or v_known = 0 then
    v_status := 'NOT_CALCULATED';
    if v_servings is null or v_servings <= 0 then
      v_all := array_append(v_all, 'invalid_servings');
    end if;
  elsif v_blocked or exists (select 1 from unnest(mandatory) m where v_totals -> m = 'null'::jsonb) then
    v_status := 'INCOMPLETE';
  else
    v_status := 'CALCULATED';
  end if;

  -- Per serving from the unrounded totals, then one decimal, half away from zero (numeric round).
  if v_status <> 'NOT_CALCULATED' and v_servings > 0 then
    v_per := '{}'::jsonb;
    foreach k in array keys loop
      v_per := v_per || jsonb_build_object(k,
        case when v_totals -> k = 'null'::jsonb then null
             else round((v_totals ->> k)::numeric / v_servings, 1) end);
    end loop;
  end if;
  foreach k in array keys loop
    if v_totals -> k <> 'null'::jsonb then
      v_totals := jsonb_set(v_totals, array[k], to_jsonb(round((v_totals ->> k)::numeric, 1)));
    end if;
  end loop;

  select coalesce(array_agg(distinct x order by x), '{}') into v_all from unnest(v_all) x;
  return jsonb_build_object(
    'status', v_status,
    'totals', v_totals,
    'per_serving', v_per,
    'completeness', case when v_required = 0 then 0 else round(v_known::numeric / (v_required * 8), 4) end,
    'reason_codes', to_jsonb(v_all),
    'breakdown', v_breakdown,
    'excluded_optional', to_jsonb(v_optional)
  );
end;
$$;

revoke all on function private.compute_recipe_nutrition(uuid) from public, anon, authenticated;
