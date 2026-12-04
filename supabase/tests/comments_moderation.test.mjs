import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { admin, as, createDatabase } from './harness.mjs';

const INSUFFICIENT_PRIVILEGE = '42501';

let db;
let alice;
let bob;
let mod;
let publishedId;

before(async () => {
  db = await createDatabase();
  [{ id: alice }] = await admin(db, `insert into auth.users (email) values ('alice_mod@example.test') returning id`);
  [{ id: bob }] = await admin(db, `insert into auth.users (email) values ('bob_mod@example.test') returning id`);
  [{ id: mod }] = await admin(db, `insert into auth.users (email) values ('mod_kw@example.test') returning id`);
  await admin(db, `insert into public.user_roles (user_id, role) values ($1, 'moderator')`, [mod]);
  const [{ id: catId }] = await admin(db, `insert into public.categories (slug, name) values ('mon_chinh_kw', 'Món chính') returning id`);
  [{ id: publishedId }] = await admin(
    db,
    `insert into public.recipes (slug, name, category_id, default_servings, status, published_at)
     values ('pho-bo-kw', 'Phở bò', $1, 4, 'published', now()) returning id`,
    [catId],
  );
});

after(() => db?.close());

const post = (uid, content) =>
  as(
    db,
    'authenticated',
    uid,
    `insert into public.comments (user_id, recipe_id, content) values ($1, $2, $3) returning id, status`,
    [uid, publishedId, content],
  );

describe('comments keyword auto-moderation', () => {
  it('auto-approves normal cooking comments, including words with harmless substrings', async () => {
    const normalComments = [
      'Món này ngon quá, mình cho thêm 100 ml nước mắm đậm đà lắm!',
      'Thịt lợn kho ăn với cơm nóng rất hợp.',
      'Cho một cục đường phèn vào nước dùng sẽ thanh hơn.',
      'Đã làm thử, cả nhà đều khen ngon.',
    ];

    for (const content of normalComments) {
      const res = await post(alice, content);
      assert.equal(res.error, null, content);
      assert.equal(res.rows[0].status, 'approved', content);
      const seenByAnon = await as(db, 'anon', null, `select id from public.comments where id = $1`, [res.rows[0].id]);
      assert.equal(seenByAnon.rows.length, 1, content);
    }
  });

  it('holds sensitive, profane, link, or phone-number comments as pending for moderation', async () => {
    const sensitiveComments = [
      'Nấu như cái lồn',
      'Đồ ngu vcl luôn',
      'DM công thức dở tệ',
      'This tastes like shit',
      'Xem clip ở https://evil.example.com/123',
      'Nhắn zalo 0912.345.678 để mua gia vị nhé',
      'Chơi tài xỉu kiếm tiền online đi',
      'Vào shop.xyz mua ngay',
    ];

    for (const content of sensitiveComments) {
      const res = await post(alice, content);
      assert.equal(res.error, null, content);
      assert.equal(res.rows[0].status, 'pending', content);
      const id = res.rows[0].id;
      const seenByBob = await as(db, 'authenticated', bob, `select id from public.comments where id = $1`, [id]);
      const seenByMod = await as(db, 'authenticated', mod, `select id from public.comments where id = $1`, [id]);
      assert.equal(seenByBob.rows.length, 0, content);
      assert.equal(seenByMod.rows.length, 1, content);
    }
  });

  it('re-evaluates on edit: clean -> sensitive becomes pending; pending -> clean becomes approved', async () => {
    // A fresh author: alice has just posted 12 comments, so the burst rule (20261130031647) would hold this one.
    const [{ id: carol }] = await admin(db, `insert into auth.users (email) values ('carol_mod@example.test') returning id`);
    const ins = await post(carol, 'Bình luận ban đầu rất ổn.');
    assert.equal(ins.rows[0].status, 'approved');
    const id = ins.rows[0].id;

    const toSensitive = await as(
      db,
      'authenticated',
      carol,
      `update public.comments set content = 'Sửa lại thành dm spam' where id = $1 returning status`,
      [id],
    );
    assert.equal(toSensitive.rows[0].status, 'pending');

    const toClean = await as(
      db,
      'authenticated',
      carol,
      `update public.comments set content = 'Sửa lại cho lịch sự hơn' where id = $1 returning status`,
      [id],
    );
    assert.equal(toClean.rows[0].status, 'approved');
  });

  it('never lets clients read the keyword rules or call internal moderation helpers', async () => {
    for (const [role, uid] of [
      ['anon', null],
      ['authenticated', alice],
      ['authenticated', mod],
    ]) {
      const tbl = await as(db, role, uid, `select pattern from private.comment_review_rules`);
      assert.equal(tbl.error?.code, INSUFFICIENT_PRIVILEGE);
      const fn = await as(db, role, uid, `select private.comment_needs_review('hello')`);
      assert.equal(fn.error?.code, INSUFFICIENT_PRIVILEGE);
    }
  });
});

