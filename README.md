# PulsoVE

Plataforma independiente de monitoreo ciudadano y técnico del estado de
servicios en Venezuela: telecomunicaciones, banca y pagos, servicios públicos,
plataformas digitales, streaming, videojuegos, delivery y movilidad, y
apuestas y loterías. No es una copia de Downdetector ni de ninguna plataforma
existente: identidad visual, arquitectura, código y metodología propios.

**Estado del código (13/11/2026):** catálogo ampliado a 579 fichas, 18 categorías y 47 tipos de problema. La aplicación Next.js dispone de reportes, incidentes, mapas, estadísticas y metodología para trabajar con una base PostgreSQL; el sitio GitHub Pages es solo una demostración sin backend.
Ver `docs/00-PLAN-MAESTRO.md` y `docs/CATALOGO-SERVICIOS.md` para arquitectura, criterios de incorporación y restricciones de cobertura.

**Aún no está aprobado para indexación ni publicación productiva:** ya existen `src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/seo.ts` y metadatos Open Graph en `src/app/layout.tsx`. La indexación sigue deshabilitada por defecto y solo se habilita explícitamente con `SITE_URL` válido y `PUBLIC_INDEXABLE=true`. Mientras tanto, `robots.txt` permite el rastreo (salvo `/api/`) para que los buscadores lean el `noindex` de cada página; no usa `Disallow: /`. Faltan favicon, revisar datos estructurados, verificar salida HTTP/SEO en un entorno real, configurar dominio y decidir cuándo permitir indexación. La auditoría original de octubre en `docs/SEO-PENDIENTE.md` es una referencia histórica, no una lista vigente de funcionalidades ausentes.

## Qué existe hoy

- Esquema completo de base de datos (17 tablas) en Drizzle ORM, con
  migraciones generadas y verificadas contra PostgreSQL 16 real (incluida
  una segunda migración aditiva: `reports.network_carrier`).
- Datos semilla: 24 estados de Venezuela (códigos ISO 3166-2:VE), **579 servicios únicos en 18 categorías**, y 47 tipos de problema. Los 211 servicios previos se conservan; las 368 incorporaciones de listas de Chile, Venezuela e internacionales son candidatas solicitadas y **no tienen verificación individual de presencia o funcionamiento**. Todo servicio semilla está marcado `is_demo: true`; no se inventan URLs oficiales, logos o estadísticas. La geografía de reportes ciudadanos sigue limitada a Venezuela hasta ampliar el modelo de regiones.
- **API pública con rutas de datos**: 10 endpoints (ver tabla abajo), con
  validación (zod), rate limiting por identidad anónima (Redis opcional /
  memoria), hash de privacidad (identidad anónima + IP truncada), sobre de
  respuesta consistente y manejo de errores que nunca filtra detalles
  internos.
- **Motor de agregación, línea base y detección de anomalías**
  (`npm run aggregate:run`): ventanas configurables, mediana+MAD robusta
  por servicio×estado×día/hora (America/Caracas), puntuación ponderada
  (sección 9.4 del brief) con factor de confiabilidad según cuánta
  historia real existe, y ciclo de vida completo de incidentes
  (abre/escala/recupera/resuelve con persistencia mínima). Verificado de
  extremo a extremo con tráfico sintético — no solo que compila: se
  confirmó un incidente real abriéndose, escalando y resolviéndose, visto
  tanto en la base de datos como a través de la API pública.
- Configuración de proyecto (Next.js 16, Tailwind, TypeScript, Vitest) y
  variables de entorno documentadas con valores por defecto seguros.
- 271 pruebas automatizadas (datos semilla y calidad del catálogo, registro
  de rutas de navegación, privacidad, bandas de estado, integración real de
  `POST /api/reports`, estadística robusta del motor, combinación ponderada
  de señales).
- **Página de inicio real** (`/`): buscador, panel de "pulso nacional" con
  datos en vivo, incidentes activos, servicios, metodología resumida.
  Header, footer, modo oscuro con selector y tipografía (Space Grotesk +
  Inter + JetBrains Mono) ya están en su lugar para el resto del sitio.
