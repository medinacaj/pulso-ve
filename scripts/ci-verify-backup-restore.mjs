/** Synthetic PostgreSQL disaster-recovery rehearsal for a disposable GitHub Actions service.
 * Never accepts production credentials, remote hosts, or real user data.
 * All comparisons are content fingerprints; the CI logs contain no rows.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';

const url = new URL(process.env.DATABASE_URL || 'postgresql://invalid/');
const container = process.env.POSTGRES_CONTAINER_ID || '';
assert.equal(process.env.CI, 'true', 'CI=true required');
assert.equal(process.env.ALLOW_SYNTHETIC_RESTORE_TEST, '1', 'Explicit synthetic authorization required');
assert.equal(url.protocol, 'postgresql:', 'PostgreSQL required');
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Remote DB forbidden');
assert.equal(url.port, '5432', 'Expected isolated CI PostgreSQL port');
assert.equal(url.pathname, '/pulsove_ci', 'Refusing non-CI database');
assert.equal(decodeURIComponent(url.username), 'ci', 'Refusing non-CI role');
assert.match(container, /^[0-9a-f]{12,64}$/, 'Expected GitHub Actions PostgreSQL service container');

const nonce = randomBytes(6).toString('hex');
const restoredName = 'pulsove_ci_restore_' + nonce;
const dumpPath = '/tmp/pulsove-synthetic-' + nonce + '.dump';
let created = false;
function cmd(binary, ...args) {
  return execFileSync('docker', ['exec', container, binary, ...args], {
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
}
function query(db, sql) {
  return cmd('psql', '-U', 'ci', '-d', db, '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', sql);
}
function tableNames(db) {
  return query(db, "SELECT table_schema || '.' || table_name FROM information_schema.tables WHERE table_schema IN ('public','drizzle') AND table_type='BASE TABLE' ORDER BY 1")
    .split('\n').filter(Boolean);
}
function quote(name) {
  assert.match(name, /^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Unexpected table identifier');
  return '"' + name + '"';
}
// PostgreSQL 16 can recreate migration 0002's CHECK with the same
// varchar-to-text cast on each array element instead of on the full array.
// Recognize only these two complete definitions for this one named CHECK.
// Everything else (other values, operators, and the validation flag) stays exact.
const moderationCheckValues = ["'pending'", "'approved'", "'rejected'"];
const moderationCheckOriginal = `CHECK (((moderation_status)::text = ANY ((ARRAY[${moderationCheckValues.map(value => value + '::character varying').join(', ')}])::text[])))`;
const moderationCheckRestored = `CHECK (((moderation_status)::text = ANY (ARRAY[${moderationCheckValues.map(value => '(' + value + '::character varying)::text').join(', ')}])))`;

function schemaFingerprint(db) {
  // Catalog identity/definitions exclude OIDs, dump order and session directives.
  const schema = query(db, `WITH relations AS (
    SELECT c.*, n.nspname AS ns
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'drizzle') AND c.relkind IN ('r','p','v','m','S','f')
  ), objects AS (
    SELECT 'relation' AS kind, r.ns, r.relname::text AS name, '' AS sub,
      jsonb_build_array(r.relkind, r.relpersistence, r.reloptions, a.amname,
        r.relrowsecurity, r.relforcerowsecurity,
        CASE WHEN r.relkind IN ('v','m') THEN pg_get_viewdef(r.oid, false) END,
        CASE WHEN r.relkind = 'p' THEN pg_get_partkeydef(r.oid) END,
        pg_get_expr(r.relpartbound, r.oid)) AS definition
    FROM relations r LEFT JOIN pg_am a ON a.oid = r.relam
    UNION ALL
    SELECT 'column', r.ns, r.relname, c.attname,
      jsonb_build_array(c.attnum, format_type(c.atttypid, c.atttypmod), c.attnotnull,
        c.attidentity, c.attgenerated, nc.nspname, co.collname, pg_get_expr(d.adbin, d.adrelid))
    FROM relations r JOIN pg_attribute c ON c.attrelid = r.oid
    LEFT JOIN pg_attrdef d ON d.adrelid = r.oid AND d.adnum = c.attnum
    LEFT JOIN pg_collation co ON co.oid = c.attcollation
    LEFT JOIN pg_namespace nc ON nc.oid = co.collnamespace
    WHERE c.attnum > 0 AND NOT c.attisdropped
    UNION ALL
    SELECT 'constraint', r.ns, r.relname, c.conname,
      jsonb_build_array(pg_get_constraintdef(c.oid, false), c.convalidated)
    FROM relations r JOIN pg_constraint c ON c.conrelid = r.oid
    UNION ALL
    SELECT 'index', r.ns, r.relname, i.relname,
      jsonb_build_array(pg_get_indexdef(i.oid, 0, false), x.indisvalid, x.indisready)
    FROM relations r JOIN pg_index x ON x.indrelid = r.oid JOIN pg_class i ON i.oid = x.indexrelid
    UNION ALL
    SELECT 'trigger', r.ns, r.relname, t.tgname,
      jsonb_build_array(pg_get_triggerdef(t.oid, false), t.tgenabled)
    FROM relations r JOIN pg_trigger t ON t.tgrelid = r.oid WHERE NOT t.tgisinternal
    UNION ALL
    SELECT 'sequence', r.ns, r.relname, '', jsonb_build_array(format_type(s.seqtypid, NULL),
      s.seqstart, s.seqincrement, s.seqmax, s.seqmin, s.seqcache, s.seqcycle)
    FROM relations r JOIN pg_sequence s ON s.seqrelid = r.oid
    UNION ALL
    SELECT 'enum', n.nspname, t.typname, '', jsonb_agg(e.enumlabel ORDER BY e.enumsortorder)
    FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname IN ('public', 'drizzle') GROUP BY n.nspname, t.typname
  )
  SELECT jsonb_build_array(kind, ns, name, sub, definition) FROM objects ORDER BY kind, ns, name, sub`);
  const entries = new Map();
  for (const line of schema.split('\n').filter(Boolean)) {
    const [kind, ns, name, sub, definition] = JSON.parse(line);
    const key = JSON.stringify([kind, ns, name, sub]);
    assert.ok(!entries.has(key), 'Unexpected duplicate schema catalog entry');
    const canonical = kind === 'constraint' && ns === 'public' &&
      name === 'service_comments' && sub === 'service_comments_moderation_check' &&
      definition[0] === moderationCheckRestored
      ? [moderationCheckOriginal, ...definition.slice(1)]
      : definition;
    entries.set(key, createHash('sha256').update(JSON.stringify(canonical)).digest('hex'));
  }
  assert.ok(entries.size > 0, 'Schema catalog must contain objects');
  return entries;
}
function fingerprint(db, table) {
  const [schema, name] = table.split('.');
  const qualified = quote(schema) + '.' + quote(name);
  const row = 'md5(row_to_json(t)::text)';
  return query(db, `SELECT count(*)::text || ':' || md5(COALESCE(string_agg(${row}, ',' ORDER BY ${row}), '')) FROM ${qualified} t`);
}

try {
  const originals = tableNames('pulsove_ci');
  assert.ok(originals.length >= 17, 'Migrated schema is unexpectedly incomplete');
  const essential = ['public.services', 'public.states', 'public.reports',
    'public.incidents', 'public.service_comments', 'drizzle.__drizzle_migrations'];
  for (const name of essential) assert.ok(originals.includes(name), 'Missing expected table: ' + name);

  // Ensures both nonempty catalogue and realistic synthetic citizen records are preserved.
  assert.ok(Number(query('pulsove_ci', 'SELECT count(*) FROM public.services')) > 0, 'Seed missing');
  assert.ok(Number(query('pulsove_ci', 'SELECT count(*) FROM public.reports')) > 0, 'Synthetic reports missing');

  cmd('pg_dump', '-U', 'ci', '-d', 'pulsove_ci', '--format=custom', '--no-owner', '--no-acl', '-f', dumpPath);
  cmd('pg_restore', '--list', dumpPath);
  cmd('createdb', '-U', 'ci', '-T', 'template0', restoredName);
  created = true;
  cmd('pg_restore', '-U', 'ci', '--exit-on-error', '--single-transaction', '--no-owner', '--no-acl',
    '-d', restoredName, dumpPath);
  const recovered = tableNames(restoredName);
  assert.deepEqual(recovered, originals, 'Restored table inventory differs from original');
  const originalSchema = schemaFingerprint('pulsove_ci');
  const restoredSchema = schemaFingerprint(restoredName);
  const changed = [...new Set([...originalSchema.keys(), ...restoredSchema.keys()])]
    .filter(key => originalSchema.get(key) !== restoredSchema.get(key));
  // Report only object count/types, never names or DDL.
  const summary = [...new Set(changed.map(key => JSON.parse(key)[0]))]
    .sort().join(', ');
  assert.ok(changed.length === 0,
    'Restored schema differs from original: ' + changed.length + ' entries (' + summary + ')');
  for (const table of originals) {
    assert.equal(fingerprint(restoredName, table), fingerprint('pulsove_ci', table),
      'Restored data fingerprint differs for ' + table);
  }
  console.log('Synthetic backup and restore verified: ' + originals.length + ' tables, schema catalog, and Drizzle history.');
} finally {
  if (created) {
    try { cmd('dropdb', '-U', 'ci', '--if-exists', '--force', restoredName); }
    catch { console.error('Could not remove isolated restore DB; runner cleanup will remove service'); }
  }
  try { cmd('rm', '-f', dumpPath); } catch {}
}
