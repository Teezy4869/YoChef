// Pantry database tests: user_pantry table, RLS, grants, merge, deduct, and recipe matching.
// Run: npm run test:db
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { admin, as, createDatabase } from './harness.mjs';

const INSUFFICIENT_PRIVILEGE = '42501';
const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const INVALID_PARAM = '22023';

let db;
let alice;
let bob;
let ingBeef;
let ingEgg;
let ingSalt;
let pubFull;
let pubPartial;
let stagedRecipe;

before(async () => {
  db = await createDatabase();
  const [{ id: catId }] = await admin(db, `insert into public.categories (slug, name) values ('mon_chinh', 'Món chính') returning id`);
  [{ id: ingBeef }] = await admin(db, `insert into public.ingredients (slug, name, common_units) values ('thit-bo', 'Thịt bò', array['g','kg']) returning id`);
  [{ id: ingEgg }] = await admin(db, `insert into public.ingredients (slug, name, common_units) values ('trung-ga', 'Trứng gà', array['quả']) returning id`);
  [{ id: ingSalt }] = await admin(db, `insert into public.ingredients (slug, name, common_units) values ('muoi', 'Muối', array['g','muỗng cà phê']) returning id`);

  [{ id: pubFull }] = await admin(
    db,
    `insert into public.recipes (slug, name, category_id, default_servings, status, published_at)
     values ('001-bo-ne', 'Bò né', $1, 2, 'published', now()) returning id`,
    [catId],
  );
  await admin(
    db,
    `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis, is_optional)
     values ($1, $2, 1, 300, 'g', 'book', false), ($1, $3, 2, 2, 'quả', 'book', false), ($1, $4, 3, null, null, 'to_taste', true)`,
    [pubFull, ingBeef, ingEgg, ingSalt],
  );

  [{ id: pubPartial }] = await admin(
    db,
    `insert into public.recipes (slug, name, category_id, default_servings, status, published_at)
     values ('002-trung-chien', 'Trứng chiên muối', $1, 2, 'published', now()) returning id`,
    [catId],
  );
  await admin(
    db,
    `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis, is_optional)
     values ($1, $2, 1, 3, 'quả', 'book', false), ($1, $3, 2, 5, 'g', 'book', false)`,
    [pubPartial, ingEgg, ingSalt],
  );

  [{ id: stagedRecipe }] = await admin(
    db,
    `insert into public.recipes (slug, name, category_id, default_servings, status)
     values ('003-staged', 'Món nháp', $1, 2, 'staged') returning id`,
    [catId],
  );
  await admin(
    db,
    `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis, is_optional)
     values ($1, $2, 1, 100, 'g', 'book', false)`,
    [stagedRecipe, ingBeef],
  );

  [{ id: alice }] = await admin(db, `insert into auth.users (email) values ('alice@example.test') returning id`);
  [{ id: bob }] = await admin(db, `insert into auth.users (email) values ('bob@example.test') returning id`);
});

after(async () => {
  await db?.close();
});

