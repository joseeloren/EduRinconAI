# Mantenimiento de la guía de uso

La guía se consulta desde el panel y la navegación de profesorado y administración. Se ofrece como documento web con índice, descarga Markdown e impresión (el navegador permite guardar como PDF).

- Fuente: `data/user-guide.json`, con secciones comunes, docentes y administrativas.
- Presentación: `/es/teacher/guide` y `/es/admin/guide` (también bajo `/en`, con contenido de la guía en español).
- Descarga: `/api/guide`, con sesión aprobada y rol docente o administrador, sin caché compartida.
- El administrador recibe las secciones docentes y administrativas. Un docente no recibe el contenido administrativo. El alumnado no accede a estas guías de gestión.

Para cada entrega:

1. Actualiza los pasos y límites afectados en la fuente. Documenta solo funciones disponibles y comprueba los nombres de los controles.
2. Ejecuta `npm run guide:review -- "Resumen de lo revisado"`. Registra la revisión para la siguiente versión patch. Si no hay cambios de uso, indica por qué la guía sigue vigente.
3. Ejecuta `npm run release:patch -- "Descripción de la entrega"`.
4. Ejecuta `npm run version:check`, las pruebas pertinentes y la compilación.

La revisión registra versión, fecha y huella SHA-256 del contenido JSON normalizado. Una modificación posterior del contenido invalida la revisión. Tanto la publicación como la comprobación usada por CI exigen que coincidan versión y huella. Esta comprobación no puede determinar por sí sola si una explicación es completa: la revisión editorial sigue siendo obligatoria.

Toda corrección entregada después de registrar una versión debe prepararse como una nueva entrega patch siguiendo los pasos anteriores.

Validación de esta entrega: pruebas de filtrado por perfil, protección HTTP de páginas y descarga, y prueba del bloqueo de publicación sin revisión o con contenido alterado. Las pruebas HTTP utilizan una base PostgreSQL temporal con cuentas sintéticas.
