// scripts/finish_catalog.mjs: the owner-approved data write, rehearsed on PGlite.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildSql } from '../../scripts/finish_catalog.mjs';
import { admin, as, createDatabase } from './harness.mjs';

describe('finish_catalog data script', () => {
  let db;
  before(async () => {
    db = await createDatabase();
    await admin(db, `insert into public.categories (slug, name) values ('mon_chinh', 'Món chính')`);
    await admin(db, `insert into public.ingredients (slug, name, pantry_group) values
      ('thit-lon-nac', 'Thịt lợn nạc', 'meat_seafood'), ('mo-nuoc', 'Mỡ nước', 'meat_seafood'),
      ('nuoc', 'Nước', 'dry_other'), ('ca-rot', 'Cà rốt', 'vegetables'), ('thit-cho', 'Thịt chó', 'meat_seafood')`);
    // An editor's own mapping.
    await admin(db, `insert into public.ingredient_nutrition (ingredient_id, basis, energy_kcal, protein_g, fat_g, carbs_g, sodium_mg, provider, external_id, mapping_status, verified_at)
      select id, 'per_100g', case slug when 'ca-rot' then 48 else 900 end, 0, 100, 0, 0, 'usda', '1', 'VERIFIED', now() from public.ingredients where slug in ('ca-rot', 'mo-nuoc')`);
    await admin(db, `update public.ingredient_nutrition set external_id = '2258586', saturated_fat_g = 0.5 where energy_kcal = 48`);
    const recipe = async (slug, lard) => {
      await admin(db, `insert into public.recipes (slug, name, category_id, default_servings, status, published_at)
        select $1, $1, id, 2, 'published', now() from public.categories`, [slug]);
      await admin(db, `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis)
        select r.id, i.id, i.n, case i.slug when 'mo-nuoc' then $2::numeric when 'nuoc' then 1 else 2 end,
               case i.slug when 'mo-nuoc' then 'g' when 'nuoc' then 'lít' when 'ca-rot' then 'củ' else 'kg' end, 'book'
        from public.recipes r, (select *, row_number() over (order by slug) n from public.ingredients where slug not in ('thit-lon-nac', 'thit-cho')) i
        where r.slug = $1`, [slug, lard]);
    };
    await recipe('900-thuong', 20);
    await recipe('901-ran-ngap-dau', 200);
    // Dishes of nutrition_dishes.json: less fat eaten than the book's pot, a bigger batch, a food USDA lacks.
    await recipe('074-chim-bo-cau-quay', 600);
    await recipe('231-banh-troi', 20);
    await admin(db, `update public.recipes set default_servings = 4 where slug = '231-banh-troi'`);
    await recipe('079-thit-cho-hap', 20);
    await admin(db, `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis)
      select r.id, i.id, 9, 100, 'g', 'book' from public.recipes r, public.ingredients i where r.slug = '079-thit-cho-hap' and i.slug = 'thit-cho'`);
    await admin(db, `insert into auth.users (email) values ('cook@example.test')`);
    await admin(db, `insert into public.user_pantry (user_id, ingredient_id, quantity, unit)
      select u.id, i.id, 5, x.unit from auth.users u, public.ingredients i,
        (values ('mo-nuoc', 'g'), ('mo-nuoc', 'thìa canh'), ('thit-lon-nac', 'kg')) x (slug, unit) where i.slug = x.slug`);
    await db.exec(buildSql());
    await db.exec(buildSql()); // safe to run again
  });
  after(() => db?.close());

  it('publishes plausible estimates only', async () => {
    const pub = await as(db, 'anon', null, `select r.slug, n.per_serving ->> 'energy_kcal' as k, n.per_serving ->> 'saturated_fat_g' as sat
      from public.recipe_nutrition n join public.recipes r on r.id = n.recipe_id order by r.slug`);
    // 20 g lard x 9 + 2 carrots x 100 g x 0.48, for 2 people; the water is left out.
    assert.deepEqual(pub.rows.map((r) => [r.slug, Number(r.k)]), [
      ['074-chim-bo-cau-quay', 295.5], // 55 g of the 600 g lard
      ['079-thit-cho-hap', 280], // plus 100 g of dog meat
      ['231-banh-troi', 27.6], // 10 people, not 4
      ['900-thuong', 138],
    ]);
    assert.equal(pub.rows[1].sat, null);
  });

  it('fixes the servings and notes of the batch dishes, for editors too', async () => {
    const [row] = await admin(db, `select r.default_servings, r.serving_note, n.reason_codes from public.recipes r join public.recipe_nutrition n on n.recipe_id = r.id where r.slug = '231-banh-troi'`);
    assert.equal(row.default_servings, 10);
    assert.match(row.serving_note, /10 phần/);
    assert.ok(row.reason_codes.includes('estimated_input'));
  });

  it('fills only the blank secondary values', async () => {
    const [row] = await admin(db, `select n.saturated_fat_g::float as sat, n.sugar_g::float as sugar from public.ingredient_nutrition n join public.ingredients i on i.id = n.ingredient_id where i.slug = 'ca-rot'`);
    assert.deepEqual(row, { sat: 0.5, sugar: 4.74 });
  });

  it('leaves one row without an amount per spice in a pantry, and nothing else changed', async () => {
    const rows = await admin(db, `select i.slug, p.quantity::float as q, p.unit from public.user_pantry p join public.ingredients i on i.id = p.ingredient_id order by i.slug`);
    assert.deepEqual(rows, [{ slug: 'mo-nuoc', q: null, unit: null }, { slug: 'thit-lon-nac', q: 5, unit: 'kg' }]);
  });

  it("keeps the editor's own mapping and sorts the pantry groups", async () => {
    const rows = await admin(db, `select i.name, i.pantry_group, n.energy_kcal::float as k, n.mapping_status from public.ingredients i join public.ingredient_nutrition n on n.ingredient_id = i.id order by i.slug`);
    assert.deepEqual(rows, [
      { name: 'Cà rốt', pantry_group: 'vegetables', k: 48, mapping_status: 'VERIFIED' },
      { name: 'Mỡ nước', pantry_group: 'spices', k: 900, mapping_status: 'VERIFIED' },
      { name: 'Nước', pantry_group: 'self_prepared', k: null, mapping_status: 'UNAVAILABLE' },
      { name: 'Thịt lợn nạc', pantry_group: 'meat_seafood', k: 143, mapping_status: 'VERIFIED' },
    ]);
  });
});
