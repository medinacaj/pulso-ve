import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, parseNameStatus } from '../scripts/check-codex-scope.mjs';

const ok = (path, status = 'M') => assert.deepEqual(evaluate([{ status, path }]), [], path);
const bad = (path, status = 'M') => assert.equal(evaluate([{ status, path }]).length, 1, path);

test('permite catálogo, pruebas nuevas, documentación y README', () => {
  ok('src/lib/db/seed-data/catalog-venezuela.ts');
  ok('src/lib/db/seed-data/services.ts');
  ok('tests/seed-data.test.ts', 'A');
  ok('tests/nuevo.test.mjs', 'A');
  ok('docs/CATALOGO-SERVICIOS.md');
  ok('README.md');
});

test('bloquea motor, diseño, configuración, migraciones y reglas de agentes', () => {
  for (const path of [
    'src/lib/engine/anomaly.ts',
    'src/components/home/Hero.tsx',
    'src/app/page.tsx',
    'src/app/globals.css',
    'tailwind.config.ts',
    'next.config.mjs',
    'package.json',
    'package-lock.json',
    '.github/workflows/p1-quality.yml',
    '.env.example',
    'drizzle/0004_x.sql',
    'scripts/seed.ts',
    'src/lib/db/seed-data/categories.ts',
    'src/lib/db/schema.ts',
    'tests/engine-windows.test.ts',
    'tests/setup.ts',
    'docs/DESPLIEGUE-NAMECHEAP.md',
    'docs/agent-workflow.md',
    'AGENTS.md',
    'CLAUDE.md',
    '.claude/rules/seo-tecnico.md',
  ]) bad(path);
});

test('bloquea borrados aunque la ruta esté permitida', () => {
  bad('tests/nav.test.ts', 'D');
  bad('docs/SEO-PENDIENTE.md', 'D');
});

test('lee la salida de git diff --name-status', () => {
  assert.deepEqual(parseNameStatus('M\tREADME.md\nA\tsrc/app/x.tsx\n'), [
    { status: 'M', path: 'README.md' },
    { status: 'A', path: 'src/app/x.tsx' },
  ]);
});
