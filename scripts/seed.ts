/**
 * Carga o sincroniza el catálogo (scripts/seed-catalog.ts). Idempotente.
 *
 * Uso: npm run db:seed   (requiere DATABASE_URL en .env y las migraciones ya
 * aplicadas — ver npm run db:migrate:deploy)
 */
import 'dotenv/config';
import { seedCatalog } from './seed-catalog';

seedCatalog().then(
  () => process.exit(0),
  (err) => {
    console.error('✗ Seed falló:', err);
    process.exit(1);
  },
);
