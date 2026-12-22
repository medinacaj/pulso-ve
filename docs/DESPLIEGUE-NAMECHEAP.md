# Despliegue controlado: Namecheap Stellar Plus (cPanel)

**Decisión (14/11/2026):** usar Namecheap Stellar Plus y dominio propio, sin Vercel. **Este procedimiento aún no se ha ejecutado en la cuenta real**.

## Arquitectura comprobable y restricciones

- PulsoVE usa Next.js 16, Node.js 22+, PostgreSQL 16+ y salida `standalone` ya habilitada en `next.config.mjs`.
- Namecheap documenta Node.js 22 mediante **Setup Node.js App**; comprobar versión disponible en la cuenta.
- Hosting compartido: cron no más frecuente que cada 5 minutos; límites sobre procesos independientes persistentes y actividades de rastreo. No desplegar un motor de sondeos sin cumplir las restricciones.
- La BD PostgreSQL local ofrecida en el hosting no está confirmada como 16+. Conseguir una instancia 16+ accesible de forma segura, con backups probados. No activar recursos no identificados de terceros.
- Dominio, rutas de aplicación y SSH, TLS, entorno Passenger, PostgreSQL, colas, correo, permisos y rollback: **sin verificar** en producción.

## Empaquetado, sin ejecutar cambios en hosting

1. En ambiente Linux equivalente al servidor con **Node.js 22**, ejecutar `npm ci` con lockfile.
2. Usar una **base PostgreSQL temporal de compilación** con datos no sensibles y las variables necesarias. Ejecutar `npm run build:cpanel`. Este comando ejecuta `next build`, verifica el servidor standalone generado por Next y copia `public/` y `.next/static/` al paquete.
3. Verificar manualmente que no existen credenciales, claves ni bases con datos reales en los archivos incluidos. La herramienta impide copiar archivos `.env*` desde las rutas del proyecto, pero no detecta todos los posibles secretos en bundles.
4. Archivar en ZIP **el contenido de** `.next/standalone/`. Es la raíz a utilizar en el panel; `server.js` ya está generado por Next.js, no es un servidor personalizado.
5. CI realiza las pruebas de empaquetado y arranque con PostgreSQL **efímero**. Un CI verde no valida la instancia Namecheap.

## Obtener ZIP de staging desde GitHub (sin instalar Git en cPanel)

