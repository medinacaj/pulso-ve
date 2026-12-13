<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Criterios jurídico-tecnológicos transversales
Al diseñar, corregir, auditar o publicar, leer `docs/ASESOR_LEGAL_TECNOLOGICO.md`. Aplicar sus siete capas cuando sean relevantes (legal, técnica, seguridad, datos, evidencia, responsabilidad y negocio), documentar jurisdicción, licencias y datos, y separar hechos de hipótesis. No afirmar cumplimiento legal ni autorizaciones sin evidencia. Estas pautas complementan, sin sustituir, las pruebas técnicas y el criterio profesional habilitado.

## Colaboración Claude + ChatGPT/Codex mediante GitHub
Para cambios, auditorías, Pull Requests y transferencias entre agentes, aplicar `docs/agent-workflow.md`. Recuperar el Issue, diff, SHA y resultados de pruebas antes de pedir contexto adicional. No asumir que la rama predeterminada se llama `main`. Mantener estas reglas específicas del proyecto y las exigencias jurídico-tecnológicas aplicables; el protocolo compartido no las reemplaza.

## Codex: alcance limitado
Decisión de la persona propietaria (2026-12-13): **el motor, el diseño y toda la configuración los hace Claude**. Codex solo hace tareas mecánicas de bajo riesgo, abiertas con la plantilla de issue "Tarea mecánica para Codex". Si una tarea necesita algo fuera de esta lista, Codex se detiene y lo deja escrito en el issue para Claude.

**Permitido** (lista cerrada, la comprueba `scripts/check-codex-scope.mjs` en el check "Alcance de Codex"):
- Datos del catálogo: `src/lib/db/seed-data/catalog-*.ts` y `src/lib/db/seed-data/services.ts`, siguiendo `docs/CATALOGO-SERVICIOS.md` (evidencia pública fechada, `official_url` en null, `is_demo: true`).
- Pruebas: archivos `tests/*.test.ts` o `tests/*.test.mjs`, añadiendo cobertura sin cambiar el código probado ni debilitar aserciones.
- Documentación: `docs/*.md` y `README.md` (erratas, conteos, enlaces).

**Prohibido** (todo lo demás, en especial): `src/lib/engine/`, `src/lib/queries/`, `src/lib/db/schema.ts`, `drizzle/`, `src/app/`, `src/components/`, estilos y `tailwind.config.ts`, `.github/`, `scripts/`, `package.json` y `package-lock.json` (las dependencias las sube Dependabot), `next.config.mjs`, `.env*`, despliegue (`docs/DESPLIEGUE-*`), `tests/engine-*`, `AGENTS.md`, `CLAUDE.md`, `.claude/`. Tampoco borrar archivos.

**Forma de trabajo de Codex:** rama `codex/<tema>` desde la rama predeterminada; un PR pequeño por issue; ejecutar `npm run typecheck` y `npm test` y pegar el resultado real (o `NO EJECUTADO` y por qué); respuestas y textos en español; nunca fusionar, desplegar ni tocar datos reales. Respeta las reglas innegociables de `CLAUDE.md` (no inventar, privacidad, secretos fuera del repositorio).
