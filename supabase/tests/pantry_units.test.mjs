// The database and the app must convert pantry units the same way: the server
// merges and deducts with public.convert_pantry_qty, the app checks stock and
// edits quantities with mobile/src/features/pantry/utils/units.ts. Every unit pair and
// a range of amounts is compared. Run: npm run test:db
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { after, before, describe, it } from 'node:test';

import { as, createDatabase } from './harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Node strips the TypeScript types; units.ts has no imports on purpose.
const units = await import(pathToFileURL(join(here, '..', '..', 'mobile', 'src', 'features', 'pantry', 'utils', 'units.ts')).href);

const USER = '11111111-1111-4111-8111-111111111111';
let db;

before(async () => {
  db = await createDatabase();
});
after(() => db?.close());

const appConvert = (qty, from, to) => {
  const r = units.convertQuantity(qty, from, to);
  return r.ok ? r.value : null;
};

describe('pantry unit conversion: database and app agree', () => {
  const unitNames = [
    ...Object.keys(units.STANDARD_UNITS),
    'Lít',
    'lít'.normalize('NFD'),
    ' KG ',
    'quả',
    'thìa',
    'bát',
    '',
  ];
  const amounts = [1, 2.5, 0.333, 15, 999999, 0, -3];

  it('gives the same answer for every unit pair and amount', async () => {
    const pairs = [];
    for (const from of unitNames) for (const to of unitNames) for (const q of amounts) pairs.push([q, from, to]);
    const res = await as(
      db,
      'authenticated',
      USER,
      `select x.i, public.convert_pantry_qty(x.q, x.f, x.t) as v
       from jsonb_to_recordset($1::jsonb) as x(i int, q numeric, f text, t text) order by x.i`,
      [JSON.stringify(pairs.map(([q, f, t], i) => ({ i, q, f, t })))],
    );
    assert.equal(res.error, null);
    const mismatches = [];
    for (const [i, [q, f, t]] of pairs.entries()) {
      const sql = res.rows[i].v === null ? null : Number(res.rows[i].v);
      const app = appConvert(q, f, t);
      const same = sql === null || app === null ? sql === app : Math.abs(sql - app) < 1e-9;
      if (!same) mismatches.push({ q, f, t, sql, app });
    }
    assert.deepEqual(mismatches, []);
  });

  it('refuses NaN and Infinity in both', async () => {
    const res = await as(
      db,
      'authenticated',
      USER,
      `select public.convert_pantry_qty('NaN', 'g', 'kg') as a, public.convert_pantry_qty('Infinity', 'g', 'kg') as b`,
    );
    assert.deepEqual(res.rows[0], { a: null, b: null });
    assert.equal(appConvert(Number.NaN, 'g', 'kg'), null);
    assert.equal(appConvert(Number.POSITIVE_INFINITY, 'g', 'kg'), null);
  });

  it('never turns a small mass into 0', async () => {
    const res = await as(db, 'authenticated', USER, `select public.convert_pantry_qty(1, 'mg', 'kg') as v`);
    assert.equal(Number(res.rows[0].v), 0.000001);
    assert.equal(appConvert(1, 'mg', 'kg'), 0.000001);
  });
});