- **Directorio de servicios real** (`/servicios`): búsqueda, filtro por
  categoría y estado, tres órdenes, vista tarjetas/lista — todo vía
  formulario GET, sin depender de JavaScript para funcionar.
- **Páginas de categoría** (`/categorias/:slug`): una por categoría con
  servicios activos, con título, descripción y canonical propios, incluidas en
  el sitemap y enlazadas desde `/servicios` y desde cada servicio.
- **Página de servicio con reporte funcional** (`/servicios/:slug`):
  estado real, confianza, desglose de problemas, actividad geográfica,
  incidentes recientes — y un formulario de reporte que de verdad
  funciona. El estado se elige siempre a mano; si `GEO_HINT_HEADERS`
  (`cloudflare` o `vercel`) está configurado, se preselecciona el que informa
  el proveedor delante del sitio (sin coordenadas, sin guardarlo aparte). Sin
  esa variable, o en Namecheap sin Cloudflare delante, no hay sugerencia.

## Endpoints disponibles

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/services` | Lista servicios activos (filtros: `category`, `q`; paginación `limit`/`offset`) |
| GET | `/api/services/:slug` | Detalle de un servicio |
| GET | `/api/services/:slug/technical-checks?period=24h\|7d\|30d` | Histórico real de hasta 200 mediciones HTTPS; nunca expone URL de origen ni datos personales. Solo servicios no demostrativos. |
| GET | `/api/services/:slug/status` | Estado operativo derivado en vivo de incidentes/ventanas agregadas (sin actividad aún: `insufficient_data`, nunca "normal" por defecto) |
| GET | `/api/services/:slug/reports` | Reportes recientes, solo campos no identificantes |
| GET | `/api/services/:slug/incidents` | Incidentes de ese servicio |
| GET | `/api/incidents` | Incidentes globales (filtros: `service`, `category`, `status`) |
| GET | `/api/map` | Reportes agregados por estado (24 estados, nunca ubicaciones individuales) |
| GET | `/api/statistics` | Métricas realmente calculables hoy; lo que depende del motor se declara en `meta.pendingMetrics`, no se inventa |
| GET | `/api/health/monitoring` | Estado del colector: 503 si está deshabilitado, sin fuentes o con mediciones obsoletas; no certifica disponibilidad de proveedores. |
| GET | `/api/health` | Comprueba con `SELECT 1` la conexión real a PostgreSQL; responde 200 si funciona y 503 si no. Sin caché y sin información sensible. **No certifica que toda la plataforma esté lista para producción.** |
| POST | `/api/reports` | Crea un reporte — ver payload abajo |

`POST /api/reports` espera:
```json
{
  "serviceSlug": "cantv",
  "issueTypeSlug": "sin-conexion",
  "stateCode": "VE-A",
  "cityText": "Chacao",
  "networkCarrier": "CANTV ABA",
  "comment": "Sin servicio desde hace 20 minutos",
  "deviceSeed": "identificador-anónimo-generado-por-el-cliente"
}
```
La respuesta de `/api/health` acredita solo la conectividad con PostgreSQL. No verifica tareas programadas, frescura de datos, monitoreo independiente, notificaciones, autorización administrativa ni recuperación ante desastres; esas comprobaciones se deben registrar por separado antes de una puesta en producción.

`cityText`, `networkCarrier` y `comment` son opcionales. Límite: 5 reportes
por `deviceSeed` por hora (configurable vía `RATE_LIMIT_REPORTS_*`).

## Mediciones HTTPS auténticas en detalle de servicio

La página `/servicios/:slug` incluye ahora un panel de resultados HTTPS observados con filtros de 24 h, 7 d y 30 d, visualización de línea/barras y últimas comprobaciones. Solo muestra datos técnicos persistidos, nunca curvas sintéticas. Las fichas `is_demo=true` mantienen un estado explícito sin fuente verificada. Ninguna medición aislada prueba la disponibilidad de la empresa completa.

## Sondeos HTTPS reales (deshabilitados por defecto)

Se añadió un runner de una sola ejecución: `npm run monitor:run`. Solo se activa explícitamente con `ENABLE_TECHNICAL_CHECKS=true`, endpoints HTTPS activos y fichas de servicios revisadas (`is_demo=false`). No prueba que los 579 servicios del catálogo sean operativos ni declara caídas confirmadas de plataformas. Bloquea destinos privados y DNS de riesgo, valida TLS, usa método HEAD, no sigue redirecciones y guarda observaciones reales en PostgreSQL. **No existe un programador habilitado en Namecheap**: lee [`docs/MONITOREO-REAL.md`](docs/MONITOREO-REAL.md) para configurar un entorno compatible con las restricciones del hosting y revisar autorizaciones antes de activar destinos.

## El motor de anomalías

```bash
npm run aggregate:run                                          # modo cron
npm run aggregate:run -- --window=15 --at=2026-10-01T13:00:00Z # una ventana concreta
```
Agrega (todos los servicios activos), recalcula líneas base, puntúa anomalías
y actualiza incidentes. **Sin `--at` (modo cron)** procesa solo ventanas
**cerradas**: las pendientes desde la última procesada, en orden y como mucho 8
(2 h), así que una ejecución perdida no deja huecos (el ciclo de incidentes
exige ventanas consecutivas) y una ventana en curso nunca se agrega a medias.
Repetirlo sin ventanas pendientes no hace nada, así que el cron puede ir cada
5 minutos. Con `--at` procesa exactamente la ventana que contiene esa fecha.
El proyecto no programa el cron: ver `docs/DESPLIEGUE-NAMECHEAP.md`.

Si el motor lleva `ENGINE_FRESHNESS_SECONDS` (3600 por defecto) sin ejecutarse,
inicio, directorio, servicio, incidentes y estadísticas avisan «Datos
desactualizados» («Sin análisis todavía» si nunca se ejecutó), y
`GET /api/health/engine` responde 503 (200 solo con un ciclo reciente).

Para ver el ciclo completo (línea base → anomalía → incidente → resolución)
sin esperar tráfico real:
```bash
npm run dev:synthetic-traffic              # genera historial + pico contra un servicio de prueba dedicado
npm run aggregate:run -- --at=<ventana>    # correr para cada ventana que indique la salida del comando anterior
npm run dev:synthetic-traffic -- --cleanup # elimina el servicio de prueba y todos sus datos derivados
```
El servicio de prueba (`Servicio de Prueba (Motor)`) nunca es uno del
catálogo real — existe solo para ejercitar el motor (brief, sección 28).

## Qué NO existe todavía

Del frontend: el gráfico principal de la página de servicio (`recharts`
ya instalado, sin usar), mapa nacional (cartograma — los datos
`grid_row`/`grid_col` ya existen desde la Etapa 1), página de incidentes
global, estadísticas, metodología completa. El formulario de reporte
funciona pero sin Turnstile ni geolocalización (Etapa 5).

SEO e indexación: los endpoints de robots/sitemap, utilidades canonical y Open Graph existen, pero deben probarse con URL aprobada; favicon, datos estructurados, dominio y la decisión de indexar siguen pendientes de cierre (`docs/SEO-PENDIENTE.md`).

Panel administrativo, autenticación, tiempo real, mediciones técnicas
activas (sección 10 del brief), moderación — Etapas 5 en adelante. Las
carpetas para esto ya están planificadas en `src/app` pero sin
implementar.

## Requisitos

- Node.js 22+ (probado con 22.22.2)
- PostgreSQL 16+ (usa `gen_random_uuid()` nativo; no requiere pgcrypto)
- Redis (opcional — sin él, rate limiting y tiempo real degradan a una
  implementación en memoria válida para una sola instancia)

## Cuentas ciudadanas verificadas (staging, opt-in)

Se incorporó el flujo de registro `/cuenta/registrarse`, enlace de verificación de correo, reenvío, inicio y cierre de sesión, recuperación y restablecimiento de contraseña. Los nuevos usuarios quedan `pending` hasta confirmar su correo y las contraseñas se guardan con bcrypt. Verificación y restablecimiento usan JWT firmados de corta duración y enlaces de un solo propósito; un cambio de contraseña revoca sesiones anteriores al volver a validar el hash en PostgreSQL.

El envío está preparado **solo** para el proveedor transaccional Resend por HTTPS, con dominio remitente que el operador deberá verificar. `PUBLIC_ACCOUNTS_ENABLED=false` de forma predeterminada: ninguna cuenta real ni correo se ha activado. Requiere `SITE_URL` HTTPS, `ACCOUNT_TOKEN_SECRET`, `RESEND_API_KEY` y `ACCOUNT_MAIL_FROM` privados. **No está aprobado para producción**: faltan pruebas de entrega real, protección antiabuso reforzada, revocación persistente, consentimiento y política de privacidad, eliminación de cuenta, E2E en Namecheap y suscripciones. Detalle: [`docs/CUENTAS-EMAIL.md`](docs/CUENTAS-EMAIL.md).

## Centro de Control administrativo (staging, deshabilitado por defecto)

Se incorporó una puerta real de acceso MFA mediante contraseña bcrypt y TOTP para **un administrador** creado explícitamente por CLI, sesión HttpOnly/SameSite Strict y consulta de rol activo a PostgreSQL. El dashboard `/centro-control` muestra indicadores reales, permite moderar comentarios pendientes y consultar un visor de auditoría de solo lectura, con acceso MFA. Las demás funciones administrativas siguen pendientes. `ADMIN_ACCESS_ENABLED=false` mantiene todo bloqueado hasta configurar dominio HTTPS, JWT y TOTP. La cola `/centro-control/comentarios` permite revisar comentarios ocultos y aprobarlos o rechazarlos con motivo, con rol admin validado en servidor, protección de origen y transacciones de auditoría en PostgreSQL. **No está terminado el sistema de cuentas**: registro y recuperación existen en modo opt-in, pero faltan prueba de entrega real, revocación persistente, MFA individual, módulos administrativos y pruebas de extremo a extremo en Namecheap. Detalle y límites: [`docs/ADMIN-SEGURIDAD.md`](docs/ADMIN-SEGURIDAD.md).

La generación de ZIP de staging en GitHub Actions se actualiza en cada integración a `main` y conserva una opción manual; cada archivo contiene SHA y guía de instalación, expira a los siete días y **no se despliega** automáticamente.

## Verificación de instalación de solo lectura

La build de cPanel incluye `preflight-namecheap.mjs` en la raíz de la aplicación. El operador puede ejecutar `node preflight-namecheap.mjs` con sus variables privadas para verificar Node.js 22+, URL HTTPS, secretos mínimos, conexión PostgreSQL 16+ y presencia de tablas esenciales. Es solo una inspección de configuración; **no instala** base de datos, migraciones, cron, SMTP ni seguridad de producción. Detalle en `docs/DESPLIEGUE-NAMECHEAP.md`.

## Namecheap Stellar Plus: empaquetado de staging

El hosting definitivo elegido es **Namecheap Stellar Plus con cPanel**, **no Vercel**. El usuario instalará por su cuenta. El workflow manual de GitHub Actions **Namecheap cPanel — paquete staging descargable** genera un ZIP para cargarlo fuera de `public_html`, sin credenciales productivas ni Vercel. Para generar una build en formato Next.js standalone con assets estáticos se añadió `npm run build:cpanel`; las instrucciones y comprobaciones exigidas están en [`docs/DESPLIEGUE-NAMECHEAP.md`](docs/DESPLIEGUE-NAMECHEAP.md). **No implica que la plataforma ya esté desplegada**. Antes de publicar hay que verificar en la cuenta cPanel real Node.js/Passenger, PostgreSQL 16+, secretos, TLS y los límites del motor de sondeos, y completar autenticación y controles de producción.

## Instalación

Atajo (Linux con PostgreSQL 16 instalado): `bash scripts/dev-bootstrap.sh` deja
todo listo desde cero —dependencias, Postgres local, `.env` con secretos
nuevos, rol y base, migraciones y semillas— y es idempotente. Paso a paso:

```bash
npm install
cp .env.example .env
# Edita .env: como mínimo, DATABASE_URL debe apuntar a un Postgres real.