describe('user_pantry', () => {
  it('owner can insert, read, update, delete; enforces unique (user_id, ingredient_id, unit) and positive qty', async () => {
    const ins = await as(
      db,
      'authenticated',
      alice,
      `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 500, 'g') returning id`,
      [alice, ingBeef],
    );
    assert.equal(ins.error, null);

    const dup = await as(
      db,
      'authenticated',
      alice,
      `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 200, 'g')`,
      [alice, ingBeef],
    );
    assert.equal(dup.error?.code, UNIQUE_VIOLATION);

    const zero = await as(
      db,
      'authenticated',
      alice,
      `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 0, 'quả')`,
      [alice, ingEgg],
    );
    assert.equal(zero.error?.code, CHECK_VIOLATION);

    const upd = await as(
      db,
      'authenticated',
      alice,
      `update public.user_pantry set quantity = 750 where user_id = $1 and ingredient_id = $2 returning quantity`,
      [alice, ingBeef],
    );
    assert.equal(upd.error, null);
    assert.equal(Number(upd.rows[0].quantity), 750);
  });

  it('isolates users via RLS and blocks anon completely', async () => {
    const bobRead = await as(db, 'authenticated', bob, `select id from public.user_pantry`);
    assert.deepEqual(bobRead.rows, []);

    const bobInsAlice = await as(
      db,
      'authenticated',
      bob,
      `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 1, 'quả')`,
      [alice, ingEgg],
    );
    assert.equal(bobInsAlice.error?.code, INSUFFICIENT_PRIVILEGE);

    const bobDel = await as(db, 'authenticated', bob, `delete from public.user_pantry where user_id = $1 returning id`, [alice]);
    assert.deepEqual(bobDel.rows, []);

    const anonRead = await as(db, 'anon', null, `select id from public.user_pantry`);
    assert.equal(anonRead.error?.code, INSUFFICIENT_PRIVILEGE);

    const anonRpc = await as(db, 'anon', null, `select public.deduct_pantry_ingredients('[]'::jsonb)`);
    assert.equal(anonRpc.error?.code, INSUFFICIENT_PRIVILEGE);
  });

  it('add_or_merge_pantry_items merges same/convertible units and removes moved shopping items atomically', async () => {
    const { rows: [{ id: listId }] } = await as(
      db,
      'authenticated',
      alice,
      `insert into public.shopping_lists (user_id) values ($1) returning id`,
      [alice],
    );
    const { rows: [{ id: itemId }] } = await as(
      db,
      'authenticated',
      alice,
      `insert into public.shopping_list_items (shopping_list_id, ingredient_id, label, quantity, unit, is_checked)
       values ($1, $2, 'Thịt bò', 1, 'kg', true) returning id`,
      [listId, ingBeef],
    );

    // Currently Alice has 750 g of beef. Merging 1 kg should yield 1750 g and delete the shopping item.
    const merge = await as(
      db,
      'authenticated',
      alice,
      `select public.add_or_merge_pantry_items($1::jsonb, $2::uuid[])`,
      [
        JSON.stringify([
          { ingredient_id: ingBeef, quantity: 1, unit: 'kg' },
          { ingredient_id: ingEgg, quantity: 4, unit: 'quả' },
        ]),
        [itemId],
      ],
    );
    assert.equal(merge.error, null);

    const pantry = await as(
      db,
      'authenticated',
      alice,
      `select ingredient_id, quantity, unit from public.user_pantry order by unit`,
    );
    assert.equal(pantry.rows.length, 2);
    const beef = pantry.rows.find((r) => r.ingredient_id === ingBeef);
    const egg = pantry.rows.find((r) => r.ingredient_id === ingEgg);
    assert.equal(Number(beef.quantity), 1750);
    assert.equal(beef.unit, 'g');
    assert.equal(Number(egg.quantity), 4);
    assert.equal(egg.unit, 'quả');

    const leftItems = await as(db, 'authenticated', alice, `select id from public.shopping_list_items where id = $1`, [itemId]);
    assert.deepEqual(leftItems.rows, []);
  });

  it('add_or_merge_pantry_items rolls back on invalid payload', async () => {
    const bad = await as(
      db,
      'authenticated',
      alice,
      `select public.add_or_merge_pantry_items($1::jsonb, null)`,
      [JSON.stringify([{ ingredient_id: ingSalt, quantity: 0, unit: 'g' }])],
    );
    assert.equal(bad.error?.code, INVALID_PARAM);
  });

  it('match_recipes_from_pantry ranks fully matched published recipes first and hides staged', async () => {
    // Alice has beef and eggs (100% required of pubFull, 50% required of pubPartial).
    const res = await as(db, 'authenticated', alice, `select slug, matched_count, required_count, missing_count from public.match_recipes_from_pantry(20, 0)`);
    assert.equal(res.error, null);
    assert.deepEqual(res.rows, [
      { slug: '001-bo-ne', matched_count: 2, required_count: 2, missing_count: 0 },
      { slug: '002-trung-chien', matched_count: 1, required_count: 2, missing_count: 1 },
    ]);
  });

  it('match_recipes_from_pantry never counts a "to taste" line as missing', async () => {
    const setBasis = (q, u, basis) =>
      admin(db, `update public.recipe_ingredients set quantity = $1, unit = $2, quantity_basis = $3 where recipe_id = $4 and ingredient_id = $5`, [q, u, basis, pubPartial, ingSalt]);
    await setBasis(null, null, 'to_taste');
    try {
      const res = await as(db, 'authenticated', alice, `select missing_count from public.match_recipes_from_pantry(20, 0) where slug = '002-trung-chien'`);
      assert.equal(res.rows[0].missing_count, 0);
      const full = await as(db, 'authenticated', alice, `select slug from public.search_recipes_advanced(p_pantry_mode => 'full_only') where slug = '002-trung-chien'`);
      assert.equal(full.rows.length, 1);
    } finally {
      await setBasis(5, 'g', 'book');
    }
  });

  it('match_recipes_from_pantry never counts spices, as matched or as missing', async () => {
    await admin(db, `update public.ingredients set pantry_group = 'spices' where id = $1`, [ingSalt]);
    try {
      const match = async (uid) =>
        (await as(db, 'authenticated', uid, `select slug, matched_count, required_count, missing_count from public.match_recipes_from_pantry(20, 0)`)).rows;
      // Salt no longer keeps Alice's eggs from being enough for 002.
      assert.deepEqual(await match(alice), [
        { slug: '001-bo-ne', matched_count: 2, required_count: 2, missing_count: 0 },
        { slug: '002-trung-chien', matched_count: 1, required_count: 1, missing_count: 0 },
      ]);
      // A pantry holding only salt suggests nothing.
      await as(db, 'authenticated', bob, `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 100, 'g')`, [bob, ingSalt]);
      assert.deepEqual(await match(bob), []);
      const anon = await as(db, 'anon', null, `select * from public.match_recipes_from_pantry(20, 0)`);
      assert.equal(anon.error?.code, INSUFFICIENT_PRIVILEGE);
    } finally {
      await admin(db, `delete from public.user_pantry where user_id = $1`, [bob]);
      await admin(db, `update public.ingredients set pantry_group = 'dry_other' where id = $1`, [ingSalt]);
    }
  });

  it('deduct_pantry_ingredients subtracts convertible units and deletes items depleted to 0 or below', async () => {
    // Alice has 1750 g beef and 4 quả egg. Deduct 1.25 kg beef (-> 500 g left) and 5 quả egg (-> deleted, never negative).
    const ded = await as(
      db,
      'authenticated',
      alice,
      `select public.deduct_pantry_ingredients($1::jsonb)`,
      [
        JSON.stringify([
          { ingredient_id: ingBeef, quantity: 1.25, unit: 'kg' },
          { ingredient_id: ingEgg, quantity: 5, unit: 'quả' },
        ]),
      ],
    );
    assert.equal(ded.error, null);

    const pantry = await as(db, 'authenticated', alice, `select ingredient_id, quantity, unit from public.user_pantry`);
    assert.equal(pantry.rows.length, 1);
    assert.equal(pantry.rows[0].ingredient_id, ingBeef);
    assert.equal(Number(pantry.rows[0].quantity), 500);
    assert.equal(pantry.rows[0].unit, 'g');
  });
});

