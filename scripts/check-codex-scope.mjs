#!/usr/bin/env node
// Comprueba que un PR de Codex solo toca rutas permitidas (ver "Codex: alcance limitado" en AGENTS.md).
// Lista blanca: todo lo que no esté aquí queda para Claude (motor, diseño, configuración, despliegue).
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const ALLOWED = [
  /^src\/lib\/db\/seed-data\/catalog-[a-z-]+\.ts$/,
  /^src\/lib\/db\/seed-data\/services\.ts$/,
  /^tests\/[^/]+\.test\.(ts|mjs)$/,
  /^docs\/[^/]+\.md$/,
  /^README\.md$/,
];

export const FORBIDDEN = [
  /^tests\/engine-/, // pruebas del motor: solo Claude
  /^docs\/(agent-workflow|ASESOR_LEGAL_TECNOLOGICO|ADMIN-SEGURIDAD|DECISIONES|ESTADO_GITHUB_AUTO|MEMORIA_OPERATIVA)\.md$/,
  /^docs\/DESPLIEGUE-/,
];

/** entries: [{ status: 'A'|'M'|'D'|..., path }] → lista de infracciones (vacía = dentro de alcance). */
export function evaluate(entries) {
  const violations = [];
  for (const { status, path } of entries) {
    if (status.startsWith('D')) {
      violations.push(`${path}: Codex no borra archivos`);
    } else if (FORBIDDEN.some((re) => re.test(path)) || !ALLOWED.some((re) => re.test(path))) {
      violations.push(`${path}: fuera del alcance de Codex (motor, diseño o configuración: lo hace Claude)`);
    }
  }
  return violations;
}

export function parseNameStatus(text) {
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split('\t');
      return { status, path };
    });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2];
  if (!base) {
    console.error('Uso: node scripts/check-codex-scope.mjs <sha-base>');
    process.exit(2);
  }
  const out = execFileSync('git', ['diff', '--name-status', '--no-renames', `${base}...HEAD`], {
    encoding: 'utf8',
  });
  const violations = evaluate(parseNameStatus(out));
  if (violations.length) {
    console.error('Este PR toca rutas reservadas a Claude:\n' + violations.map((v) => `  - ${v}`).join('\n'));
    console.error('\nDivide el PR o pide a Claude que haga esa parte. Ver AGENTS.md › Codex: alcance limitado.');
    process.exit(1);
  }
  console.log('Alcance de Codex correcto.');
}