npm run db:generate        # (ya generado; solo necesario si editas schema.ts)
npm run db:migrate:deploy  # aplica drizzle/0000_*.sql y 0001_add_network_carrier.sql
npm run db:seed            # carga categorías, estados, tipos y servicios (idempotente)
npm run typecheck
npm test
```

> **Nota sobre `db:migrate:deploy`:** en el sandbox de desarrollo donde se
> construyó este proyecto, `drizzle-kit migrate` se quedó colgado en su
> spinner interactivo (entorno no-TTY). Ambas migraciones se validaron
> aplicándolas directamente con `psql -f drizzle/000X_*.sql` contra un
> Postgres 16 real. En una terminal normal o en CI, `drizzle-kit migrate`
> debería funcionar sin problema; si no, usa `psql -f` como alternativa
> confiable.

`npm run dev` ya responde de verdad: abre `http://localhost:3000` (inicio,
`/servicios`, `/servicios/:slug`) o prueba `curl http://localhost:3000/api/services`.

## Trabajar con Claude Code

El proyecto está preparado para Claude Code: `CLAUDE.md` (acuerdo de trabajo,
reglas innegociables, comandos, mapa del código, trampas y hoja de ruta; importa
`AGENTS.md`, el aviso de Next 16 que regenera `next dev`) y
`.claude/rules/seo-tecnico.md` (reglas permanentes de SEO técnico e
indexación, que se cargan al tocar `src/app`, `src/components`, `next.config.mjs`
o `public`). Para empezar: `bash scripts/dev-bootstrap.sh` y luego `claude` en
esta carpeta. Cómo llegó aquí el proyecto, qué falta resolver y qué se verificó:
`docs/MIGRACION-CLAUDE-CODE.md`.

