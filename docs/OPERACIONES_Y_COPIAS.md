# Copias y supervisión operativa — sprint 2

## Alcance y uso en la web

La página `/es/admin/operations` permite al administrador consultar servicios y recursos y registrar/resolver incidencias. No proporciona acceso a las copias ni ejecuta comandos del sistema. Las APIs exigen una sesión administrativa vigente; los textos no deben contener secretos ni conversaciones originales.

`/api/health` solo indica que el proceso HTTP responde. No acredita PostgreSQL, inferencia ni disponibilidad histórica. Las comprobaciones detalladas son privadas y se ejecutan bajo demanda, con tiempo limitado para PostgreSQL y el catálogo de modelos. Consultar modelos no verifica que una generación completa o un embedding funcionen. Las métricas de memoria pertenecen al proceso/anfitrión y no miden GPU ni concurrencia. Si cae PostgreSQL, también puede fallar la validación de la sesión: el panel deniega el acceso y la comprobación debe hacerse con las herramientas privadas del servidor.

## Migraciones versionadas

Ejecutar `npm run db:migrate`. La secuencia 0000–0004 funciona en una base PostgreSQL vacía con pgvector instalado en el servidor. Usa una transacción, bloqueo asesor y tabla `_app_migrations` con huellas para impedir cambios silenciosos en migraciones ya aplicadas.

En el esquema heredado reconocido, 0000 se registra como `legacy-adopted`; no reconstruye las tablas ni inventa relaciones o aprobaciones. Después aplica las migraciones incrementales idempotentes. Un esquema incompleto no reconocido se rechaza y requiere revisión. No se usa `db:push` como actualización de producción. Conserva las migraciones aplicadas sin editar sus SQL.

Antes de actualizar una instalación con datos, crea una copia y ensaya la actualización en una restauración separada. No hay migración automática descendente: ante un fallo se conserva la versión anterior y se revisa/restaura la copia en un nuevo destino antes de cambiar la conexión.

## Crear una copia privada

Requisitos: PostgreSQL local, permiso de lectura y herramientas PostgreSQL compatibles. Por defecto se utilizan `pg_dump`/`pg_restore` del contenedor `edurinconai-postgres`. El contenedor debe corresponder al PostgreSQL local del puerto 5432. Para herramientas instaladas en el anfitrión: `BACKUP_PG_DRIVER=native`. Las contraseñas se pasan por entorno, sin imprimirlas ni incluirlas en argumentos.

1. Evita cambios de esquema y pausa las escrituras mientras preparas la copia completa. La base se obtiene con una instantánea PostgreSQL consistente; los avatares se copian a continuación. Los avatares no se borran físicamente desde la aplicación actual, pero no se garantiza una instantánea simultánea si otro proceso los modifica o elimina.
2. Ejecuta `npm run backup:create`. La consola devuelve un identificador `backup-<fecha>-<id>`.
3. Conserva el directorio completo bajo `backups/`: `database.dump`, `assets/` y `manifest.json`. El manifiesto contiene huellas SHA-256 y recuentos de todas las tablas públicas en la instantánea. Los vectores y adjuntos persistidos están en PostgreSQL; se incluyen los modelos personalizados de `public/models/uploads`.
4. Ejecuta `npm run backup:verify -- backup-<fecha>-<id>` y comprueba el resultado y el estado en la web.
5. Guarda otra copia protegida fuera del equipo según el protocolo del centro y verifica también esa copia. No confundir el archivo local con una estrategia de continuidad.

`BACKUP_DIR` permite cambiar el directorio privado del anfitrión. No uses `public`, `.next` ni `out`; la herramienta los rechaza. `backups/` está ignorado por Git y por Docker. Las copias contienen datos personales y hashes de contraseñas: restringe permisos NTFS/Unix, cifra el soporte o destino cuando corresponda y no las adjuntes a incidencias. SHA-256 detecta alteración accidental; no es una firma que haga confiable una copia de origen desconocido.

Solo restaura archivos de confianza: un volcado PostgreSQL puede ejecutar SQL. No se exportan secretos de `.env.local`, claves de sesión, configuración privada del proveedor ni sus pesos; conserva esos requisitos por un canal privado independiente. La réplica también necesita código/versión, modelos base y configuración del servidor.

## Ensayo de restauración sin sobrescritura

`backup:verify` valida los archivos y rutas, crea su propia base `mentor_restore_<fecha>_<id>` y directorio temporal, aplica `pg_restore` en una transacción, compara todas las tablas/recuentos, comprueba pgvector y copia/verifica los avatares. Registra duración, fecha y resultado separado de la copia. Elimina únicamente los destinos que él mismo ha creado, incluso cuando falla la verificación. Requiere permiso para crear y eliminar su base temporal.

