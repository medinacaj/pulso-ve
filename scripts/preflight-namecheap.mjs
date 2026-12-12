/**
 * Read-only preflight for a manually installed Namecheap/cPanel standalone app.
 * Does not migrate, seed, alter DNS, send mail or check external services.
 * Prints no secrets or internal database hostnames.
 */
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const MIGRATION_MANIFEST_FILE = 'MIGRACIONES-ESPERADAS.json';

export function validateMigrationManifest(manifest) {
  if (manifest?.version !== 1 || !Array.isArray(manifest.migrations) || !manifest.migrations.length) {
    throw new Error('Manifiesto de migraciones inválido');
  }
  let previous = 0;
  for (const row of manifest.migrations) {
    if (!Number.isSafeInteger(row?.when) || row.when <= previous ||
        typeof row.hash !== 'string' || !/^[0-9a-f]{64}$/.test(row.hash)) {
      throw new Error('Manifiesto de migraciones inválido');
    }
    previous = row.when;
  }
}

export function compareMigrationHistory(expected, rows) {
  const hashes = new Map(expected.map(({ when, hash }) => [String(when), hash]));
  const seen = new Set();
  for (const entry of rows) {
    const when = String(entry.when);
    if (seen.has(when) || hashes.get(when) !== entry.hash || !hashes.has(when)) return 'mismatch';
    seen.add(when);
  }
  return seen.size === hashes.size ? 'matches' : 'missing';
}

export function validateNamecheapConfiguration(env = process.env, nodeVersion = process.versions.node) {
  const failures = [];
  const warnings = [];

  const major = Number.parseInt(String(nodeVersion).split('.')[0] ?? '0', 10);
  if (!Number.isInteger(major) || major < 22) failures.push('Node.js 22+ requerido');
  if (env.NODE_ENV !== 'production') failures.push('NODE_ENV debe ser production');

  let site;
  try {
    site = new URL(env.SITE_URL ?? '');
    if (site.protocol !== 'https:' || site.username || site.password ||
        site.pathname !== '/' || site.search || site.hash) throw Error();
  } catch {
    failures.push('SITE_URL debe ser un origen HTTPS sin ruta');
  }

  const databaseUrl = env.DATABASE_URL ?? '';
  let databaseValid = false;
  try {
    const parsed = new URL(databaseUrl);
    databaseValid = ['postgresql:', 'postgres:'].includes(parsed.protocol) &&
      Boolean(parsed.hostname) && Boolean(parsed.username) && Boolean(parsed.pathname.slice(1));
  } catch {
    databaseValid = false;
  }
  if (!databaseValid) failures.push('DATABASE_URL PostgreSQL no configurada');
  if (/pulsove_dev_pw|ci:ci@|pulsove_ci|pulsove_package/i.test(databaseUrl)) {
    failures.push('DATABASE_URL contiene credenciales de ejemplo o CI');
  }

  const salt = env.ANONYMIZATION_SALT ?? '';
  if (salt.length < 32 || salt.toLowerCase().includes('reemplazar')) {
    failures.push('ANONYMIZATION_SALT no es apta para tráfico real');
  }

  if (env.ADMIN_ACCESS_ENABLED === 'true') {
    const secret = env.JWT_SECRET ?? '';
    if (secret.length < 40 || secret.toLowerCase().includes('reemplazar')) {
      failures.push('JWT_SECRET administrativa insuficiente');
    }
    if (!/^[A-Z2-7]{32,}$/i.test(env.ADMIN_TOTP_SECRET_BASE32 ?? '')) {
      failures.push('ADMIN_TOTP_SECRET_BASE32 no configurada');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.ADMIN_OWNER_EMAIL ?? '')) {
      failures.push('ADMIN_OWNER_EMAIL no configurado');
    }
  } else {
    warnings.push('Centro de Control deshabilitado; no hay acceso administrativo todavía');
  }

  if (env.PUBLIC_ACCOUNTS_ENABLED === 'true') {
    const accountSecret = env.ACCOUNT_TOKEN_SECRET ?? '';
    if (accountSecret.length < 48 ||
        /reemplazar|example|test_secret|ci_only/i.test(accountSecret)) {
      failures.push('ACCOUNT_TOKEN_SECRET insuficiente');
    }
    if (!/^re_[a-zA-Z0-9_-]{10,}$/.test(env.RESEND_API_KEY ?? '')) {
      failures.push('RESEND_API_KEY no configurada');
    }
    if (!/^[^<>\r\n\s@]+@[^<>\r\n\s@]+\.[^<>\r\n\s@]+$/.test(env.ACCOUNT_MAIL_FROM ?? '')) {
      failures.push('ACCOUNT_MAIL_FROM no configurado');
    }
    warnings.push('Verificar SPF/DKIM/DMARC, entrega de correo, privacidad y rate limiting externamente');
  } else {
    warnings.push('Cuentas ciudadanas deshabilitadas; no se enviarán verificaciones ni recuperaciones');
  }

  if (env.ENABLE_TECHNICAL_CHECKS !== 'true') {
    warnings.push('Colector técnico deshabilitado; no hay sondeos automáticos');
  } else {
    warnings.push('Colector marcado activo: verificar frecuencia, fuentes autorizadas y frescura por separado');
  }
  if (env.PUBLIC_INDEXABLE === 'true') {
    warnings.push('Indexación activada: exige aprobación SEO y pruebas de seguridad antes de abrir tráfico');
  }
  if (env.TRUSTED_CLIENT_IP_HEADER) {
    warnings.push('Validar que el proxy sobrescribe la cabecera IP configurada');
  }
  if (!env.REDIS_URL) {
    warnings.push('Rate limiting en memoria: válido solo en instancia única');
  }

  return { failures, warnings };
}

