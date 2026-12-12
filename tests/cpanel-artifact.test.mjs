import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { verifyCpanelArtifact } from '../scripts/verify-cpanel-artifact.mjs';

async function fixture(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'pulsove-artifact-'));
  try {
    await mkdir(path.join(root, '.next/static'), { recursive: true });
    await writeFile(path.join(root, 'server.js'), 'console.log("ready")');
    await writeFile(path.join(root, '.next/static/app.js'), 'console.log("asset")');
    await writeFile(path.join(root, 'MIGRACIONES-ESPERADAS.json'), JSON.stringify({
      version: 1, migrations: [{ when: 100, hash: 'a'.repeat(64) }],
    }));
    await mkdir(path.join(root, 'node_modules/postgres/src'), { recursive: true });
    await writeFile(path.join(root, 'node_modules/postgres/package.json'), JSON.stringify({ exports: { import: './src/index.js' } }));
    await writeFile(path.join(root, 'node_modules/postgres/src/index.js'), 'export default function postgres() {}');
    return await fn(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('paquete completo sin secretos conocidos es aceptado', async () => {
  await fixture(async (root) => {
    const result = await verifyCpanelArtifact(root, ['SENSITIVE_BUILD_VALUE']);
    assert.equal(result.files, 5);
  });
});

test('bloquea secretos textuales, archivos .env y enlaces simbólicos fuera del paquete', async () => {
  await fixture(async (root) => {
    await writeFile(path.join(root, 'config.json'), '{"key":"SENSITIVE_BUILD_VALUE"}');
    await assert.rejects(verifyCpanelArtifact(root, ['SENSITIVE_BUILD_VALUE']), /confidencial/);
    await rm(path.join(root, 'config.json'));

    await writeFile(path.join(root, '.env.production'), 'SECRET=do-not-distribute');
    await assert.rejects(verifyCpanelArtifact(root, []), /entorno incluido/);
    await rm(path.join(root, '.env.production'));

    await symlink('server.js', path.join(root, 'server-link.js'));
    await verifyCpanelArtifact(root, []); // Next.js generated internal symlink
    await symlink(os.tmpdir(), path.join(root, 'outside-dir'));
    await assert.rejects(verifyCpanelArtifact(root, []), /fuera del paquete/);
  });
});

test('rechaza artefactos incompletos', async () => {
  await fixture(async (root) => {
    await rm(path.join(root, 'server.js'));
    await assert.rejects(verifyCpanelArtifact(root, []), /server.js/);
  });
});

test('rechaza un paquete cuyo manifiesto de migraciones falta o no es un archivo válido', async () => {
  await fixture(async (root) => {
    const manifest = path.join(root, 'MIGRACIONES-ESPERADAS.json');
    await rm(manifest);
    await assert.rejects(verifyCpanelArtifact(root, []), /manifiesto de migraciones/i);
    await writeFile(manifest, JSON.stringify({ version: 1, migrations: [] }));
    await assert.rejects(verifyCpanelArtifact(root, []), /manifiesto de migraciones/i);
    await rm(manifest);
    await writeFile(path.join(root, 'otro.json'), JSON.stringify({
      version: 1, migrations: [{ when: 100, hash: 'a'.repeat(64) }],
    }));
    await symlink('otro.json', manifest);
    await assert.rejects(verifyCpanelArtifact(root, []), /manifiesto de migraciones/i);
  });
});


test('rechaza un paquete cuyo preflight no puede importar postgres por sí solo', async () => {
  await fixture(async (root) => {
    await rm(path.join(root, 'node_modules/postgres/src/index.js'));
    await assert.rejects(verifyCpanelArtifact(root, []), /controlador PostgreSQL/);
  });
});