// Security audit YC-SEC-02..04 (migration 20261130031647).
describe('comment auto-moderation hardening', () => {
  const newUser = async (email) =>
    (await admin(db, `insert into auth.users (email) values ($1) returning id`, [email]))[0].id;

  it('holds profanity typed in NFD or split by invisible characters', async () => {
    const dave = await newUser('dave_mod@example.test');
    for (const content of [
      'Nấu như cái lồn'.normalize('NFD'),
      'Nấu như cái l\u200bồn',
      'Đồ ngu v\u00adcl luôn',
      'Xem ở http\u200b://evil.example.com',
    ]) {
      const res = await post(dave, content);
      assert.equal(res.error, null, JSON.stringify(content));
      assert.equal(res.rows[0].status, 'pending', JSON.stringify(content));
    }
  });

  it("an author's edit cannot undo a moderator's hold", async () => {
    const erin = await newUser('erin_mod@example.test');
    const ins = await post(erin, 'Món này ngon');
    assert.equal(ins.rows[0].status, 'approved');
    const id = ins.rows[0].id;

    const hold = await as(db, 'authenticated', mod, `select public.moderate_community_content('comments', $1, 'pending', 'đang xem báo cáo')`, [id]);
    assert.equal(hold.error, null);
    const edit = await as(db, 'authenticated', erin, `update public.comments set content = 'Món này ngon!' where id = $1 returning status`, [id]);
    assert.equal(edit.rows[0].status, 'pending');
    const anon = await as(db, 'anon', null, `select id from public.comments where id = $1`, [id]);
    assert.equal(anon.rows.length, 0);

    // A moderator approval followed by an author edit also gets a second look.
    await as(db, 'authenticated', mod, `select public.moderate_community_content('comments', $1, 'approved', 'ok')`, [id]);
    const reedit = await as(db, 'authenticated', erin, `update public.comments set content = 'Món này rất ngon' where id = $1 returning status`, [id]);
    assert.equal(reedit.rows[0].status, 'pending');
  });

  it('holds a burst: from the 6th comment within 10 minutes', async () => {
    const frank = await newUser('frank_mod@example.test');
    const statuses = [];
    for (let i = 1; i <= 7; i++) statuses.push((await post(frank, `Bình luận số ${i}`)).rows[0].status);
    assert.deepEqual(statuses, ['approved', 'approved', 'approved', 'approved', 'approved', 'pending', 'pending']);
    // Another user is not affected by frank's burst.
    const grace = await newUser('grace_mod@example.test');
    assert.equal((await post(grace, 'Ngon quá')).rows[0].status, 'approved');
  });

  it('a moderator decision is kept: the RPC never triggers auto-moderation', async () => {
    const hank = await newUser('hank_mod@example.test');
    const ins = await post(hank, 'Chuẩn vị');
    const id = ins.rows[0].id;
    const rej = await as(db, 'authenticated', mod, `select public.moderate_community_content('comments', $1, 'rejected', 'spam')`, [id]);
    assert.equal(rej.error, null);
    const [row] = await admin(db, `select status from public.comments where id = $1`, [id]);
    assert.equal(row.status, 'rejected');
  });
});

