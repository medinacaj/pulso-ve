# PulsoVE — memoria operativa vigente

**Revisión de continuidad:** 2026-11-20. **Fuente única:** este repositorio. Estado histórico de 19/11 conservado en el historial de Git y documentos de antecedentes, no es una instrucción activa.

## Orden para continuar

1. Leer [DECISIONES.md](DECISIONES.md) y [CRITERIOS_FUNCIONALIDAD_REAL_Y_FIXTURES.md](CRITERIOS_FUNCIONALIDAD_REAL_Y_FIXTURES.md).
2. Consultar [ESTADO_GITHUB_AUTO.md](ESTADO_GITHUB_AUTO.md), [issue #109](https://github.com/medinacaj/web-pulso-ve/issues/109), PR/ramas/commits y CI **en vivo**. El snapshot puede estar desactualizado.
3. Distinguir código implementado de CI aprobada y de despliegue real; no inventar pruebas ni porcentajes.
4. Continuar el último bloqueo real. Al finalizar registrar fecha, PR/SHA, pruebas, entorno verificado, pendientes y siguiente acción en este repositorio.

## Decisiones y bloqueo de referencia

**[CONFIRMADO]** Acción rápida Reportar Falla, logo antes que monograma, tarjetas sin superposición y visualización interactiva de detalles por servicio, según [decisiones](DECISIONES.md).

**[PENDIENTE DE REVISIÓN]** Contrastar funcionalidades ya integradas con issue #109 y código activo. No inferir backend, métricas reales o despliegue por un workflow verde.

**Siguiente acción:** continuar el bloqueo específico más reciente de #109, utilizando PR y evidencia del repositorio. No rehacer funcionalidades existentes.

## Independencia

Ningún paso requiere consultar, sincronizar o actualizar un repositorio central de coordinación. Las decisiones explícitas posteriores del propietario prevalecen y se documentan aquí. Las acciones automáticas solo actualizan metadatos; no sobrescriben decisiones ni inventan estados de producción.

## 2026-11-29 — Recuperación de correcciones #141–#143

- Rama `codex/consolidar-correcciones-141-143-20261129`: sobre la base efectiva de main se reaplicaron los siete parches existentes, con coincidencia única de contexto por hunk, sin sobrescribir cambios ajenos. Último commit de código `82ec730dd5f3f4c79ce33734be7de00f8b9d6220`.
- Se incorpora validación de muestras técnicas JSON, ajuste de tarjetas Microsoft RSS a 320/390 px y pruebas HTTP del monitor de salud, además del disparador CI para estas pruebas. Refs #110, #117, #133.
- Pruebas: los PR de origen tenían CI verde (43705098168, 43714450674, 43714755283), pero no cubren la rama consolidada. CI nueva pendiente; no se ejecutaron pruebas locales ni se desplegó nada.
- Siguiente acción: validar CI del PR consolidado y revisar cambios; solo entonces fusionar, actualizar los PR originales como sustituidos y verificar staging por separado. Mantener #109 y las autorizaciones operativas abiertas.

## 29-11-2026 — integración confirmada de #154

GitHub confirmó el merge `34e4606e97febcccd7aee0d645ea2109c9a38738` desde HEAD `3c052d9d5489ebb255988b9146170639230a71d2`. CI de ese candidato: 46234896102 y 46234896219, jobs test y verify success; snapshot skipped. #141, #142 y #143 cerrados como sustituidos, ramas conservadas. Sin CI posterior a merge verificada ni despliegue en cPanel. Siguiente acción: QA de staging para #110/#117/#133 y #109; verificar paquete y condiciones de operación reales antes de cierre. El formulario Codex se reubica sobre esta base para evitar usar un SHA anterior.

## 2026-12-12 — Auditoría de sincronización y pendientes

Base inspeccionada: [`main @ a8ae06c7`](https://github.com/medinacaj/pulso-ve/commit/a8ae06c7c6934bdddc34b712d627971465956ab3). Al iniciar: 19 issues y 25 PR abiertos. Los recuentos son históricos; para el estado en vivo, usar las listas de GitHub.

| Frente | Evidencia y estado | Siguiente acción |
| --- | --- | --- |
| Copia de trabajo | No había equipo con el checkout conectado. No se compararon el remoto local, la rama, los commits ni los cambios sin confirmar. | Comparar `HEAD`, `origin/main` y el estado del árbol tras un `git fetch origin`. No descartar cambios ni forzar el historial. |
| Ramas para revisión | [#158](https://github.com/medinacaj/pulso-ve/pull/158) (icono), [#163](https://github.com/medinacaj/pulso-ve/pull/163) (demo integrada, en borrador) y [#164](https://github.com/medinacaj/pulso-ve/pull/164) (contraste y SEO) incorporaron la base inspeccionada sin alterar sus parches. | Verificar Actions para cada SHA actualizado antes de integrar. No duplicar en bloque los cambios de #159–#162: revisar el candidato #163 y su alcance. |
| Recuperación [#100](https://github.com/medinacaj/pulso-ve/issues/100) | El [ensayo PostgreSQL 16 de #165](https://github.com/medinacaj/pulso-ve/actions/runs/47534385193) rechazó una diferencia en una restricción del catálogo. Pasar las pruebas unitarias no acreditó una restauración exitosa. | Comprobar si las expresiones de la restricción son semánticamente equivalentes y añadir una regresión real en PostgreSQL 16; no omitir la restricción ni cerrar el issue. |
| Integración frente a QA | [#154](https://github.com/medinacaj/pulso-ve/pull/154) está fusionado; conserva las correcciones de #110 y #117. | Validar comportamiento en staging de Namecheap. Mantener las pruebas operativas separadas del estado del código. |
| Staging y producción [#109](https://github.com/medinacaj/pulso-ve/issues/109) | El workflow de empaquetado para cPanel está activo; no se confirmó un ZIP vigente para el SHA inspeccionado ni se verificaron el servidor, PostgreSQL, cron, TLS o la versión ejecutada. `gh-pages` es una demo, no el backend. | Validar un paquete del SHA elegido en staging aislado con datos sintéticos antes de cualquier publicación o indexación. |
| Gobierno de GitHub [#133](https://github.com/medinacaj/pulso-ve/issues/133) | La API devolvió `protected: false` para `main` y ninguna regla en el listado de rulesets del repositorio. | Acordar checks obligatorios y revisión de PR sin bloquear al propietario ni romper la automatización de la memoria. No se modificaron permisos. |

No se ejecutaron pruebas locales, despliegues, migraciones, cambios de DNS o fusiones a `main`.