1. Abrir el repositorio GitHub **medinacaj/pulso-ve** → pestaña **Actions** → workflow **Namecheap cPanel — paquete staging descargable**. Un paquete se publica automáticamente cuando una nueva revisión entra en la rama `main` (no solo al modificar el workflow); también puedes obtener uno actualizado mediante ejecución manual. Los procesos de compilación obsoletos se cancelan para ahorrar recursos de CI.
2. Si quieres recompilar la versión actual: en **Run workflow**, seleccionar la rama **main** y ejecutar. Si ya existe una ejecución `push` exitosa de la versión requerida, puedes usar su artefacto sin repetir la compilación. El proceso compila Next.js 16 con Node.js 22, PostgreSQL 16 **efímero**, realiza pruebas y busca secretos conocidos en el paquete.
3. Al finalizar exitosamente, abrir esa ejecución y descargar en **Artifacts** el ZIP llamado **pulsove-namecheap-staging-[SHA]**. La descarga manual de GitHub requiere acceso autorizado a la cuenta. El artefacto expira tras siete días.
4. Extraer el ZIP localmente. Su contenido raíz debe incluir **server.js**, **preflight-namecheap.mjs**, **INSTALACION-NAMECHEAP.md**, **BUILD_COMMIT.txt**, **.next/**, **node_modules/** y **public/** (cuando el proyecto contiene activos públicos). No copiar el directorio de origen ni sustituirlo por una demo estática.
5. Comprobar `BUILD_COMMIT.txt` contra el SHA de GitHub Actions que generó el ZIP. Revisar la guía incluida `INSTALACION-NAMECHEAP.md` antes de configurar la aplicación. Subir el **contenido extraído** al directorio privado que será Application root en cPanel, nunca directamente a **public_html**. Configurar **Setup Node.js App** y variables sensibles en el servidor conforme a la sección siguiente.
6. El ZIP es únicamente un **artefacto de staging**: no incluye una base de datos productiva, credenciales, programación de sondeos, panel administrativo, SMTP ni certificados. Hasta que se cumplan #109 y las pruebas reales en Namecheap, **no ponerlo frente a tráfico público**.

**Nota de compatibilidad:** GitHub compila en Linux Ubuntu; la cuenta Namecheap puede tener otra versión de bibliotecas del sistema, Passenger o estructura de procesos. Verificar compatibilidad al arrancar el paquete en cPanel antes de declarar una instalación exitosa.

## cPanel: pasos previstos, pendientes de inspección y ejecución

1. Crear un **subdominio de staging** sobre HTTPS sin indexación. No reemplazar el dominio público actual.
2. Subir/descomprimir los archivos mediante File Manager/SFTP/SSH en un **directorio privado fuera de `public_html`**, por ejemplo `~/pulsove-staging`.
3. Ir a **Setup Node.js App** → **Create Application**. Configurar **Node.js 22**, **Production**, **Application root** con el directorio recién creado, **Application URL** con el subdominio y **Application startup file: `server.js`**.
4. Introducir las variables sensibles **solo mediante el panel del servidor**, nunca en ZIP, GitHub ni directorio público: `NODE_ENV=production`, `DATABASE_URL` para PostgreSQL 16+ con TLS validado, `ANONYMIZATION_SALT` aleatorio, `SITE_URL`. Añadir otras claves cuando las funciones que dependen de ellas estén implementadas. Mantener `PUBLIC_INDEXABLE=false` y `ENABLE_TECHNICAL_CHECKS=false`. Establecer `TRUSTED_CLIENT_IP_HEADER` solo cuando proxy/encabezados sean verificados. `GEO_HINT_HEADERS` (estado sugerido en el formulario) queda vacío salvo que Cloudflare esté delante del sitio con «Add visitor location headers» activado; entonces `GEO_HINT_HEADERS=cloudflare`.
5. Confirmar compatibilidad del arranque/puerto/sockets **Passenger** del hosting con el `server.js` generado. No asumir que las pruebas de Node local reproducen el proceso de cPanel.
6. En PostgreSQL de **staging** ejecutar migraciones versionadas y semillas con rol restringido. No aplicar migraciones ni semillas en la base productiva sin respaldo, revisión de impacto y plan de reversión.
7. En la raíz privada de la aplicación, con las variables reales del servidor cargadas y acceso seguro a PostgreSQL, ejecutar `node preflight-namecheap.mjs`. Solo consulta configuración, versión de PostgreSQL y presencia de tablas; devuelve errores y advertencias **sin imprimir contraseñas, host interno ni secretos**. Debe pasar Node 22+, HTTPS, `DATABASE_URL` para PostgreSQL 16+ y migraciones. Un resultado favorable **no certifica** dominio/SSL, SMTP, monitoreo, sesiones ni producción.
8. Probar HTTPS, archivos estáticos, `/api/health`, reportes reales, fallas de BD, límites, cookies, cabeceras, logs, privacidad, permisos, reinicios y recuperación. Mantener indexación desactivada hasta aprobación.
9. Guardar el artefacto anterior para **rollback**, y respaldo de BD restituible. Cambiar DNS o dominio público solo cuando los criterios de [Issue #109](https://github.com/medinacaj/web-pulso-ve/issues/109) estén cumplidos.

## Pendientes independientes del empaquetado

- **Monitoreo real:** no hay un trabajador aprobado y permanente; definir fuentes oficiales verificadas y programador compatible, posiblemente fuera del hosting web.
- **Autenticación/Centro de Control:** no están operativos; no activar acceso público administrativo.
- **Correo y alerta:** deben probarse con proveedor y dominio reales.
- **Motor de incidentes:** el paquete incluye `aggregate-cron.mjs`, el ciclo del motor (`npm run aggregate:run`, sin `--at`) empaquetado en un único archivo que no necesita el código fuente, `tsx` ni `node_modules`. Se programa como tarea cron de cPanel cada 5 o 15 minutos (comando exacto en la sección siguiente). Procesa solo ventanas cerradas y recupera hasta 8 pendientes, así que un retraso o una ejecución perdida no deja huecos; repetirlo no duplica nada. Sin esa tarea no se abren ni cierran incidentes, y las páginas avisan «Datos desactualizados». Verificado en local y en CI (13/12/2026) con un entorno vacío y `node --env-file`; **sin configurar ni probar en Namecheap.**
- **Observabilidad:** `/api/health` solo comprueba la conexión a PostgreSQL; no garantiza monitoreo, correo ni permisos. `/api/health/engine` responde 200 solo si el motor se ejecutó en los últimos `ENGINE_FRESHNESS_SECONDS` (3600 por defecto), y 503 si nunca se ejecutó o se detuvo.
- **Privacidad:** identificar jurisdicciones, datos personales, tratamiento y retención; documentar controles antes de habilitar usuarios reales.

## Puesta en producción: orden recomendado (13/12/2026)

Cada paso depende del anterior. Los marcados **(propietario)** necesitan acceso al panel, credenciales o cuentas que solo tiene la persona propietaria.

1. **(propietario) Base de datos.** Conseguir PostgreSQL 16+ con TLS y copias de seguridad (la del hosting no está confirmada como 16+). Crear dos roles: uno de migración y otro de ejecución con permisos de lectura/escritura sobre las tablas, sin `CREATE`.
2. **Paquete.** Descargar el ZIP `pulsove-namecheap-staging-[SHA]` de la última ejecución verde de *Namecheap cPanel — paquete staging descargable* en `main` y comprobar `BUILD_COMMIT.txt`.
3. **(propietario) Migraciones y semillas, una sola vez** y en cada ZIP que traiga migraciones nuevas, **antes** de reiniciar la app. Desde la carpeta de la app, con un archivo privado que contenga la `DATABASE_URL` del rol de migración: `node --env-file=<archivo privado> preparar-base.mjs --revisar` (solo informa) y luego el mismo comando sin `--revisar`. Aplica las migraciones y carga el catálogo (581 servicios); repetirlo no duplica nada y no necesita el código fuente. Hacer antes una copia de seguridad si la base ya tenía datos. Si dice que falta el historial de migraciones, no cambia nada: esa base se creó de otra forma y hay que revisarla. Si el rol de ejecución es distinto, darle permisos sobre la tabla nueva `engine_runs`.
4. **(propietario) Aplicación en cPanel.** Subir el contenido del ZIP a `~/pulsove` (fuera de `public_html`) y crear la app en *Setup Node.js App* (Node 22, Production, startup file `server.js`). Variables: `NODE_ENV=production`, `DATABASE_URL` (rol de ejecución), `ANONYMIZATION_SALT` (aleatorio, 32+ caracteres: `openssl rand -hex 32`; no cambiarlo después), `SITE_URL=https://<dominio>`, `PUBLIC_INDEXABLE=false`, `ENABLE_TECHNICAL_CHECKS=false`, `ENABLE_TURNSTILE=false`.
5. **(propietario) Preflight.** En la terminal de cPanel, con el comando de entrada al entorno virtual que muestra la página de la app (`source /home/<usuario>/nodevenv/pulsove/22/bin/activate && cd /home/<usuario>/pulsove`), ejecutar `node preflight-namecheap.mjs`. Debe terminar sin `failures`.
6. **(propietario) Cron del motor.** Crear `/home/<usuario>/.pulsove-cron.env` (fuera de la app, permisos `600`) con `DATABASE_URL` y `ANONYMIZATION_SALT`, y en *Cron Jobs* cada 5 minutos: `cd /home/<usuario>/pulsove && /home/<usuario>/nodevenv/pulsove/22/bin/node --env-file=/home/<usuario>/.pulsove-cron.env aggregate-cron.mjs >> /home/<usuario>/pulsove-cron.log 2>&1`. A los 20 minutos, `https://<dominio>/api/health/engine` debe responder 200.
7. **Comprobación en el dominio** (puede hacerla Claude con la URL): HTTPS, `/api/health`, portada, `/servicios`, una página de servicio, envío de un reporte de prueba, 404 real, `robots.txt`, `sitemap.xml`, `noindex` mientras `PUBLIC_INDEXABLE=false`.
8. **(propietario) Turnstile** (opcional antes de abrir; recomendable): en Cloudflare → *Turnstile* → *Add widget* con el dominio; poner `TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`, reiniciar, enviar un reporte de prueba y solo entonces `ENABLE_TURNSTILE=true`.
9. **(propietario) Estado sugerido** (opcional): solo si el dominio pasa por Cloudflare (proxy naranja) con *Add visitor location headers* activo, `GEO_HINT_HEADERS=cloudflare` y `TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip`. Sin Cloudflare, dejar ambos vacíos. Recomendado: sin una cabecera de IP de confianza, los reportes no aplican el límite por red y los comentarios comparten un límite común para todos los visitantes. Riesgo a revisar: si el servidor de origen acepta tráfico que no pase por Cloudflare, alguien podría falsificar `cf-connecting-ip`.
10. **(propietario) Abrir a indexación:** `PUBLIC_INDEXABLE=true`, reiniciar la app y comprobar que `robots.txt` enlaza el sitemap y las páginas dicen `index, follow`. En Google Search Console: añadir propiedad de **dominio**, verificar con el registro TXT en el DNS, enviar `https://<dominio>/sitemap.xml` e inspeccionar la portada. Publicado no significa indexado: revisar el informe de páginas en los días siguientes.
11. **Rollback:** conservar el ZIP anterior y la última copia de la base; para volver atrás basta con subir el ZIP anterior y reiniciar la app (las migraciones no eliminan tablas ni columnas; la 0004 solo borra ventanas sin reportes, que la versión anterior tolera).

## Referencias oficiales

- Namecheap, [Setup Node.js App](https://www.namecheap.com/support/knowledgebase/article.aspx/10047/2182/how-to-work-with-nodejs-app/)
- Namecheap, [Next.js en cPanel](https://www.namecheap.com/support/knowledgebase/article.aspx/10686/29/how-to-deploy-reactjs-vitejs-react-native-and-nextjs-applications-in-cpanel/)
- Next.js, [standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
- Namecheap, [limitaciones de hosting compartido](https://www.namecheap.com/support/knowledgebase/article.aspx/157/22/do-you-have-any-server-resource-restrictions/)
