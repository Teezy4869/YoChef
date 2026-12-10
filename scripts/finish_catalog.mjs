#!/usr/bin/env node
// Catalog data fixes and estimated nutrition for YoChef v2 (December 2026 demo).
// Data only, safe to run again. Needs migrations 20261210041749 (nutrition) and 20261210083120 (groups).
//
//   node scripts/finish_catalog.mjs           # dry run: prints the SQL, writes nothing
//   node scripts/finish_catalog.mjs --apply   # owner-approved write to v2
//   ... --groups                              # only the pantry groups and spices
//
// scripts/data/nutrition_estimates.json holds USDA SR Legacy values per 100 g (scaled to
// the edible share where "note" says so) and grams per unit. The unit weights and the
// foods noted "gần đúng" are estimates, not measurements. An editor's own mapping or
// conversion is never overwritten.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { V2_REF } from './lib/v2.mjs';

// "Tự chuẩn bị": never missing, never on the shopping list.
const SELF_PREPARED = [
  'Nước', 'Nước lã', 'Nước lọc', 'Nước sôi', 'Nước ấm', 'Nước sạch',
  'Than hoa', 'Giấy bạc', 'Xiên tre', 'Lạt tre', 'Lạt buộc', 'Ống bương to', 'Tro bếp', 'Lá gói',
];
const SPICES = ['Mỡ nước', 'Húng lìu'];
const VEGETABLES = ['Húng quế', 'Rau quế'];
const HIDDEN_RECIPES = [
  '079-thit-cho-hap', '080-thit-cho-xao-lan', '081-thit-cho-nuong-cha',
  '082-doi-long-cho', '083-xao-cho', '084-thit-cho-nau-dua-man',
];
// The main meat or fish is "vừa ăn", so the total would miss most of the dish.
const NO_MAIN_AMOUNT = ['097-ca-xao-hanh-nam', '153-dau-phu-cuon-tom', '159-canh-ca-nau-chua-kieu-mien-nam'];

const str = (s) => `'${String(s).replace(/'/g, "''")}'`;
const list = (xs) => xs.map(str).join(', ');
const json = (x) => `${str(JSON.stringify(x))}::jsonb`;

const GROUPS_SQL = [['self_prepared', SELF_PREPARED], ['spices', SPICES], ['vegetables', VEGETABLES]]
  .map(([group, names]) => `update public.ingredients set pantry_group = '${group}'
where name in (${list(names)}) and pantry_group <> '${group}';
`).join('') + `
-- A spice in someone's pantry is there or out: old amounts become one row without an amount.
insert into public.user_pantry (user_id, ingredient_id)
select distinct p.user_id, p.ingredient_id
from public.user_pantry p join public.ingredients i on i.id = p.ingredient_id
where i.pantry_group = 'spices' and p.quantity is not null
on conflict do nothing;
delete from public.user_pantry p using public.ingredients i
where i.id = p.ingredient_id and i.pantry_group = 'spices' and p.quantity is not null;
`;

