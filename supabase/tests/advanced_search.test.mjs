// Advanced recipe search & autocomplete DB tests.
// Run: npm run test:db
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { admin, as, createDatabase } from './harness.mjs';

let db;
const catIds = {};
const ingIds = {};
const recipeIds = {};
let userAlice;
let userEditor;

async function addUser(email, roleName) {
  const [{ id }] = await admin(
    db,
    `insert into auth.users (email) values ($1) returning id`,
    [email],
  );
  if (roleName) {
    await admin(
      db,
      `insert into public.user_roles (user_id, role) values ($1, $2::public.app_role)`,
      [id, roleName],
    );
  }
  return id;
}

async function addRecipe(slug, name, {
  category = 'mon_chinh',
  difficulty = 'easy',
  servings = 4,
  prep = 10,
  cook = 20,
  description = null,
  status = 'published',
  publishedAt = '2026-11-01T00:00:00Z',
  num = null,
  ingredients = [],
}) {
  const [{ id }] = await admin(
    db,
    `insert into public.recipes
       (slug, name, description, category_id, difficulty, default_servings, prep_time_minutes, cook_time_minutes, status, published_at, source_recipe_number)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, case when $9 = 'published' then $10::timestamptz end, $11)
     returning id`,
    [slug, name, description, catIds[category], difficulty, servings, prep, cook, status, publishedAt, num],
  );
  let n = 1;
  for (const ing of ingredients) {
    const slugKey = typeof ing === 'string' ? ing : ing.slug;
    const isOptional = typeof ing === 'object' && ing.optional === true;
    await admin(
      db,
      `insert into public.recipe_ingredients (recipe_id, ingredient_id, sort_order, quantity, unit, quantity_basis, is_optional)
       values ($1, $2, $3, 100, 'g', 'book', $4)`,
      [id, ingIds[slugKey], n++, isOptional],
    );
  }
  recipeIds[slug] = id;
  return id;
}

const advSearch = (role, uid, args = {}) =>
  as(
    db,
    role,
    uid,
    `select * from public.search_recipes_advanced(
       p_query => $1,
       p_category_slugs => $2,
       p_difficulties => $3,
       p_min_total_minutes => $4,
       p_max_total_minutes => $5,
       p_min_servings => $6,
       p_max_servings => $7,
       p_include_ingredient_ids => $8,
       p_exclude_ingredient_ids => $9,
       p_min_rating => $10,
       p_has_video => $11,
       p_pantry_mode => $12,
       p_sort_by => $13,
       p_limit => $14,
       p_offset => $15
     )`,
    [
      args.query ?? null,
      args.categorySlugs ?? null,
      args.difficulties ?? null,
      args.minMinutes ?? null,
      args.maxMinutes ?? null,
      args.minServings ?? null,
      args.maxServings ?? null,
      args.includeIds ?? null,
      args.excludeIds ?? null,
      args.minRating ?? null,
      args.hasVideo ?? null,
      args.pantryMode ?? null,
      args.sortBy ?? 'relevance',
      args.limit ?? 20,
      args.offset ?? 0,
    ],
  );

const slugs = (res) => res.rows.map((r) => r.slug);