No admite elegir ni sobrescribir una base existente. El objetivo de esta entrega es el ensayo seguro; la recuperación real exige una intervención técnica: preparar un destino nuevo aislado, restaurar una copia confiable con herramientas PostgreSQL, restaurar sus avatares, comprobar permisos y contenidos, configurar secretos, validar con usuarios de prueba y solo entonces cambiar la conexión del servicio durante una ventana de mantenimiento. No apuntes dos aplicaciones con escrituras simultáneas a instalaciones divergentes.

Los registros resumidos están en `backups/status.json` y no contienen el volcado ni rutas internas. Tras cada ejecución usa Actualizar estado. Los fallos previos a la validación de un manifiesto se devuelven por consola y no constituyen un ensayo iniciado. No hay borrado automático de copias ni programador integrado: acuerda frecuencia, destino externo, responsables y conservación antes del uso con datos reales.

Valores iniciales de revisión: `OP_BACKUP_MAX_AGE_HOURS=24` y `OP_STORAGE_MIN_FREE_MB=512`. Son configurables en el entorno del servidor y requieren ajuste con el equipo. Una restauración antigua no se convierte automáticamente en un ensayo reciente: consulta su fecha. No se fijan SLA, RPO o RTO sin medidas y acuerdo.

## Despliegue con Docker

El uso local actual en el puerto 3301 sigue disponible. Para una instalación de aplicación en contenedor:

1. Copia `.env.docker.example` a `.env.docker.local`, configura una contraseña y un secreto de sesión privados y una `DATABASE_URL` que apunte al servicio `postgres` (no a localhost dentro del contenedor). El secreto de ejemplo se rechaza.
2. Prepara `public/models/uploads` y `backups` con permisos adecuados para el UID 1000 del contenedor. La aplicación solo lee el registro de copias; el montaje de `backups` es de solo lectura. Los uploads son un montaje del anfitrión para que la herramienta de copia los incluya. El editor 3D de public/character-studio (unos 2,7 GB en esta instalación) se monta en solo lectura desde el repositorio para evitar duplicarlo dentro de cada imagen; conserva esa carpeta junto al despliegue.
3. Para bases ya existentes, respalda y aplica `npm run db:migrate`. Para una base vacía, el arranque del contenedor aplica la secuencia versionada. La creación o recuperación de credenciales del administrador es una operación independiente mediante la herramienta de servidor; no se incluyen credenciales comunes en la imagen.
4. Ejecuta `docker compose --profile app up -d --build`. El servicio aplica migraciones antes de arrancar y tiene política de reinicio y comprobación de vida HTTP.
5. Si el puerto 3301 lo ocupa la instalación nativa, detén esa instalación durante la transición o configura `WEB_PORT=3302` y ajusta `NEXTAUTH_URL`. No cambies la base ni las credenciales existentes sin revisión.

PostgreSQL y el frontend se publican solo en loopback. El acceso desde centros necesita un proxy HTTPS, dominio, certificados y una revisión de red. No se configura un dominio ficticio ni se expone HTTP a Internet en esta entrega.

El perfil opcional `inference` aporta un servicio Ollama persistente; no descarga modelos ni habilita GPU automáticamente. Configura el proveedor como `http://inference:11434/v1` en `.env.docker.local`, elige una imagen/digest validado y provisiona modelos de chat/embeddings de forma explícita. Su rendimiento depende del equipo. No se implementa voz local en este sprint; la voz del navegador conserva las limitaciones descritas en la guía.

## Pruebas

- `npm test`: permisos de APIs, validación de incidencias y estados degradados/sin datos sin revelar errores internos.
- `npm run test:security:integration`: cuentas sintéticas, protección HTTP del panel y persistencia/resolución de incidencias.
- `npm run test:operations:integration`: instalación vacía, adopción/idempotencia de migraciones, copia/restauración real de datos sintéticos incluidos vectores y adjuntos, rechazo de corrupción y rutas externas y limpieza tras éxito/fallo.
- `npm run test:docker:smoke`: después de construir la imagen, arranca un contenedor y una base sintética nuevos, verifica vida HTTP, versión/guía sincronizadas, diagnóstico protegido y permisos de uploads; elimina únicamente sus propios recursos.
- Tipos, build y `npm run version:check`.

CI ejecuta la prueba de restauración con las herramientas PostgreSQL del contenedor pgvector del servicio de ensayo. No llama al LLM ni usa la base real para los fixtures. Un workflow preparado no acredita su ejecución remota.
