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
