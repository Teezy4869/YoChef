// 4.9 automatic video suggestions: claim/apply RPCs used by youtube-refresh, and how
// they yield to editors. Run: npm run test:db
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { admin, as, createDatabase } from './harness.mjs';

const INSUFFICIENT_PRIVILEGE = '42501';

let db;
let editor;
let user;
const ids = {}; // slug -> recipe id

const svc = (sql, params = []) => as(db, 'service_role', null, sql, params);
const rpc = (uid, sql, params = []) => as(db, uid ? 'authenticated' : 'anon', uid, sql, params);
const claim = (limit = 60) =>
  svc(`select recipe_id, recipe_name, rejected_video_ids from public.claim_recipes_for_autofill($1)`, [limit]).then((r) => r.rows);
const apply = (results) =>
  svc(`select public.apply_video_autofill($1::jsonb) as r`, [JSON.stringify(results)]).then((r) => r.rows[0].r);
const attempt = (slug) =>
  admin(db, `select outcome, rejected_video_ids from private.video_autofill_attempts where recipe_id = $1`, [ids[slug]]).then((r) => r[0]);
const age = (slug, interval) =>
  admin(db, `update private.video_autofill_attempts set attempted_at = now() - $2::interval where recipe_id = $1`, [ids[slug], interval]);
const publicVideo = (slug) =>
  rpc(null, `select youtube_video_id, source from public.recipe_videos where recipe_id = $1`, [ids[slug]]).then((r) => r.rows);
const picked = (slug, video_id) => ({ recipe_id: ids[slug], outcome: 'assigned', video_id, title: `Cách làm ${slug}`, channel_title: 'Bếp' });
const editorAssigns = async (slug, videoId) => {
  await svc(`select public.record_video_verification($1, $2, 'verified', 'Editor pick', 'Kênh', null)`, [videoId, editor]);
  return rpc(editor, `select public.assign_recipe_video($1, $2)`, [ids[slug], videoId]);
};

before(async () => {
  db = await createDatabase();
  [{ id: editor }] = await admin(db, `insert into auth.users (email) values ('editor@example.test') returning id`);
  [{ id: user }] = await admin(db, `insert into auth.users (email) values ('user@example.test') returning id`);
  await admin(db, `insert into public.user_roles (user_id, role) values ($1, 'editor')`, [editor]);
  const [{ id: cat }] = await admin(db, `insert into public.categories (slug, name) values ('mon_chinh', 'Món chính') returning id`);
  for (const [slug, name, status] of [
    ['a-ga-kho', 'Gà kho', 'published'],
    ['b-ca-chien', 'Cá chiên', 'published'],
    ['c-rau-xao', 'Rau xào', 'published'],
    ['d-nhap', 'Bản nháp', 'staged'],
  ]) {
    [{ id: ids[slug] }] = await admin(db,
      `insert into public.recipes (slug, name, category_id, default_servings, status, published_at)
       values ($1, $2, $3, 2, $4, case when $4 = 'published' then now() end) returning id`, [slug, name, cat, status]);
  }
});

after(async () => {
  await db?.close();
});

