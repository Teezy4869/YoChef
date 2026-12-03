-- =============================================================================
-- Verified per-ingredient unit conversions for the pantry (fridge audit
-- YC-INV-06, docs/inventory/YO_CHEF_FRIDGE_DATA_AUDIT.md).
--
-- Converting volume or pieces to grams needs a per-ingredient factor (1 thìa
-- canh of milk and of flour weigh differently). The only trustworthy factors
-- YoChef has are the ones editors enter and verify, with a source and a
-- method, in nutrition_unit_conversions (4.3). That table is editor-only and
-- holds verified_by (which would reveal staff accounts), so signed-in users get
-- just the three values they need, and only for VERIFIED ingredient rows.
-- Global rows are left out: mass units are definitions the app already knows.
-- =============================================================================

create or replace function public.get_verified_unit_conversions(p_ingredient_ids uuid[])
returns table (ingredient_id uuid, unit text, grams_per_unit numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select c.ingredient_id, c.unit, c.grams_per_unit
  from public.nutrition_unit_conversions c
  where c.verified_at is not null
    and c.ingredient_id = any (coalesce(p_ingredient_ids, '{}'::uuid[]))
  order by c.ingredient_id, c.unit
  limit 1000;
$$;

revoke all on function public.get_verified_unit_conversions(uuid[]) from public, anon, authenticated;
grant execute on function public.get_verified_unit_conversions(uuid[]) to authenticated;