// Fridge audit YC-INV-01..04 and security audit YC-SEC-05 (migration 20261130031652).
describe('pantry quantity integrity', () => {
  const merge = (uid, items, shoppingIds = null) =>
    as(db, 'authenticated', uid, `select public.add_or_merge_pantry_items($1::jsonb, $2::uuid[])`, [
      JSON.stringify(items),
      shoppingIds,
    ]);
  const stock = async (uid, ing) =>
    (await as(db, 'authenticated', uid, `select quantity, unit from public.user_pantry where ingredient_id = $1`, [ing])).rows;

  it('keeps an amount in an incompatible unit as its own row, and takes from the matching one', async () => {
    // Alice holds 500 g beef (previous describe).
    const [{ id: listId }] = (
      await as(db, 'authenticated', alice, `insert into public.shopping_lists (user_id) values ($1) returning id`, [alice])
    ).rows;
    const [{ id: itemId }] = (
      await as(
        db,
        'authenticated',
        alice,
        `insert into public.shopping_list_items (shopping_list_id, ingredient_id, label, quantity, unit) values ($1, $2, 'Thịt bò', 2, 'miếng') returning id`,
        [listId, ingBeef],
      )
    ).rows;

    const res = await merge(alice, [{ ingredient_id: ingBeef, quantity: 2, unit: 'miếng' }], [itemId]);
    assert.equal(res.error, null);
    const beef = async () => (await stock(alice, ingBeef)).map((r) => [Number(r.quantity), r.unit]).sort();
    assert.deepEqual(await beef(), [[2, 'miếng'], [500, 'g']]);
    const moved = await as(db, 'authenticated', alice, `select id from public.shopping_list_items where id = $1`, [itemId]);
    assert.deepEqual(moved.rows, []);

    // Each amount goes to, and comes from, the row it converts to.
    assert.equal((await merge(alice, [{ ingredient_id: ingBeef, quantity: 1, unit: 'miếng' }, { ingredient_id: ingBeef, quantity: 0.1, unit: 'kg' }])).error, null);
    assert.deepEqual(await beef(), [[3, 'miếng'], [600, 'g']]);
    const deduct = (quantity, unit) =>
      as(db, 'authenticated', alice, `select public.deduct_pantry_ingredients($1::jsonb)`, [JSON.stringify([{ ingredient_id: ingBeef, quantity, unit }])]);
    assert.equal((await deduct(3, 'miếng')).error, null);
    assert.equal((await deduct(0.1, 'kg')).error, null);
    assert.equal((await deduct(1, 'bát')).error, null);
    assert.deepEqual(await beef(), [[500, 'g']]);
  });

  it('empties a stock whose remainder rounds to 0', async () => {
    // 2⅔ is stored as 2.6667; taking 2.666667 leaves 0.000033.
    await merge(bob, [{ ingredient_id: ingEgg, quantity: 8 / 3, unit: 'quả' }]);
    const res = await as(db, 'authenticated', bob, `select public.deduct_pantry_ingredients($1::jsonb)`, [
      JSON.stringify([{ ingredient_id: ingEgg, quantity: 2.666667, unit: 'quả' }]),
    ]);
    assert.equal(res.error, null);
    assert.deepEqual(await stock(bob, ingEgg), []);
  });

  it('merges units typed in another Unicode form (NFD) and the new gram/mg names', async () => {
    assert.equal((await merge(alice, [{ ingredient_id: ingBeef, quantity: 500, unit: 'gram' }])).error, null);
    assert.equal((await merge(alice, [{ ingredient_id: ingBeef, quantity: 250000, unit: 'mg' }])).error, null);
    assert.deepEqual((await stock(alice, ingBeef)).map((r) => [Number(r.quantity), r.unit]), [[1250, 'g']]);

    await merge(alice, [{ ingredient_id: ingSalt, quantity: 1, unit: 'lít'.normalize('NFD') }]);
    assert.equal((await merge(alice, [{ ingredient_id: ingSalt, quantity: 250, unit: 'ml' }])).error, null);
    assert.equal(Number((await stock(alice, ingSalt))[0].quantity), 1.25);
  });

  it('rejects NaN, Infinity and absurd amounts on the table and in the RPC', async () => {
    for (const q of ['NaN', 'Infinity', '1000001']) {
      const ins = await as(
        db,
        'authenticated',
        bob,
        `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, $3, 'g')`,
        [bob, ingBeef, q],
      );
      assert.equal(ins.error?.code, CHECK_VIOLATION, q);
      const upd = await as(db, 'authenticated', alice, `update public.user_pantry set quantity = $1 where ingredient_id = $2`, [q, ingBeef]);
      assert.equal(upd.error?.code, CHECK_VIOLATION, q);
      const rpc = await merge(bob, [{ ingredient_id: ingBeef, quantity: q, unit: 'g' }]);
      assert.equal(rpc.error?.code, INVALID_PARAM, q);
    }
    const [{ id: listId }] = (
      await as(db, 'authenticated', bob, `insert into public.shopping_lists (user_id) values ($1) returning id`, [bob])
    ).rows;
    const item = await as(
      db,
      'authenticated',
      bob,
      `insert into public.shopping_list_items (shopping_list_id, label, quantity) values ($1, 'x', 'NaN')`,
      [listId],
    );
    assert.equal(item.error?.code, CHECK_VIOLATION);
    // NULL ("to taste", unknown) is still allowed on a shopping item and never becomes 0.
    const nullQty = await as(
      db,
      'authenticated',
      bob,
      `insert into public.shopping_list_items (shopping_list_id, label, quantity) values ($1, 'Muối', null) returning quantity`,
      [listId],
    );
    assert.equal(nullQty.error, null);
    assert.equal(nullQty.rows[0].quantity, null);
  });

  it('rejects an unknown ingredient id and an empty unit', async () => {
    const unknown = await merge(bob, [{ ingredient_id: '00000000-0000-4000-8000-000000000000', quantity: 1, unit: 'g' }]);
    assert.equal(unknown.error?.code, '23503');
    const noUnit = await merge(bob, [{ ingredient_id: ingBeef, quantity: 1, unit: '   ' }]);
    assert.equal(noUnit.error?.code, INVALID_PARAM);
    const bad = await as(db, 'authenticated', bob, `select public.add_or_merge_pantry_items($1::jsonb)`, [
      JSON.stringify([{ ingredient_id: 'not-a-uuid', quantity: 1, unit: 'g' }]),
    ]);
    assert.equal(bad.error?.code, '22P02');
  });

  it('a deduction without a unit, or in an incompatible unit, leaves the stock unchanged', async () => {
    const before = await stock(alice, ingBeef);
    const ded = await as(db, 'authenticated', alice, `select public.deduct_pantry_ingredients($1::jsonb)`, [
      JSON.stringify([
        { ingredient_id: ingBeef, quantity: 2, unit: null },
        { ingredient_id: ingBeef, quantity: 2, unit: 'quả' },
        { ingredient_id: ingBeef, quantity: 'NaN', unit: 'g' },
      ]),
    ]);
    assert.equal(ded.error, null);
    assert.deepEqual(await stock(alice, ingBeef), before);
  });

  it('keeps an ingredient without an amount: once, beside measured stock, never deducted', async () => {
    const entry = { ingredient_id: ingEgg, quantity: null, unit: null };
    assert.equal((await merge(bob, [entry, entry])).error, null);
    assert.equal((await merge(bob, [{ ingredient_id: ingEgg }])).error, null);
    assert.deepEqual((await stock(bob, ingEgg)).map((r) => [r.quantity, r.unit]), [[null, null]]);

    assert.equal((await merge(bob, [{ ingredient_id: ingEgg, quantity: 3, unit: 'quả' }])).error, null);
    const ded = await as(db, 'authenticated', bob, `select public.deduct_pantry_ingredients($1::jsonb)`, [
      JSON.stringify([{ ingredient_id: ingEgg, quantity: 3, unit: 'quả' }]),
    ]);
    assert.equal(ded.error, null);
    assert.deepEqual((await stock(bob, ingEgg)).map((r) => [r.quantity, r.unit]), [[null, null]]);

    for (const half of [{ quantity: 3 }, { unit: 'quả' }]) {
      assert.equal((await merge(bob, [{ ingredient_id: ingEgg, ...half }])).error?.code, INVALID_PARAM);
    }
    const direct = await as(db, 'authenticated', bob, `insert into public.user_pantry (user_id, ingredient_id, quantity) values ($1, $2, 3)`, [bob, ingEgg]);
    assert.equal(direct.error?.code, CHECK_VIOLATION);
    await admin(db, `delete from public.user_pantry where user_id = $1 and ingredient_id = $2`, [bob, ingEgg]);
  });

  it("another user's RPC calls never touch the owner's stock", async () => {
    const before = await stock(alice, ingBeef);
    await merge(bob, [{ ingredient_id: ingBeef, quantity: 1, unit: 'kg' }]);
    await as(db, 'authenticated', bob, `select public.deduct_pantry_ingredients($1::jsonb)`, [
      JSON.stringify([{ ingredient_id: ingBeef, quantity: 5, unit: 'kg' }]),
    ]);
    assert.deepEqual(await stock(alice, ingBeef), before);
    const anon = await as(db, 'anon', null, `select public.add_or_merge_pantry_items('[]'::jsonb)`);
    assert.equal(anon.error?.code, '42501');
  });
});