export async function runNamecheapPreflight() {
  const result = validateNamecheapConfiguration();
  const database = { connected: false, compatible: false, schemaPresent: false, migrationHistory: 'not_checked' };
  let exitCode = result.failures.length ? 1 : 0;
  let manifest;
  if (exitCode === 0) {
    try {
      manifest = JSON.parse(await readFile(new URL(MIGRATION_MANIFEST_FILE, import.meta.url), 'utf8'));
      validateMigrationManifest(manifest);
    } catch {
      exitCode = 1;
      result.failures.push('Manifiesto de migraciones ausente o inválido; volver a preparar el paquete');
    }
  }
  if (exitCode === 0) {
    let client;
    try {
      const { default: postgres } = await import('postgres');
      client = postgres(process.env.DATABASE_URL, {
        max: 1,
        connect_timeout: 5,
        idle_timeout: 5,
      });

      await client.begin('read only', async tx => {
        const [info] = await tx`
          select current_setting('server_version_num')::int as version,
            to_regclass('public.services') is not null as services,
            to_regclass('public.technical_checks') is not null as technical_checks
        `;
        database.connected = true;
        database.compatible = Number(info.version) >= 160000;
        database.schemaPresent = Boolean(info.services && info.technical_checks);
        if (!database.compatible) {
          exitCode = 4;
          result.failures.push('PostgreSQL 16+ no disponible');
          return;
        }
        if (!database.schemaPresent) {
          exitCode = 3;
          database.migrationHistory = 'missing';
          result.failures.push('Migraciones requeridas; esquema incompleto');
          return;
        }
        const rows = await tx`select created_at::text as "when", hash from drizzle.__drizzle_migrations`;
        database.migrationHistory = compareMigrationHistory(manifest.migrations, rows);
        if (database.migrationHistory !== 'matches') {
          exitCode = 3;
          result.failures.push(database.migrationHistory === 'missing'
            ? 'Faltan migraciones esperadas para este paquete'
            : 'El historial de migraciones difiere del esperado para este paquete');
        }
      });
    } catch (error) {
      if (error?.code === '42501') {
        exitCode = 2;
        database.migrationHistory = 'unreadable';
        result.failures.push('El usuario configurado no puede leer el historial de migraciones');
      } else if (error?.code === '42P01' || error?.code === '3F000') {
        exitCode = 3;
        database.migrationHistory = 'missing';
        result.failures.push('No se encontró el historial de migraciones de Drizzle');
      } else {
        exitCode = 4;
        result.failures.push('No fue posible verificar PostgreSQL con la configuración indicada');
      }
    } finally {
      if (client) await client.end({ timeout: 2 }).catch(() => {});
    }
  }

  console.log(JSON.stringify({
    status: exitCode === 0 ? 'configuration_checks_passed' : 'blocked',
    checks: {
      node: process.versions.node,
      database,
      failures: result.failures,
      warnings: result.warnings,
    },
    note: 'No verifica DNS, TLS público, cron, correo, MFA de usuario, alertas, restauración o aptitud de producción',
  }, null, 2));
  return exitCode;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runNamecheapPreflight().then(
    (code) => { process.exitCode = code; },
    () => {
      console.error('Preflight no concluyó. Revisar configuración privada.');
      process.exitCode = 4;
    },
  );
}