## Scripts disponibles

| Script | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Next.js (inicio, directorio, página de servicio y API reales). `build` necesita acceso a Google Fonts |
| `bash scripts/dev-bootstrap.sh` | Entorno de desarrollo desde cero (ver "Instalación"); idempotente, nunca toca un `.env` existente |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` / `test:watch` | Vitest (271 pruebas; las de integración de reportes requieren Postgres real) |
| `npm run db:generate` | Genera migración SQL a partir de `schema.ts` |
| `npm run db:migrate` | `drizzle-kit push` (sincroniza esquema directo, sin historial — útil en dev) |
| `npm run db:migrate:deploy` | Aplica las migraciones versionadas de `drizzle/` |
| `npm run db:seed` | Carga los datos semilla (idempotente): sincroniza categorías y tipos de problema; inserta los estados y servicios que falten |
| `npm run db:studio` | Explorador visual de la base de datos |
| `npm run create-admin` | Bootstrap de **un único administrador de staging**, requiere secretos privados, TOTP y PostgreSQL; no se ejecuta automáticamente. Ver `docs/ADMIN-SEGURIDAD.md`. |
| `npm run aggregate:run -- [--window=N] [--at=ISO]` | Motor: sin `--at`, ventanas cerradas pendientes (modo cron); con `--at`, esa ventana |
| `npm run dev:synthetic-traffic -- [--cleanup]` | Genera/limpia tráfico sintético para probar el motor (ver sección dedicada) |

## Variables de entorno

Ver `.env.example` — cada variable tiene un comentario explicando su
propósito y, cuando aplica, por qué su valor por defecto es conservador
(`ENABLE_TURNSTILE=false`, `ENABLE_TECHNICAL_CHECKS=false`: no se ejecutan
sondeos ni verificaciones anti-abuso reales contra terceros hasta que se
configuren credenciales explícitamente). Esta etapa añadió
`RATE_LIMIT_REPORTS_MAX` y `RATE_LIMIT_REPORTS_WINDOW_SECONDS`.

## Seguridad — hallazgos de esta etapa

`npm audit` encontró y se corrigieron dos vulnerabilidades de severidad alta
en dependencias de **producción** (Etapa 1):

- `drizzle-orm` < 0.45.2 — inyección SQL vía identificadores mal escapados
  (GHSA-gpj5-g38j-94v9). Corregido → `^0.45.2`.
- `next` 14.2.15 — múltiples CVE (DoS, SSRF, envenenamiento de caché).
  Corregido → `^16.3.0` (junto con `react`/`react-dom` → `^19.2.8`, requerido
  por Next 16).

Esta etapa añadió `ioredis` (dependencia real: `rate-limit.ts` la importaba
dinámicamente pero no estaba instalada) sin introducir vulnerabilidades
nuevas — sigue en 9, todas confinadas a dev-tooling (`vitest`/`vite`/
`esbuild`), documentado en la Etapa 1. También se corrigió que un error
interno (p. ej. Postgres caído) filtraba el stack trace completo, incluida
la consulta SQL, en la respuesta HTTP — ahora todas las rutas devuelven un
`internal_error` genérico y registran el detalle solo en el log del
servidor.

Quedan 9 vulnerabilidades de severidad moderada/alta/crítica, **todas
confinadas a herramientas de desarrollo** (`vitest`/`vite`/`esbuild` vía la
cadena de `drizzle-kit` y `@vitest/ui`) — no se ejecutan en producción, solo
al correr pruebas o el explorador visual de base de datos en local. Requieren
subir `vitest` de la serie 2.x a la 4.x, un salto mayor que no se hizo aquí
para no introducir cambios de configuración de pruebas sin poder verificarlos
contra una suite más amplia. Recomendado para la Etapa 10 (pruebas/CI), no
bloqueante hoy.

## Datos de demostración

Todo servicio sembrado tiene `is_demo = true` y `official_url = null`. El
brief prohíbe explícitamente inventar URLs oficiales, cobertura,
disponibilidad o estadísticas de las empresas listadas — así que aunque
varias tienen dominios públicos bien conocidos, este proyecto no los afirma
como verificados hasta que alguien los confirme contra la fuente oficial
antes de cualquier despliegue con datos reales (sección 4.2 del brief).

## Limitaciones documentadas

- El cartograma de Venezuela usa una cuadrícula esquemática
  (`states.grid_row` / `grid_col`), no geometría real. Es una primera
  aproximación por adyacencia relativa — conviene ajustarla visualmente al
  construir el mapa (Etapa 4), no tratarla como definitiva.
- Los municipios (`municipalities`) no están sembrados: Venezuela tiene
  ~335, y poblar esa lista de memoria arriesgaba justo lo que el brief pide
  evitar (datos no verificados). Requiere una fuente oficial verificada
  (ver sección 4.2) antes de cargarse.
- Los pesos del motor de anomalías (sección 9.4 del brief) viven en
  variables de entorno (`WEIGHT_*` en `.env.example`), no en una tabla
  editable desde el panel admin. Es una decisión ya tomada en una sesión
  anterior de este proyecto; el brief también quería que el admin pudiera
  "modificar parámetros del motor de detección" desde la UI (sección 8), lo
  que una variable de entorno no permite sin redeploy. Es una tensión real,
  no resuelta aquí — ver docs/00-PLAN-MAESTRO.md.
- El rate limiting en memoria (sin `REDIS_URL`) vive en el proceso: se
  reinicia si el servidor se reinicia, y no se comparte entre varias
  instancias. Válido para desarrollo o una sola instancia en producción;
  configura `REDIS_URL` antes de escalar horizontalmente.
- Las pruebas de integración de `POST /api/reports` corren contra la misma
  base de datos de desarrollo, no una base de datos de prueba aislada —
  insertan filas reales. Una BD de prueba dedicada (con su propio ciclo de
  migración) es trabajo de la Etapa 10 (CI).
- Los umbrales del motor (bandas de z-score, ventanas mínimas de
  persistencia, `INCIDENT_OPEN_CONFIDENCE`/`CLOSE_CONFIDENCE`) son puntos
  de partida razonables, verificados con tráfico sintético — no calibrados
  contra tráfico real. Ajustarlos con datos reales es trabajo continuo, no
  un "hecho una vez" de esta etapa.
- El componente técnico (10%) y de confirmación oficial (5%) del score de
  anomalía siempre se excluyen hoy (sin fuente de datos real para
  mediciones técnicas ni comunicados verificados) — el motor renormaliza
  el resto de las señales en vez de contar esto como "normal confirmado".
  Deja de ser cierto en cuanto existan mediciones técnicas reales (sección
  10 del brief, sin implementar) o el panel admin (Etapa 6) cargue
  comunicados oficiales.
- El Postgres de este sandbox de desarrollo resultó inestable durante la
  sesión (se detuvo por sí solo más de una vez, incluso a mitad de una
  corrida de pruebas) — no es un problema de PulsoVE ni algo que deba
  reproducirse en un entorno real, pero explica por qué el README insiste
  en comprobar `service postgresql status` antes de cada bloque de
  comandos.
- `next/font/google` (Space Grotesk, Inter, JetBrains Mono) necesita
  alcanzar `fonts.googleapis.com`/`fonts.gstatic.com` en build time. En un
  entorno con egreso de red restringido (como el sandbox donde se
  construyó esto), `npm run build` falla con "Failed to fetch ... from
  Google Fonts"; `npm run dev` en cambio degrada con una fuente de
  respaldo sin romperse. En Vercel, GitHub Actions o cualquier máquina con
  acceso normal a internet, `npm run build` compila sin cambios — se
  verificó aislando el problema (build limpio sin next/font) para
  confirmar que no hay ningún otro error oculto detrás.

## Documentación

- `docs/00-PLAN-MAESTRO.md` — evaluación, arquitectura, plan de etapas,
  estructura del repositorio, registro de cambios por etapa.
- `docs/CATALOGO-SERVICIOS.md` — qué servicios monitorea PulsoVE, criterio de
  inclusión, fuente y fecha de cada uno, exclusiones, cautelas (apuestas y
  loterías, bloqueos de plataformas) y cómo añadir o retirar servicios.
- `docs/SEO-PENDIENTE.md` — auditoría de SEO técnico e indexación, problemas
  detectados por prioridad, decisión de indexación pendiente y pasos de Google
  Search Console para la persona propietaria.
- `docs/MIGRACION-CLAUDE-CODE.md` — migración del chat a este repositorio, cómo
  abrirlo en Claude Code, pregunta abierta sobre una versión más avanzada y qué
  se verificó.
- `CLAUDE.md` y `.claude/rules/` — instrucciones para Claude Code.

## Control de dependencias y pruebas (P1 · octubre de 2026)

Se configuran PRs de actualización semanales con Dependabot y una auditoría programada de dependencias de producción con reporte descargable desde GitHub Actions. La auditoría de npm en CI del 18-10 detectó avisos de varias severidades: **no acredita explotación efectiva** ni sustituye estudiar el aviso y actualizar con pruebas.

- `npm run test:unit`: pruebas aisladas; utiliza variables ficticias de CI solo para operaciones criptográficas. No llama a una base real.
- `npm run test:integration`: requiere una instancia **independiente de PostgreSQL de pruebas**, migrada y sembrada con datos ficticios; no ejecutar contra producción.
- `npm run typecheck`: comprobación de tipos.
- Las páginas de 4d leen la base en tiempo de ejecución: su fusión no prueba disponibilidad de la instancia desplegada.

Nunca guardar `DATABASE_URL` ni `ANONYMIZATION_SALT` de producción en Git o en archivos públicos.

## Protección P1 de recepción de reportes (18-10-2026)

- Cabeceras de IP **no son confiables por defecto**. En un despliegue con proxy verificado, configurar `TRUSTED_CLIENT_IP_HEADER` únicamente si ese proxy sobrescribe y limpia la cabecera; de otro modo todos los reportes quedan bajo prefijo desconocido y no se les aplica una cuota por red.
- Cuando se conoce un prefijo de red confiable, se añade una cuota amplia por prefijo **truncado y cifrado con HMAC** además de la cuota por identificador anónimo. No se guarda IP sin procesar. Los prefijos IPv6 comprimidos se normalizan antes del hash.
- Para operar en varias instancias, configurar Redis. Si Redis está configurado pero se pierde, la recepción de reportes falla de forma restrictiva: **no se degrada a contadores aislados por proceso**. Solo una instalación de una instancia puede utilizar el límite en memoria.
- El límite por red puede afectar a usuarios legítimos que comparten NAT; se debe ajustar con métricas anonimizadas y pruebas autorizadas. Sin proxy verificado, la cuota por red permanece sin activar y ese riesgo debe constar en el despliegue.
- `npm run test:unit` comprueba la procedencia de IP, normalización y cuota. Antes del lanzamiento quedan pendientes despliegue real, abuso distribuido y pruebas de privacidad por un responsable.
- **Cloudflare Turnstile (28-11-2026), desactivado por defecto.** Con `ENABLE_TURNSTILE="true"` y las dos claves, el formulario de reporte muestra el widget y `POST /api/reports` valida el token con Cloudflare antes de tocar la base. Falla cerrada: sin claves o sin respuesta de Cloudflare responde 503; token ausente o rechazado, 400 `verification_failed`. No se envía la IP a Cloudflare y el token no se guarda. Desactivado, la página no carga nada de Cloudflare. Probado con `fetch` simulado y en el navegador sin acceso a Cloudflare (el envío queda bloqueado); **no** probado contra Cloudflare real. Los comentarios y el registro de cuentas aún no lo usan.

## Estado verificado del código y publicación · 13 de noviembre de 2026

El catálogo y la aplicación Next.js comparten código y recursos de marca, pero **no son el mismo despliegue**:

- **Next.js + PostgreSQL**: los reportes, gráficos e incidentes consumen datos reales de la base configurada. Para afirmar operación pública es necesario verificar el entorno, su esquema migrado, variables seguras y versión exacta de la aplicación desplegada.
- **Vista previa estática de GitHub Pages**: genera 579 fichas demostrativas con gráficos ficticios claramente identificados y sin transmisión de reportes. Su aprobación en CI no confirma la publicación del bundle ni demuestra monitorización activa.
- **Logos**: recursos locales con procedencia documentada y fallback tipográfico. Véase `docs/LOGOS_EMPRESAS.md`. No se deben sustituir recursos faltantes con logotipos inventados o de otras empresas.

El `package-lock.json` revisado resuelve `next@16.4.6` (actualizado el 28/11/2026: 16.4.1 tenía avisos
moderados, GHSA-mfr8-8qww-v76h y otros, y `next build` se detenía con `SecurityFatalError`), `zod@4.6.7`,
`sharp@0.35.5` y `source-map-js@1.2.2`. [La verificación de integración #43374657924](https://github.com/medinacaj/web-downdetector-ve/actions/runs/43374657924)
ejecutó `npm audit --omit=dev --audit-level=high` con resultado
`found 0 vulnerabilities` para ese build. El control programado de auditoría
también falla de forma explícita ante avisos altos/críticos o resultados incompletos.
**Esto no es una auditoría del sistema desplegado** ni certifica ausencia de incidentes.

Antes de declarar una entrega pública completa deben comprobarse el despliegue
real, la configuración y migración de la base de datos, el servicio publicado, la
seguridad de reportes y la experiencia visual en el sitio final. Los 579 servicios
del seed no implican monitorización técnica individual de cada proveedor.

## Seguridad de cambios de esquema

`npm run db:migrate` utiliza `drizzle-kit push` **solo para una instancia local de desarrollo**: el ejecutor verifica un `DATABASE_URL` PostgreSQL hacia `localhost`/loopback y rechaza CI o entornos productivos. No lo utilice con túneles que redirijan un puerto local a una base real. Para staging o hosting se debe revisar y ensayar cada migración aditiva/versionada, respaldar y usar `npm run db:migrate:deploy` con credenciales temporales de migración separadas de las de ejecución. Las comprobaciones locales no sustituyen autorización ni pruebas de restauración productiva ([Issue #100](https://github.com/medinacaj/web-pulso-ve/issues/100)).

## Continuidad y estado verificable · 21/11/2026

**Propósito:** Plataforma de reportes, incidentes y catálogo de servicios en Venezuela.

**Límite:** La demo y el catálogo no acreditan producción ni servicios operativos.

- **Código:** consultar la rama principal efectiva, PR y commits recientes; mantener el alcance propio del producto.
- **Validación:** revisar CI vinculada al SHA; esta edición documental no prueba funcionalidades.
- **Entorno:** una demo, el código fusionado o un CI verde no demuestran producción. Verificar el sitio real cuando corresponda.
- **Siguiente paso:** resolver el último bloqueo de los issues y registrar rama, PR, SHA, pruebas, entorno realmente verificado y pendientes.
- **Privacidad:** no exponer secretos ni datos personales; conservar datos ficticios de prueba.

**Documentos protegidos:** [memoria operativa](docs/MEMORIA_OPERATIVA.md) · [decisiones](docs/DECISIONES.md). [Issue #109](https://github.com/medinacaj/web-pulso-ve/issues/109).
