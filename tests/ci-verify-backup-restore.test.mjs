import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const verifier = fileURLToPath(new URL('../scripts/ci-verify-backup-restore.mjs', import.meta.url));
const fakeDocker = `#!/usr/bin/env node
const fs = require('node:fs');
const [, , operation, container, binary, ...args] = process.argv;
if (operation !== 'exec' || container !== 'abcdef123456') process.exit(99);
fs.appendFileSync(process.env.FIXTURE_LOG, binary + '\\n');
const restored = args.some(arg => arg.startsWith('pulsove_ci_restore_'));
if (binary === 'psql') {
  const sql = args.at(-1);
  if (sql.includes('WITH relations AS')) {
    const rows = [
      ['relation','public','reports','',['r']],
      ['column','public','reports','id',[1,'integer',true]],
      ['relation','public','report_dates','',['v','SELECT 1']]
    ];
    if (!(restored && process.env.FIXTURE === 'ddl'))
      rows.push(['constraint','public','reports','example_ck',['CHECK (id > 0)', true]]);
    const original = "CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying])::text[])))";
    const recast = "CHECK (((status)::text = ANY (ARRAY[('pending'::character varying)::text, ('approved'::character varying)::text])))";
    const edited = "CHECK (((status)::text = ANY (ARRAY[('pending'::character varying)::text, ('deleted'::character varying)::text])))";
    const check = !restored ? original
      : process.env.FIXTURE === 'recast' ? recast
      : process.env.FIXTURE === 'check-edited' ? edited : original;
    rows.push(['constraint','public','reports','status_ck',[check, true]]);
    if (restored && process.env.FIXTURE === 'reordered') rows.reverse();
    console.log(rows.map(row => JSON.stringify(row)).join('\\n'));
  } else if (sql.includes('information_schema')) {
    console.log(['drizzle.__drizzle_migrations', 'public.services', 'public.states',
      'public.reports', 'public.incidents', 'public.service_comments',
      ...Array.from({length: 11}, (_, n) => 'public.extra_' + n)].join('\\n'));
  } else if (sql.includes('row_to_json')) {
    console.log(restored && process.env.FIXTURE === 'rows' ? '1:changed' : '1:matching');
  } else console.log('1');
} else if (!['pg_dump','pg_restore','createdb','dropdb','rm'].includes(binary)) {
  process.exit(98);
}
`;

function run(t, mode, database = 'postgresql://ci:ci@localhost:5432/pulsove_ci') {
  const bin = mkdtempSync(join(tmpdir(), 'pulsove-restore-test-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  const docker = join(bin, 'docker');
  const log = join(bin, 'calls.log');
  writeFileSync(docker, fakeDocker);
  chmodSync(docker, 0o700);
  writeFileSync(log, '');
  const result = spawnSync(process.execPath, [verifier], {
    encoding: 'utf8', env: { ...process.env, PATH: bin + delimiter + process.env.PATH,
      POSTGRES_CONTAINER_ID: 'abcdef123456', CI: 'true', ALLOW_SYNTHETIC_RESTORE_TEST: '1',
      DATABASE_URL: database, FIXTURE: mode, FIXTURE_LOG: log }
  });
  return { ...result, calls: readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) };
}

test('same schema catalog passes', t => {
  const r = run(t, 'identical');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /17 tables, schema catalog/);
  assert.deepEqual(r.calls.slice(-2), ['dropdb', 'rm']);
});

test('restored schema catalog entries may appear in a different order', t => {
  const r = run(t, 'reordered');
  assert.equal(r.status, 0, r.stderr);
});

test('missing constraint with identical rows fails and cleans up', t => {
  const r = run(t, 'ddl');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /Restored schema differs from original/);
  assert.doesNotMatch(r.stderr, /ALTER TABLE|example_ck/);
  assert.deepEqual(r.calls.slice(-2), ['dropdb', 'rm']);
});

test('CHECK re-deparsed by PostgreSQL with moved casts passes', t => {
  const r = run(t, 'recast');
  assert.equal(r.status, 0, r.stderr);
});

test('CHECK with different allowed values fails', t => {
  const r = run(t, 'check-edited');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /Restored schema differs from original: 1 entries \(constraint\)/);
  assert.doesNotMatch(r.stderr, /status_ck|deleted/);
});

test('changed rows with identical schema still fail and clean up', t => {
  const r = run(t, 'rows');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /Restored data fingerprint differs/);
  assert.deepEqual(r.calls.slice(-2), ['dropdb', 'rm']);
});

test('nonlocal database refused before any commands', t => {
  const r = run(t, 'identical', 'postgresql://ci:ci@db.invalid:5432/pulsove_ci');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /Remote DB forbidden/);
  assert.deepEqual(r.calls, []);
});
