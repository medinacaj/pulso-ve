# Validación local de PulsoVE cuando GitHub Actions no está disponible

GitHub sigue siendo la referencia de commits y PR. Una rama actualizada, una prueba local o una demo no acreditan un despliegue en Namecheap.

## Verificación sin consumir minutos de Actions

1. Trabajar desde un checkout conectado y limpio, en una rama de trabajo; no descartar archivos locales para limpiar el árbol.
2. Usar Node.js 22 y el lockfile del proyecto. Ejecutar `npm ci`, `npm run typecheck` y `node --test tests/cpanel-deploy.test.mjs tests/namecheap-preflight.test.mjs`.
3. Para `npm run test:unit`, usar configuración de prueba, `ENABLE_TECHNICAL_CHECKS=false` y variables ficticias. No cargar archivos de configuración productivos. Mantener el entorno de prueba separado del checkout que usa credenciales reales.
4. Para pruebas de integración, compilación y restauración, usar exclusivamente PostgreSQL 16 aislado con datos sintéticos. Seguir [el procedimiento cPanel](DESPLIEGUE-NAMECHEAP.md) y [el alcance del ensayo de restauración](RESPALDO-RESTAURACION-CI.md). Si no hay PostgreSQL aislado o navegador, dejar sin verificar las comprobaciones que los requieran.
5. Si el presupuesto está agotado, guardar el candidato en una rama dedicada sin PR. Abrir el PR cuando se autorice ejecutar los flujos automáticos: incluso uno en borrador puede iniciar Actions. Asociar cada resultado de prueba al SHA exacto y no integrar un candidato con verificaciones pendientes.

## Criterio para ahorrar sin retirar cobertura

- El flujo de calidad de rutas ejecuta la suite unitaria una sola vez, con el monitor desactivado explícitamente. Conserva typecheck y verificaciones de empaquetado.
- Calidad de rutas y tarjetas sustituyen solo ejecuciones antiguas del mismo PR cuando llega una revisión nueva. Los flujos de validación mantienen grupos separados; las ejecuciones de `main` y las manuales no se cancelan por un PR.
- No se desactivan los controles de navegador, integración, respaldo ni empaquetado. No se modifica producción.