before(async () => {
  db = await createDatabase();
  userAlice = await addUser('alice@example.com');
  userEditor = await addUser('editor@example.com', 'editor');

  for (const [slug, name] of [
    ['mon_chinh', 'Món chính'],
    ['canh', 'Canh'],
    ['mon_chay', 'Món chay'],
  ]) {
    [{ id: catIds[slug] }] = await admin(
      db,
      `insert into public.categories (slug, name) values ($1, $2) returning id`,
      [slug, name],
    );
  }

  for (const [slug, name, aliases] of [
    ['thit-lon', 'Thịt lợn', ['thịt heo']],
    ['tom', 'Tôm', ['tôm sú']],
    ['ca-chua', 'Cà chua', []],
    ['dau-hu', 'Đậu hũ', ['đậu phụ']],
    ['hanh-la', 'Hành lá', []],
  ]) {
    [{ id: ingIds[slug] }] = await admin(
      db,
      `insert into public.ingredients (slug, name, aliases) values ($1, $2, $3) returning id`,
      [slug, name, aliases],
    );
  }

  await addRecipe('001-thit-kho', 'Thịt lợn kho tiêu', {
    category: 'mon_chinh',
    difficulty: 'medium',
    servings: 4,
    prep: 10,
    cook: 35,
    description: 'Món ăn đưa cơm đậm đà hương vị truyền thống.',
    publishedAt: '2026-11-01T00:00:00Z',
    num: 1,
    ingredients: ['thit-lon', { slug: 'hanh-la', optional: true }],
  });

  await addRecipe('002-canh-chua-tom', 'Canh chua tôm', {
    category: 'canh',
    difficulty: 'easy',
    servings: 2,
    prep: 10,
    cook: 15,
    description: 'Thanh mát giải nhiệt mùa hè.',
    publishedAt: '2026-11-05T00:00:00Z',
    num: 2,
    ingredients: ['tom', 'ca-chua', 'hanh-la'],
  });

  await addRecipe('003-dau-sot', 'Đậu hũ sốt cà chua', {
    category: 'mon_chay',
    difficulty: 'easy',
    servings: 3,
    prep: 5,
    cook: 10,
    description: 'Món chay nhanh gọn cho bữa tối bận rộn.',
    publishedAt: '2026-11-10T00:00:00Z',
    num: 3,
    ingredients: ['dau-hu', 'ca-chua'],
  });

  await addRecipe('004-thit-nuong', 'Sườn nướng mật ong', {
    category: 'mon_chinh',
    difficulty: 'hard',
    servings: 6,
    prep: null,
    cook: null,
    description: 'Món nướng đặc biệt cuối tuần.',
    publishedAt: '2026-11-02T00:00:00Z',
    num: 4,
    ingredients: ['thit-lon', 'tom'],
  });

  await addRecipe('005-nhap', 'Thịt nháp chưa đăng', {
    category: 'mon_chinh',
    difficulty: 'easy',
    servings: 2,
    prep: 5,
    cook: 5,
    status: 'staged',
    num: 5,
    ingredients: ['thit-lon'],
  });

  // Ratings: 003 => 5.0, 001 => 4.0, 002 => 3.0, 004 => unrated (NULL)
  await admin(
    db,
    `insert into public.ratings (user_id, recipe_id, score) values ($1, $2, 5), ($1, $3, 4), ($1, $4, 3)`,
    [userAlice, recipeIds['003-dau-sot'], recipeIds['001-thit-kho'], recipeIds['002-canh-chua-tom']],
  );

  // Videos: 001 => fresh verified; 002 => expired (>30 days); 003 => unavailable
  await admin(
    db,
    `insert into public.recipe_videos (recipe_id, youtube_video_id, title, is_primary, verification_status, last_verified_at)
     values
       ($1, 'dQw4w9WgXcQ', 'Video Thịt Kho', true, 'verified', now() - interval '5 days'),
       ($2, 'abc12345678', 'Video Canh Chua Quá Hạn', true, 'verified', now() - interval '40 days'),
       ($3, 'xyz98765432', null, true, 'unavailable', null)`,
    [recipeIds['001-thit-kho'], recipeIds['002-canh-chua-tom'], recipeIds['003-dau-sot']],
  );

  // Alice's pantry: thit-lon + dau-hu + ca-chua
  // => 003-dau-sot is 100% matched (2/2), 001-thit-kho is 100% required matched (1/1, optional hanh-la excluded),
  //    004-thit-nuong is partial (1/2, missing tom), 002-canh-chua-tom is partial (1/3).
  await admin(
    db,
    `insert into public.user_pantry (user_id, ingredient_id, quantity, unit)
     values ($1, $2, 500, 'g'), ($1, $3, 2, 'bìa'), ($1, $4, 3, 'quả')`,
    [userAlice, ingIds['thit-lon'], ingIds['dau-hu'], ingIds['ca-chua']],
  );
});

after(async () => {
  await db?.close();
});

