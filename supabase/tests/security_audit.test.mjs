// Security audit regression suite (docs/security/YO_CHEF_SECURITY_AUDIT.md §6).
// Cross-cutting checks that no single phase test owns: every privileged RPC
// refuses anon and plain users, protected columns cannot be mass-assigned, and
// cross-user writes do nothing. Run: npm run test:db
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { admin, as, createDatabase } from './harness.mjs';

const DENIED = '42501';
let db;
let alice;
let bob;
let recipeId;

// DEFINER functions any signed-in user may call: each returns only the caller's own data.
const USER_FACING = new Set(['get_my_profile', 'get_verified_unit_conversions']);

before(async () => {
  db = await createDatabase();
  [{ id: alice }] = await admin(db, `insert into auth.users (email, raw_user_meta_data) values ('alice@sec.test', '{"display_name":"Alice"}') returning id`);
  [{ id: bob }] = await admin(db, `insert into auth.users (email) values ('bob@sec.test') returning id`);
  const [{ id: cat }] = await admin(db, `insert into public.categories (slug, name) values ('c', 'C') returning id`);
  [{ id: recipeId }] = await admin(
    db,
    `insert into public.recipes (slug, name, category_id, default_servings, status, published_at) values ('r', 'R', $1, 2, 'published', now()) returning id`,
    [cat],
  );
});
after(() => db?.close());

/** Every SECURITY DEFINER function in public, with a call that passes NULL for each argument. */
async function definerFunctions() {
  return admin(
    db,
    `select p.proname as name,
            format('select %I.%I(%s)', n.nspname, p.proname,
              coalesce((select string_agg(format('null::%s', format_type(t, null)), ', ' order by o)
                        from unnest(p.proargtypes) with ordinality as a(t, o)), '')) as call
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef and p.prokind = 'f'
     order by p.proname`,
  );
}

describe('privileged functions', () => {
  it('anon can execute no SECURITY DEFINER function in public', async () => {
    const fns = await definerFunctions();
    assert.ok(fns.length >= 20, `found only ${fns.length}`);
    for (const f of fns) {
      const res = await as(db, 'anon', null, f.call);
      assert.equal(res.error?.code, DENIED, `${f.name}: ${res.error?.message ?? 'no error'}`);
    }
  });

  it('a plain signed-in user is refused by every staff or service RPC', async () => {
    for (const f of await definerFunctions()) {
      if (USER_FACING.has(f.name)) continue;
      const res = await as(db, 'authenticated', alice, f.call);
      assert.equal(res.error?.code, DENIED, `${f.name}: ${res.error?.message ?? 'no error'}`);
    }
  });

  it('no function in private is executable by anon, and the role helpers only answer for the caller', async () => {
    const open = await admin(
      db,
      `select p.oid::regprocedure::text as sig
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')`,
    );
    assert.deepEqual(open, []);
    const res = await as(db, 'authenticated', alice, `select private.is_super_admin() as s, private.is_editor() as e, private.is_moderator() as m`);
    assert.deepEqual(res.rows[0], { s: false, e: false, m: false });
  });
});

describe('role escalation and mass assignment', () => {
  it('a user cannot grant themselves a role by any table write', async () => {
    const ins = await as(db, 'authenticated', alice, `insert into public.user_roles (user_id, role) values ($1, 'super_admin')`, [alice]);
    assert.equal(ins.error?.code, DENIED);
    const rpc = await as(db, 'authenticated', alice, `select public.manage_user_role($1, 'super_admin', 'assign', 'me')`, [alice]);
    assert.equal(rpc.error?.code, DENIED);
    const cols = await admin(
      db,
      `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'profiles'`,
    );
    assert.ok(!cols.some((c) => /role|admin/i.test(c.column_name)), JSON.stringify(cols));
  });

  it('protected columns cannot be written: status, moderator, owner, file path', async () => {
    const c = await as(db, 'authenticated', alice, `insert into public.comments (user_id, recipe_id, content) values ($1, $2, 'Ngon') returning id`, [alice, recipeId]);
    const commentId = c.rows[0].id;
    for (const sql of [
      `update public.comments set status = 'approved' where id = $1`,
      `update public.comments set moderated_by = user_id where id = $1`,
      `update public.comments set user_id = '${bob}' where id = $1`,
    ]) {
      const res = await as(db, 'authenticated', alice, sql, [commentId]);
      assert.equal(res.error?.code, DENIED, sql);
    }
    const forged = await as(db, 'authenticated', alice, `insert into public.comments (user_id, recipe_id, content, status) values ($1, $2, 'x', 'approved')`, [alice, recipeId]);
    assert.equal(forged.error?.code, DENIED);
    const photo = await as(
      db,
      'authenticated',
      alice,
      `insert into public.cooking_photos (user_id, recipe_id, storage_path, status) values ($1, $2, $3, 'approved')`,
      [alice, recipeId, `${alice}/a.jpg`],
    );
    assert.equal(photo.error?.code, DENIED);
    const [{ id: ing }] = await admin(db, `insert into public.ingredients (slug, name) values ('owner-test', 'Owner test') returning id`);
    const owner = await as(db, 'authenticated', alice, `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 1, 'g')`, [bob, ing]);
    assert.equal(owner.error?.code, DENIED, 'a pantry row for another user is refused');
  });

  it("writes aimed at another user's rows change nothing", async () => {
    const [{ id: ing }] = await admin(db, `insert into public.ingredients (slug, name) values ('x', 'X') returning id`);
    await as(db, 'authenticated', bob, `insert into public.user_pantry (user_id, ingredient_id, quantity, unit) values ($1, $2, 3, 'g')`, [bob, ing]);
    const [{ id: listId }] = (await as(db, 'authenticated', bob, `insert into public.shopping_lists (user_id) values ($1) returning id`, [bob])).rows;
    for (const sql of [
      `update public.user_pantry set quantity = 999 where user_id = '${bob}' returning id`,
      `delete from public.user_pantry where user_id = '${bob}' returning id`,
      `update public.shopping_lists set name = 'pwned' where id = '${listId}' returning id`,
      `delete from public.shopping_lists where id = '${listId}' returning id`,
      `update public.profiles set display_name = 'pwned' where id = '${bob}' returning id`,
    ]) {
      const res = await as(db, 'authenticated', alice, sql);
      assert.equal(res.error, null, sql);
      assert.equal(res.rows.length, 0, sql);
    }
    const item = await as(db, 'authenticated', alice, `insert into public.shopping_list_items (shopping_list_id, label) values ($1, 'x')`, [listId]);
    assert.equal(item.error?.code, DENIED);
    const [{ quantity }] = await admin(db, `select quantity from public.user_pantry where user_id = $1`, [bob]);
    assert.equal(Number(quantity), 3);
  });
});

describe('privacy', () => {
  it('anon reads only public profile fields, and sign-up never publishes the e-mail', async () => {
    const res = await as(db, 'anon', null, `select id, display_name from public.profiles order by display_name nulls last`);
    assert.deepEqual(res.rows.map((r) => r.display_name), ['Alice', null]);
    const bio = await as(db, 'anon', null, `select bio from public.profiles`);
    assert.equal(bio.error?.code, DENIED);
    const pantry = await as(db, 'anon', null, `select * from public.user_pantry`);
    assert.equal(pantry.error?.code, DENIED);
  });
});
