#!/usr/bin/env node
// One-time backfill for public.ingredients.pantry_group on YoChef v2.
// Uses the legacy prefix rules to populate initial groups after adding the column.
//
// Usage:
//   node scripts/backfill_pantry_group.mjs          # dry-run: prints counts and sample diffs
//   node scripts/backfill_pantry_group.mjs --apply  # owner-approved write to v2
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { classifyIngredientGroup } from '../supabase/seed/lib/pantry_group.mjs';
import { V2_REF } from './lib/v2.mjs';

const { values } = parseArgs({
  options: {
    apply: { type: 'boolean', default: false },
  },
});

function runDbQuery(sql, outputJson = false) {
  const dir = mkdtempSync(join(tmpdir(), 'yochef-backfill-'));
  const file = join(dir, 'query.sql');
  writeFileSync(file, sql, 'utf8');
  try {
    const args = [
      'supabase',
      'db',
      'query',
      '--linked',
      '--project-ref',
      V2_REF,
      ...(outputJson ? ['--output-format', 'json'] : []),
      '--file',
      process.platform === 'win32' ? `"${file}"` : file,
    ];
    const r = spawnSync('npx', args, {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    if (r.status !== 0) {
      console.error(r.stderr || r.stdout || `supabase db query exited with ${r.status}`);
      process.exit(r.status ?? 1);
    }
    return r.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const raw = runDbQuery(
  'select id, name, pantry_group from public.ingredients order by name;',
  true,
);
const parsed = JSON.parse(raw);
const rows = Array.isArray(parsed) ? parsed : (parsed.rows ?? []);

const updates = [];
const counts = { meat_seafood: 0, vegetables: 0, spices: 0, dry_other: 0 };

for (const row of rows) {
  const target = classifyIngredientGroup(row.name);
  counts[target] += 1;
  if (row.pantry_group !== target) {
    updates.push({ id: row.id, name: row.name, from: row.pantry_group, to: target });
  }
}

console.log(`Total ingredients: ${rows.length}`);
console.log('Target distribution:', counts);
console.log(`Rows needing update: ${updates.length}`);

if (updates.length === 0) {
  console.log('Nothing to update.');
  process.exit(0);
}

for (const u of updates.slice(0, 15)) {
  console.log(`  ${u.name}: ${u.from} -> ${u.to}`);
}
if (updates.length > 15) {
  console.log(`  ... and ${updates.length - 15} more`);
}

if (!values.apply) {
  console.log('\nDry-run only. Re-run with --apply (with owner approval) to write to v2.');
  process.exit(0);
}

const esc = (s) => `'${String(s).replace(/'/g, "''")}'`;
const valuesSql = updates
  .map((u) => `(${esc(u.id)}::uuid, ${esc(u.to)})`)
  .join(',\n  ');

const sql = `
begin;
update public.ingredients as i
set pantry_group = v.pantry_group
from (values
  ${valuesSql}
) as v(id, pantry_group)
where i.id = v.id
  and i.pantry_group is distinct from v.pantry_group;
commit;
`;

runDbQuery(sql, false);
console.log(`Applied ${updates.length} pantry_group updates to ${V2_REF}.`);
