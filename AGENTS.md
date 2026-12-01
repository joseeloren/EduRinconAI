# Instrucciones permanentes del proyecto

## Versiones e historial de cambios

- Por petición expresa de Jose, cada tarea que entregue cambios en este proyecto debe incrementar en 1 la última cifra de la versión (patch): por ejemplo, 0.1.0 → 0.1.1. Se aplica también a correcciones, configuración y documentación. Un conjunto coherente de cambios recibe una única versión; no se incrementa por cada archivo ni por cada iteración de la misma tarea.
- Antes de dar la tarea por terminada, ejecuta `npm run release:patch -- "Descripción del cambio"`. Puedes pasar varias descripciones entre comillas para crear varios puntos en la misma versión.
- Este comando sincroniza `package.json`, la raíz y el paquete principal de `package-lock.json`, y `data/changelog.json`. No cambies solo uno de estos archivos.
- El historial se muestra al administrador en su panel y en `/admin/changelog`. Mantén la comprobación de autorización en el servidor; el enlace solo debe aparecer en la navegación del administrador.
- Describe el comportamiento final y las limitaciones relevantes en español. Nunca incluyas contraseñas, tokens ni otros secretos en el historial.
- Ejecuta `npm run version:check` antes de terminar. No inventes versiones o fechas para cambios anteriores que no estuvieran registrados.

## Guía de uso

- La fuente única es data/user-guide.json. Las páginas /teacher/guide y /admin/guide, la descarga protegida /api/guide y la impresión se generan desde ella.
- Cada función nueva o modificada debe incluir sus pasos de uso y limitaciones en la guía; documenta solo lo implementado. Mantén el contenido administrativo restringido al administrador.
- Antes de release:patch, actualiza y revisa la guía y ejecuta npm run guide:review -- "Resumen concreto de la revisión". Si la entrega no afecta al uso, explica por qué sigue vigente. Este comando registra la revisión para la siguiente versión patch; no sustituye la revisión editorial.
- release:patch y version:check validan la versión revisada y la huella del contenido. Si modificas la guía después de revisarla, vuelve a registrar su revisión antes de publicar.

## Migraciones y operación

- Aplica cambios de esquema mediante `npm run db:migrate` y nuevas migraciones SQL versionadas. No edites una migración ya aplicada: su huella se valida. Reserva `db:push` para fixtures desechables; nunca lo uses como actualización habitual de una instalación con datos.
- Las copias privadas están en `backups/` (o `BACKUP_DIR`), fuera de Git y de las rutas públicas. No imprimas volcados, contraseñas ni cookies. Verifica la restauración en destinos nuevos; nunca sobrescribas la base existente como parte de un ensayo.
- Mantén las métricas y las incidencias operativas restringidas al administrador. `/api/health` solo acredita vida HTTP, no salud de dependencias ni disponibilidad histórica.
- Los ensayos `test:operations:integration` y `test:docker:smoke` crean y eliminan únicamente sus bases/contenedores/directorios sintéticos. No sustituyas esos destinos por la base configurada de la aplicación.