// Fridge audit YC-INV-06 (migration 20261130031704).
describe('get_verified_unit_conversions', () => {
  it('returns verified ingredient factors only, without who verified them', async () => {
    await admin(
      db,
      `insert into public.nutrition_unit_conversions (ingredient_id, unit, grams_per_unit, source, method, verified_at)
       values ($1, 'quả', 50, 'kitchen scale', 'average of 10 eggs', now()),
              ($1, 'lòng đỏ', 17, null, null, null),
              ($2, 'thìa canh', 18, 'label', 'weighed', now())`,
      [ingEgg, ingSalt],
    );
    const res = await as(db, 'authenticated', bob, `select * from public.get_verified_unit_conversions($1::uuid[])`, [[ingEgg]]);
    assert.equal(res.error, null);
    assert.deepEqual(
      res.rows.map((r) => [r.ingredient_id, r.unit, Number(r.grams_per_unit)]),
      [[ingEgg, 'quả', 50]],
    );
    assert.deepEqual(Object.keys(res.rows[0]).sort(), ['grams_per_unit', 'ingredient_id', 'unit']);
    // Global mass definitions are not returned, and the table itself stays editor-only.
    const none = await as(db, 'authenticated', bob, `select * from public.get_verified_unit_conversions(null)`);
    assert.deepEqual(none.rows, []);
    const direct = await as(db, 'authenticated', bob, `select count(*)::int as n from public.nutrition_unit_conversions`);
    assert.equal(direct.rows[0].n, 0);
    const anon = await as(db, 'anon', null, `select * from public.get_verified_unit_conversions($1::uuid[])`, [[ingEgg]]);
    assert.equal(anon.error?.code, '42501');
  });
});