export function buildSql() {
  const data = JSON.parse(readFileSync(new URL('./data/nutrition_estimates.json', import.meta.url), 'utf8'));
  return `
begin;

${GROUPS_SQL}
-- Borax is banned in food.
delete from public.recipe_ingredients ri using public.recipes r, public.ingredients i
where r.id = ri.recipe_id and i.id = ri.ingredient_id and r.slug = '183-canh-bong-ca-nau-tha' and i.name = 'Hàn the';
update public.recipe_steps st set instruction = replace(st.instruction, ' (và hàn the nếu dùng)', '')
from public.recipes r
where r.id = st.recipe_id and r.slug = '183-canh-bong-ca-nau-tha' and st.instruction like '%(và hàn the nếu dùng)%';

update public.recipes set status = 'archived'
where slug in (${list(HIDDEN_RECIPES)}) and status = 'published';

insert into public.ingredient_nutrition as n
  (ingredient_id, basis, energy_kcal, protein_g, fat_g, carbs_g, sodium_mg, saturated_fat_g, fiber_g, sugar_g,
   provider, external_id, description, data_type, preparation_state, source_version, retrieved_at, mapping_status, verified_at)
select i.id, 'per_100g', (x.nutrients ->> 'energy_kcal')::numeric, (x.nutrients ->> 'protein_g')::numeric,
       (x.nutrients ->> 'fat_g')::numeric, (x.nutrients ->> 'carbs_g')::numeric, (x.nutrients ->> 'sodium_mg')::numeric,
       (x.nutrients ->> 'saturated_fat_g')::numeric, (x.nutrients ->> 'fiber_g')::numeric, (x.nutrients ->> 'sugar_g')::numeric,
       'usda', x.fdc_id, x.description, 'SR Legacy', x.note, 'SR Legacy 2019-04-01', now(), 'VERIFIED', now()
from jsonb_to_recordset(${json(data.foods)}) as x (ingredient text, fdc_id text, description text, note text, nutrients jsonb)
join public.ingredients i on i.name = x.ingredient
on conflict (ingredient_id) do update set
  basis = excluded.basis, energy_kcal = excluded.energy_kcal, protein_g = excluded.protein_g, fat_g = excluded.fat_g,
  carbs_g = excluded.carbs_g, sodium_mg = excluded.sodium_mg, saturated_fat_g = excluded.saturated_fat_g,
  fiber_g = excluded.fiber_g, sugar_g = excluded.sugar_g, provider = excluded.provider, external_id = excluded.external_id,
  description = excluded.description, data_type = excluded.data_type, preparation_state = excluded.preparation_state,
  source_version = excluded.source_version, retrieved_at = excluded.retrieved_at,
  mapping_status = excluded.mapping_status, verified_at = excluded.verified_at
where n.mapping_status not in ('VERIFIED', 'UNAVAILABLE');

insert into public.ingredient_nutrition as n (ingredient_id, mapping_status)
select i.id, 'UNAVAILABLE' from public.ingredients i where i.name in (${list(data.no_data)})
on conflict (ingredient_id) do update set mapping_status = 'UNAVAILABLE'
where n.mapping_status = 'UNMAPPED';

insert into public.nutrition_unit_conversions (ingredient_id, unit, grams_per_unit, source, method, verified_at)
select i.id, x.unit, x.grams, 'Ước tính của nhóm YoChef', 'ước lượng, chưa cân', now()
from jsonb_to_recordset(${json(data.conversions)}) as x (ingredient text, unit text, grams numeric)
join public.ingredients i on i.name = x.ingredient
on conflict (ingredient_id, unit) do nothing;

-- Public only when plausible as one serving: 50-1200 kcal, and not mostly deep-frying fat
-- (the book lists the whole pot of oil). Everything else stays CALCULATED for the editors.
with calc as (
  select r.id, r.slug, private.compute_recipe_nutrition(r.id) as c
  from public.recipes r where r.status = 'published'
), judged as (
  select calc.*,
         c ->> 'status' = 'CALCULATED'
         and (c -> 'per_serving' ->> 'energy_kcal')::numeric between 50 and 1200
         and slug not in (${list(NO_MAIN_AMOUNT)})
         and (select coalesce(sum((b ->> 'grams')::numeric), 0) * 9 / r.default_servings
              from jsonb_array_elements(c -> 'breakdown') b where b ->> 'name' in ('Mỡ nước', 'Dầu ăn')) <= 400 as ok
  from calc join public.recipes r using (id, slug)
)
insert into public.recipe_nutrition as t
  (recipe_id, calculation_version, status, totals, per_serving, completeness, reason_codes, breakdown, excluded_optional,
   calculated_at, verified_at)
select id, '2.0.0', case when ok then 'VERIFIED' else c ->> 'status' end, c -> 'totals', c -> 'per_serving',
       (c ->> 'completeness')::numeric, array(select jsonb_array_elements_text(c -> 'reason_codes')), c -> 'breakdown',
       array(select (jsonb_array_elements_text(c -> 'excluded_optional'))::uuid), now(), case when ok then now() end
from judged
on conflict (recipe_id) do update set
  calculation_version = excluded.calculation_version, status = excluded.status, totals = excluded.totals,
  per_serving = excluded.per_serving, completeness = excluded.completeness, reason_codes = excluded.reason_codes,
  breakdown = excluded.breakdown, excluded_optional = excluded.excluded_optional, calculated_at = excluded.calculated_at,
  verified_by = null, verified_at = excluded.verified_at;

commit;
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const sql = process.argv.includes('--groups') ? `begin;\n${GROUPS_SQL}commit;\n` : buildSql();
  if (!process.argv.includes('--apply')) {
    process.stdout.write(sql);
  } else {
    const dir = mkdtempSync(join(tmpdir(), 'yochef-catalog-'));
    const file = join(dir, 'catalog.sql');
    try {
      writeFileSync(file, sql, 'utf8');
      const win = process.platform === 'win32';
      const r = spawnSync('npx', ['supabase', 'db', 'query', '--linked', '--project-ref', V2_REF, '--file', win ? `"${file}"` : file], {
        stdio: 'inherit',
        shell: win,
      });
      process.exitCode = r.status ?? 1;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