describe('4.9 video autofill', () => {
  it('only the service role claims or applies, and nobody reads the attempts table', async () => {
    for (const uid of [editor, user, null]) {
      assert.equal((await rpc(uid, `select * from public.claim_recipes_for_autofill(5)`)).error?.code, INSUFFICIENT_PRIVILEGE);
      assert.equal((await rpc(uid, `select public.apply_video_autofill('[]'::jsonb)`)).error?.code, INSUFFICIENT_PRIVILEGE);
    }
    assert.equal((await rpc(editor, `select * from private.video_autofill_attempts`)).error?.code, INSUFFICIENT_PRIVILEGE);
  });

  it('claims published recipes without a video, once, within the limit', async () => {
    assert.deepEqual((await claim(2)).map((r) => r.recipe_name), ['Cá chiên', 'Gà kho']); // limit, then by slug
    assert.deepEqual((await claim()).map((r) => r.recipe_name), ['Rau xào']); // the staged recipe never
    assert.deepEqual(await claim(), []); // all pending now
    assert.equal((await attempt('a-ga-kho')).outcome, 'pending');
  });

  it('applies results: a verified pick becomes the public primary video, marked auto', async () => {
    const r = await apply([
      picked('a-ga-kho', 'dQw4w9WgXcQ'),
      { recipe_id: ids['b-ca-chien'], outcome: 'no_result' },
      { recipe_id: ids['c-rau-xao'], outcome: 'failed' },
    ]);
    assert.deepEqual(r, { assigned: 1, no_result: 1, failed: 1, skipped: 0 });
    assert.deepEqual(await publicVideo('a-ga-kho'), [{ youtube_video_id: 'dQw4w9WgXcQ', source: 'auto' }]);
    const [{ details }] = await admin(db, `select details from public.admin_audit_logs where action = 'video.autofill'`);
    assert.deepEqual(details, r);
    // A second apply of the same results changes nothing: the attempts are no longer pending.
    assert.deepEqual(await apply([picked('a-ga-kho', 'abcdefghij_')]), { assigned: 0, no_result: 0, failed: 0, skipped: 1 });
  });

  it('retries a failure after 20 hours and an empty search after 7 days, never a recipe with a video', async () => {
    assert.deepEqual(await claim(), []);
    await age('c-rau-xao', '21 hours');
    await age('b-ca-chien', '6 days');
    await age('a-ga-kho', '30 days');
    assert.deepEqual((await claim()).map((r) => r.recipe_name), ['Rau xào']);
    await age('b-ca-chien', '8 days');
    assert.deepEqual((await claim()).map((r) => r.recipe_name), ['Cá chiên']);
  });

  it('an editor wins: a choice made during a run is kept, and it is marked editor', async () => {
    assert.equal((await editorAssigns('b-ca-chien', 'EDITORPICK1')).error, null);
    assert.deepEqual(await apply([picked('b-ca-chien', 'abcdefghij_')]), { assigned: 0, no_result: 0, failed: 0, skipped: 1 });
    assert.deepEqual(await publicVideo('b-ca-chien'), [{ youtube_video_id: 'EDITORPICK1', source: 'editor' }]);
    // Assigning the auto pick by hand turns it into an editor choice.
    assert.equal((await editorAssigns('a-ga-kho', 'dQw4w9WgXcQ')).error, null);
    assert.deepEqual(await publicVideo('a-ga-kho'), [{ youtube_video_id: 'dQw4w9WgXcQ', source: 'editor' }]);
  });

  it('a video an editor removes is never suggested again; the next run looks for another', async () => {
    await apply([{ recipe_id: ids['c-rau-xao'], outcome: 'failed' }]);
    await age('c-rau-xao', '21 hours');
    await claim();
    await apply([picked('c-rau-xao', 'AUTOWRONG01')]);
    assert.deepEqual((await rpc(editor, `select public.remove_recipe_video($1, 'AUTOWRONG01') as ok`, [ids['c-rau-xao']])).rows, [{ ok: true }]);
    assert.deepEqual(await attempt('c-rau-xao'), { outcome: 'editor_removed', rejected_video_ids: ['AUTOWRONG01'] });
    const [due] = await claim(); // at once, with the rejected id handed to the function
    assert.deepEqual([due.recipe_name, due.rejected_video_ids], ['Rau xào', ['AUTOWRONG01']]);
    assert.deepEqual(await apply([picked('c-rau-xao', 'AUTOGOOD001')]), { assigned: 1, no_result: 0, failed: 0, skipped: 0 });
    assert.deepEqual(await publicVideo('c-rau-xao'), [{ youtube_video_id: 'AUTOGOOD001', source: 'auto' }]);
    // A pick that arrives after an editor removed the video (attempt no longer pending) is dropped.
    await rpc(editor, `select public.remove_recipe_video($1, 'dQw4w9WgXcQ')`, [ids['a-ga-kho']]);
    assert.deepEqual(await apply([picked('a-ga-kho', 'dQw4w9WgXcQ')]), { assigned: 0, no_result: 0, failed: 0, skipped: 1 });
    assert.deepEqual(await attempt('a-ga-kho'), { outcome: 'editor_removed', rejected_video_ids: ['dQw4w9WgXcQ'] });
    // Removing nothing records nothing.
    assert.equal((await rpc(editor, `select public.remove_recipe_video($1, 'NOTTHERE001') as ok`, [ids['c-rau-xao']])).rows[0].ok, false);
    assert.equal((await attempt('c-rau-xao')).outcome, 'assigned');
  });

  it('an unavailable primary counts as no video, and an unpublished recipe is skipped on apply', async () => {
    await svc(`select public.record_video_verification('AUTOGOOD001', $1, 'unavailable', null, null, 'not_public')`, [editor]);
    await age('c-rau-xao', '8 days');
    const due = (await claim()).map((r) => r.recipe_name);
    assert.ok(due.includes('Rau xào'), due.join());
    await admin(db, `update public.recipes set status = 'staged' where id = $1`, [ids['c-rau-xao']]);
    assert.deepEqual(await apply([picked('c-rau-xao', 'AUTONEW0001')]), { assigned: 0, no_result: 0, failed: 0, skipped: 1 });
    const rows = await admin(db, `select youtube_video_id from public.recipe_videos where recipe_id = $1`, [ids['c-rau-xao']]);
    assert.deepEqual(rows, [{ youtube_video_id: 'AUTOGOOD001' }]);
  });
});