describe('search_recipes_advanced', () => {
  it('only exposes published recipes even to editors', async () => {
    for (const [role, uid] of [['anon', null], ['authenticated', userAlice], ['authenticated', userEditor]]) {
      const res = await advSearch(role, uid, {});
      assert.equal(res.error, null);
      assert.ok(!slugs(res).includes('005-nhap'));
      assert.equal(Number(res.rows[0].total_count), 4);
    }
  });

  it('ranks name > ingredient (+alias) > description matches', async () => {
    // "món" appears in description of 001, 003, 004 (and not in name/ingredient)
    const descOnly = await advSearch('anon', null, { query: 'ban ron' });
    assert.deepEqual(slugs(descOnly), ['003-dau-sot']);

    // "thịt heo" (alias of Thịt lợn): 001 has "Thịt lợn" in name? No, query is "thit heo":
    // neither name nor description has "heo", only ingredient alias has "thịt heo".
    const aliasRes = await advSearch('anon', null, { query: 'thit heo' });
    assert.deepEqual(slugs(aliasRes), ['001-thit-kho', '004-thit-nuong']);

    // "tôm": in 002 name, and in 004 ingredient only -> 002 ranks before 004
    const tomRes = await advSearch('anon', null, { query: 'tom' });
    assert.deepEqual(slugs(tomRes), ['002-canh-chua-tom', '004-thit-nuong']);
  });

  it('supports multi-select categories and difficulties', async () => {
    const cats = await advSearch('anon', null, { categorySlugs: ['canh', 'mon_chay'] });
    assert.deepEqual(slugs(cats).sort(), ['002-canh-chua-tom', '003-dau-sot']);

    const diffs = await advSearch('anon', null, { difficulties: ['medium', 'hard'] });
    assert.deepEqual(slugs(diffs).sort(), ['001-thit-kho', '004-thit-nuong']);

    // Empty arrays behave as no filter
    const emptyArr = await advSearch('anon', null, { categorySlugs: [], difficulties: [] });
    assert.equal(Number(emptyArr.rows[0].total_count), 4);
  });

  it('enforces C5 NULL exclusion on time, servings, and rating filters', async () => {
    // 004 has NULL prep/cook -> must be excluded whenever any time bound is set
    const fast = await advSearch('anon', null, { maxMinutes: 30 });
    assert.deepEqual(slugs(fast).sort(), ['002-canh-chua-tom', '003-dau-sot']);

    const slow = await advSearch('anon', null, { minMinutes: 31 });
    assert.deepEqual(slugs(slow), ['001-thit-kho']);

    const servings = await advSearch('anon', null, { minServings: 3, maxServings: 4 });
    assert.deepEqual(slugs(servings).sort(), ['001-thit-kho', '003-dau-sot']);

    // 004 has NULL avg_score -> excluded by minRating
    const rated = await advSearch('anon', null, { minRating: 4.0 });
    assert.deepEqual(slugs(rated).sort(), ['001-thit-kho', '003-dau-sot']);
  });

  it('filters by included (AND) and excluded ingredients', async () => {
    // Include both tom + ca-chua -> only 002 (004 has tom but not ca-chua)
    const inc = await advSearch('anon', null, { includeIds: [ingIds['tom'], ingIds['ca-chua']] });
    assert.deepEqual(slugs(inc), ['002-canh-chua-tom']);

    // Exclude tom -> 001 and 003 remain
    const exc = await advSearch('anon', null, { excludeIds: [ingIds['tom']] });
    assert.deepEqual(slugs(exc).sort(), ['001-thit-kho', '003-dau-sot']);
  });

  it('filters verified fresh videos only (excludes expired and unavailable even for editors)', async () => {
    const res = await advSearch('authenticated', userEditor, { hasVideo: true });
    assert.deepEqual(slugs(res), ['001-thit-kho']);
    assert.equal(res.rows[0].has_video, true);

    const all = await advSearch('authenticated', userEditor, {});
    const map = Object.fromEntries(all.rows.map((r) => [r.slug, r.has_video]));
    assert.equal(map['001-thit-kho'], true);
    assert.equal(map['002-canh-chua-tom'], false);
    assert.equal(map['003-dau-sot'], false);
  });

  it('combines pantry matching (boost & full_only) with other filters', async () => {
    const boost = await advSearch('authenticated', userAlice, { pantryMode: 'boost' });
    assert.equal(slugs(boost).length, 4);
    // First two are 100% full match (003 rating 5.0 before 001 rating 4.0)
    assert.deepEqual(slugs(boost).slice(0, 2), ['003-dau-sot', '001-thit-kho']);
    assert.equal(boost.rows[0].missing_count, 0);

    const fullOnly = await advSearch('authenticated', userAlice, { pantryMode: 'full_only' });
    assert.deepEqual(slugs(fullOnly), ['003-dau-sot', '001-thit-kho']);

    // Combine full_only + exclude ca-chua => only 001 remains
    const combined = await advSearch('authenticated', userAlice, {
      pantryMode: 'full_only',
      excludeIds: [ingIds['ca-chua']],
    });
    assert.deepEqual(slugs(combined), ['001-thit-kho']);

    // Without pantryMode, pantry counts are NULL (C5)
    const noPantry = await advSearch('authenticated', userAlice, {});
    assert.equal(noPantry.rows[0].matched_count, null);
    assert.equal(noPantry.rows[0].missing_count, null);
  });

  it('never counts self-prepared ingredients in pantry matching, but still finds and filters by them', async () => {
    // 004 needs thit-lon (in Alice's pantry) and tom (not): once self-prepared, tom stops being missing.
    await admin(db, `update public.ingredients set pantry_group = 'self_prepared' where id = $1`, [ingIds.tom]);
    try {
      const fullOnly = await advSearch('authenticated', userAlice, { pantryMode: 'full_only' });
      assert.deepEqual(slugs(fullOnly).sort(), ['001-thit-kho', '003-dau-sot', '004-thit-nuong']);
      const row = fullOnly.rows.find((r) => r.slug === '004-thit-nuong');
      assert.deepEqual([row.matched_count, row.required_count, row.missing_count], [1, 1, 0]);

      assert.deepEqual(slugs(await advSearch('anon', null, { includeIds: [ingIds.tom] })).sort(), ['002-canh-chua-tom', '004-thit-nuong']);
      assert.equal(slugs(await advSearch('anon', null, { excludeIds: [ingIds.tom] })).includes('004-thit-nuong'), false);
    } finally {
      await admin(db, `update public.ingredients set pantry_group = 'dry_other' where id = $1`, [ingIds.tom]);
    }
  });

  it('supports all four sort modes', async () => {
    const fastest = await advSearch('anon', null, { sortBy: 'fastest' });
    // 003 (15m), 002 (25m), 001 (45m), 004 (NULL last)
    assert.deepEqual(slugs(fastest), ['003-dau-sot', '002-canh-chua-tom', '001-thit-kho', '004-thit-nuong']);

    const rating = await advSearch('anon', null, { sortBy: 'rating' });
    // 003 (5.0), 001 (4.0), 002 (3.0), 004 (NULL last)
    assert.deepEqual(slugs(rating), ['003-dau-sot', '001-thit-kho', '002-canh-chua-tom', '004-thit-nuong']);

    const newest = await advSearch('anon', null, { sortBy: 'newest' });
    assert.deepEqual(slugs(newest), ['003-dau-sot', '002-canh-chua-tom', '004-thit-nuong', '001-thit-kho']);
  });
});

describe('suggest_search_terms', () => {
  it('returns matching published recipes and ingredients (with alias folding), excluding staged', async () => {
    const res = await as(
      db,
      'anon',
      null,
      `select * from public.suggest_search_terms('thit', 8)`,
    );
    assert.equal(res.error, null);
    const labels = res.rows.map((r) => r.label);
    assert.ok(labels.includes('Thịt lợn kho tiêu'));
    assert.ok(labels.includes('Thịt lợn'));
    assert.ok(!labels.includes('Thịt nháp chưa đăng'));

    // Alias match: "heo" -> "Thịt lợn"
    const aliasRes = await as(
      db,
      'anon',
      null,
      `select * from public.suggest_search_terms('heo', 8)`,
    );
    assert.deepEqual(aliasRes.rows.map((r) => r.label), ['Thịt lợn']);
  });
});
