import { access, cp, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function isEnvironmentFile(name) {
  return name === '.env' || name.startsWith('.env.');
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') return false;
    throw error;
  }
}

async function rejectEnvironmentFiles(folder, relative = '') {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const entryPath = path.join(folder, entry.name);
    const relativePath = path.join(relative, entry.name);
    if (isEnvironmentFile(entry.name)) {
      throw new Error('Archivo de entorno prohibido en paquete: ' + relativePath);
    }
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      await rejectEnvironmentFiles(entryPath, relativePath);
    }
  }
}

/**
 * The incident engine cycle (npm run aggregate:run) normally runs with tsx from the
 * source tree, which the standalone ZIP does not carry. Bundle it into one
 * self-contained ESM file so a cPanel cron can run `node aggregate-cron.mjs` from the
 * application root. Environment comes from the process (e.g. `node --env-file=...`),
 * never from the package.
 */
export async function bundleScript(entry, outDir, name) {
  const { build } = await import('esbuild');
  const outfile = path.join(outDir, name);
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    logLevel: 'warning',
    legalComments: 'none',
    banner: { js: "import { createRequire as __pulsoveRequire } from 'node:module'; const require = __pulsoveRequire(import.meta.url);" },
  });
  return outfile;
}

/**
 * Stage the already-built Next.js standalone artifact for Namecheap cPanel.
 * Does not build, upload, migrate, run cron, or connect to production.
 * cPanel's Application startup file is server.js in the staged root.
 */
export async function prepareCpanel(root = process.cwd()) {
  const sourceRoot = path.resolve(root);
  const standalone = path.join(sourceRoot, '.next', 'standalone');
  const staticAssets = path.join(sourceRoot, '.next', 'static');
  const publicAssets = path.join(sourceRoot, 'public');
  const preflight = path.join(sourceRoot, 'scripts', 'preflight-namecheap.mjs');
  const deployGuide = path.join(sourceRoot, 'docs', 'DESPLIEGUE-NAMECHEAP.md');
  const engineCron = path.join(sourceRoot, 'scripts', 'aggregate-cron.ts');
  const databaseSetup = path.join(sourceRoot, 'scripts', 'prepare-database.ts');
  const migrations = path.join(sourceRoot, 'drizzle');

  if (!(await exists(path.join(standalone, 'server.js')))) {
    throw new Error('Falta .next/standalone/server.js. Ejecuta npm run build primero.');
  }
  if (!(await exists(staticAssets))) {
    throw new Error('Falta .next/static. Ejecuta npm run build primero.');
  }
  if (!(await exists(preflight))) {
    throw new Error('Falta scripts/preflight-namecheap.mjs para verificar la instalación.');
  }
  if (!(await exists(deployGuide))) {
    throw new Error('Falta docs/DESPLIEGUE-NAMECHEAP.md para incluir la guía de instalación.');
  }

  await rejectEnvironmentFiles(standalone);
  if (await exists(publicAssets)) await rejectEnvironmentFiles(publicAssets, 'public');

  // Next.js intentionally omits static assets from its standalone build.
  await cp(staticAssets, path.join(standalone, '.next', 'static'), {
    recursive: true,
    force: true,
  });
  if (await exists(publicAssets)) {
    await cp(publicAssets, path.join(standalone, 'public'), {
      recursive: true,
      force: true,
    });
  }

  // Copy read-only startup preflight into application root for the hosting owner.
  await cp(preflight, path.join(standalone, 'preflight-namecheap.mjs'));
  await cp(deployGuide, path.join(standalone, 'INSTALACION-NAMECHEAP.md'));
  if (await exists(engineCron)) await bundleScript(engineCron, standalone, 'aggregate-cron.mjs');
  // Migrations and catalogue, so the database can be prepared from the hosting itself.
  if (await exists(databaseSetup)) {
    await bundleScript(databaseSetup, standalone, 'preparar-base.mjs');
    await cp(migrations, path.join(standalone, 'drizzle'), { recursive: true, force: true });
  }
  await rejectEnvironmentFiles(standalone);
  return standalone;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  prepareCpanel()
    .then((directory) => {
      console.log('Paquete de cPanel preparado en ' + path.relative(process.cwd(), directory));
      console.log('Inicio: server.js; alojamiento: directorio de aplicación fuera de public_html.');
      console.log('Base de datos (migraciones y catálogo): node --env-file=<archivo privado> preparar-base.mjs');
      console.log('Motor (cron cada 5-15 min): node --env-file=<archivo privado> aggregate-cron.mjs');
    })
    .catch((error) => {
      console.error('No se pudo preparar paquete de cPanel: ' + error.message);
      process.exitCode = 1;
    });
}