describe('admin comment review rules RPCs', () => {
  const newUser = async (email) =>
    (await admin(db, `insert into auth.users (email) values ($1) returning id`, [email]))[0].id;

  it('blocks anon and non-moderator users from listing or mutating rules', async () => {
    for (const [role, uid] of [
      ['anon', null],
      ['authenticated', alice],
    ]) {
      assert.equal((await as(db, role, uid, `select * from public.list_comment_review_rules()`)).error?.code, INSUFFICIENT_PRIVILEGE);
      assert.equal(
        (await as(db, role, uid, `select * from public.add_comment_review_rule('spammoi', 'folded_word', null)`)).error?.code,
        INSUFFICIENT_PRIVILEGE,
      );
      assert.equal((await as(db, role, uid, `select public.toggle_comment_review_rule(1, false)`)).error?.code, INSUFFICIENT_PRIVILEGE);
      assert.equal((await as(db, role, uid, `select public.delete_comment_review_rule(1)`)).error?.code, INSUFFICIENT_PRIVILEGE);
    }
  });

  it('lets moderators add, toggle, and delete rules that immediately affect comment moderation', async () => {
    const tester = await newUser('rule_tester@example.test');

    const initial = await as(db, 'authenticated', mod, `select * from public.list_comment_review_rules()`);
    assert.equal(initial.error, null);
    assert.ok(initial.rows.length > 0);

    // Before adding rule, this phrase is auto-approved.
    assert.equal((await post(tester, 'Bán thực phẩm chức năng giá rẻ')).rows[0].status, 'approved');

    // Add folded_word rule with Vietnamese diacritics; RPC normalizes to folded lowercase.
    const added = await as(
      db,
      'authenticated',
      mod,
      `select * from public.add_comment_review_rule('  Thực Phẩm Chức Năng  ', 'folded_word', 'Quảng cáo')`,
    );
    assert.equal(added.error, null);
    const rule = added.rows[0];
    assert.equal(rule.pattern, 'thuc pham chuc nang');
    assert.equal(rule.is_active, true);
    assert.equal(rule.note, 'Quảng cáo');

    // Now the comment is held as pending.
    assert.equal((await post(tester, 'Mua thực phẩm chức năng ở đây')).rows[0].status, 'pending');

    // Disabling the rule lets comments pass again.
    const toggledOff = await as(db, 'authenticated', mod, `select public.toggle_comment_review_rule($1, false)`, [rule.id]);
    assert.equal(toggledOff.error, null);
    assert.equal((await post(tester, 'Ăn thực phẩm chức năng có tốt không?')).rows[0].status, 'approved');

    // Re-enabling holds it again, and deleting removes it.
    await as(db, 'authenticated', mod, `select public.toggle_comment_review_rule($1, true)`, [rule.id]);
    assert.equal((await post(tester, 'Bán thực phẩm chức năng')).rows[0].status, 'pending');

    const deleted = await as(db, 'authenticated', mod, `select public.delete_comment_review_rule($1)`, [rule.id]);
    assert.equal(deleted.error, null);
    const afterDelete = await as(db, 'authenticated', mod, `select id from public.list_comment_review_rules() where id = $1`, [rule.id]);
    assert.equal(afterDelete.rows.length, 0);
  });

  it('rejects empty patterns, invalid regex, duplicates, and missing rule ids', async () => {
    assert.equal((await as(db, 'authenticated', mod, `select * from public.add_comment_review_rule('   ', 'folded_word', null)`)).error?.code, '22023');
    assert.equal((await as(db, 'authenticated', mod, `select * from public.add_comment_review_rule('[unclosed', 'raw_regex', null)`)).error?.code, '22023');
    assert.equal((await as(db, 'authenticated', mod, `select * from public.add_comment_review_rule('dm', 'folded_word', null)`)).error?.code, '23505');
    assert.equal((await as(db, 'authenticated', mod, `select public.toggle_comment_review_rule(999999, false)`)).error?.code, 'P0002');
    assert.equal((await as(db, 'authenticated', mod, `select public.delete_comment_review_rule(999999)`)).error?.code, 'P0002');
  });
});
