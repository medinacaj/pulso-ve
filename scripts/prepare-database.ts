/**
 * Prepara la base de datos en el propio hosting: aplica las migraciones pendientes y
 * carga el catálogo. En el ZIP de cPanel es `preparar-base.mjs`, un archivo único que
 * no necesita el código fuente, `tsx` ni `drizzle-kit`.
 *
 * Uso:  node --env-file=<archivo privado> preparar-base.mjs            aplica los cambios
 *       node --env-file=<archivo privado> preparar-base.mjs --revisar  solo informa
 *
 * Idempotente: repetirlo no duplica nada. No borra servicios, reportes ni incidentes.
 * Conviene hacer antes una copia de seguridad si la base ya tiene datos.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { db } from '../src/lib/db/client';
import { seedCatalog } from './seed-catalog';

function migrationsFolder(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // Junto al archivo en el ZIP; un nivel arriba en el repositorio.
  const folder = [path.join(here, 'drizzle'), path.join(here, '..', 'drizzle')]
    .find((candidate) => existsSync(path.join(candidate, 'meta', '_journal.json')));
  if (!folder) throw new Error('No encuentro la carpeta drizzle/ con las migraciones.');
  return folder;
}

async function lastAppliedMigration(): Promise<number | null> {
  const [found] = await db.execute<{ history: boolean; tables: boolean }>(sql`
    select to_regclass('drizzle.__drizzle_migrations') is not null as history,
      to_regclass('public.services') is not null as tables`);
  const [last] = found.history
    ? await db.execute<{ at: string | null }>(sql`select max(created_at) as at from drizzle.__drizzle_migrations`)
    : [];
  if (last?.at) return Number(last.at);
  if (found.tables) {
    // Tablas creadas a mano: reaplicar desde cero fallaría a mitad. Mejor parar aquí.
    throw new Error('La base ya tiene tablas pero no el historial de migraciones de Drizzle. No se ha cambiado nada.');
  }
  return null;
}

async function main() {
  const reviewOnly = process.argv.includes('--revisar');
  const folder = migrationsFolder();
  const last = await lastAppliedMigration();
  const pending = readMigrationFiles({ migrationsFolder: folder }).filter((m) => last === null || m.folderMillis > last);
  console.log(`→ Migraciones pendientes: ${pending.length}`);

  if (reviewOnly) {
    console.log('✓ Solo revisión: no se ha cambiado nada.');
    return;
  }
  await migrate(db, { migrationsFolder: folder });
  console.log('✓ Migraciones al día.');
  await seedCatalog();
}

main().then(
  () => process.exit(0),
  (err) => {
    // Sin volcar el error completo: podría incluir datos de la conexión.
    console.error('✗ No se pudo preparar la base: ' + (err instanceof Error ? err.message : 'error desconocido'));
    process.exit(1);
  },
);
