import assert from 'node:assert/strict';
import test from 'node:test';
import { compareMigrationHistory, validateMigrationManifest, validateNamecheapConfiguration } from '../scripts/preflight-namecheap.mjs';

const base = {
  NODE_ENV: 'production',
  SITE_URL: 'https://staging.example.org',
  DATABASE_URL: 'postgresql://staging_user:random@db.example.org:5432/pulsove_staging',
  ANONYMIZATION_SALT: 'LOCAL_NON_SENSITIVE_SAMPLE_HASH_SALT_12345',
  PUBLIC_INDEXABLE: 'false',
  ENABLE_TECHNICAL_CHECKS: 'false',
  ADMIN_ACCESS_ENABLED: 'false',
};

test('configuración de staging: diagnóstico sin afirmar monitoreo real', () => {
  const result = validateNamecheapConfiguration(base, '22.16.0');
  assert.deepEqual(result.failures, []);
  assert.ok(result.warnings.some((item) => item.includes('Colector técnico deshabilitado')));
  assert.ok(result.warnings.some((item) => item.includes('Centro de Control deshabilitado')));
});

test('rechaza Node antiguo, HTTP, secretos de ejemplo y PostgreSQL de CI', () => {
  const env = {
    ...base,
    NODE_ENV: 'development',
    SITE_URL: 'http://staging.example.org/',
    DATABASE_URL: 'postgresql://ci:ci@localhost:5432/pulsove_ci',
    ANONYMIZATION_SALT: 'reemplazar-con-otro-secreto-aleatorio',
  };
  const result = validateNamecheapConfiguration(env, '20.11.0');
  assert.ok(result.failures.some((line) => line.includes('Node.js 22+')));
  assert.ok(result.failures.some((line) => line.includes('NODE_ENV')));
  assert.ok(result.failures.some((line) => line.includes('SITE_URL')));
  assert.ok(result.failures.some((line) => line.includes('CI')));
  assert.ok(result.failures.some((line) => line.includes('ANONYMIZATION_SALT')));
  assert.equal(JSON.stringify(result).includes('postgresql://'), false);
  assert.equal(JSON.stringify(result).includes('reemplazar-con-otro'), false);
});

test('autenticación habilitada exige JWT, clave TOTP y único administrador', () => {
  const result = validateNamecheapConfiguration({ ...base, ADMIN_ACCESS_ENABLED: 'true' }, '22.16.0');
  assert.ok(result.failures.some((line) => line.includes('JWT_SECRET')));
  assert.ok(result.failures.some((line) => line.includes('TOTP')));
  assert.ok(result.failures.some((line) => line.includes('ADMIN_OWNER_EMAIL')));
  const valid = validateNamecheapConfiguration({
    ...base,
    ADMIN_ACCESS_ENABLED: 'true',
    JWT_SECRET: 'THIS_IS_A_FAKE_TEST_SECRET_ONLY_WITH_SUFFICIENT_LENGTH',
    ADMIN_TOTP_SECRET_BASE32: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
    ADMIN_OWNER_EMAIL: 'owner@example.org',
  }, '22.16.0');
  assert.deepEqual(valid.failures, []);
});

test('la indexación pública y la cabecera de proxy generan advertencias', () => {
  const result = validateNamecheapConfiguration({
    ...base,
    PUBLIC_INDEXABLE: 'true',
    TRUSTED_CLIENT_IP_HEADER: 'x-forwarded-for',
  }, '23.0.0');
  assert.ok(result.warnings.some((line) => line.includes('Indexación')));
  assert.ok(result.warnings.some((line) => line.includes('proxy')));
});

test('cuentas públicas no se declaran listas sin token, proveedor y remitente', () => {
  const off = validateNamecheapConfiguration({ ...base, PUBLIC_ACCOUNTS_ENABLED: 'false' }, '22.16.0');
  assert.deepEqual(off.failures, []);
  assert.ok(off.warnings.some((message) => message.includes('Cuentas ciudadanas deshabilitadas')));

  const missing = validateNamecheapConfiguration({ ...base, PUBLIC_ACCOUNTS_ENABLED: 'true' }, '22.16.0');
  assert.ok(missing.failures.some((message) => message.includes('ACCOUNT_TOKEN_SECRET')));
  assert.ok(missing.failures.some((message) => message.includes('RESEND_API_KEY')));
  assert.ok(missing.failures.some((message) => message.includes('ACCOUNT_MAIL_FROM')));

  const valid = validateNamecheapConfiguration({
    ...base,
    PUBLIC_ACCOUNTS_ENABLED: 'true',
    ACCOUNT_TOKEN_SECRET: 'A'.repeat(60),
    RESEND_API_KEY: 're_FAKE_CI_ONLY_WILL_NOT_SEND_EMAIL',
    ACCOUNT_MAIL_FROM: 'cuentas@example.org',
  }, '22.16.0');
  assert.deepEqual(valid.failures, []);
  assert.ok(valid.warnings.some((message) => message.includes('SPF/DKIM/DMARC')));
  assert.equal(JSON.stringify(valid).includes('FAKE_CI_ONLY'), false);
});

test('solo acepta un manifiesto versionado con fechas ascendentes y huellas SHA-256', () => {
  const migration = { when: 100, hash: 'a'.repeat(64) };
  assert.doesNotThrow(() => validateMigrationManifest({ version: 1, migrations: [migration] }));
  assert.throws(() => validateMigrationManifest({ version: 1, migrations: [] }), /manifiesto/i);
  assert.throws(() => validateMigrationManifest({ version: 1, migrations: [migration, migration] }), /manifiesto/i);
  assert.throws(() => validateMigrationManifest({ version: 1, migrations: [{ ...migration, hash: 'invalido' }] }), /manifiesto/i);
});

test('identifica historial incompleto, huellas divergentes e historial adicional', () => {
  const expected = [{ when: 100, hash: 'a'.repeat(64) }, { when: 200, hash: 'b'.repeat(64) }];
  const rows = expected.map(entry => ({ ...entry, when: String(entry.when) }));
  assert.equal(compareMigrationHistory(expected, rows), 'matches');
  assert.equal(compareMigrationHistory(expected, rows.slice(0, 1)), 'missing');
  assert.equal(compareMigrationHistory(expected, [rows[0], { ...rows[1], hash: 'c'.repeat(64) }]), 'mismatch');
  assert.equal(compareMigrationHistory(expected, [...rows, { when: '300', hash: 'd'.repeat(64) }]), 'mismatch');
});
