# T08-A · Biblioteca pedagógica y rúbricas · 0.1.37

Se entrega el siguiente bloque local del plan: plantillas por familia/sector, rúbricas y revisión versionada. Se mantiene separado el gestor `system_prompts` anterior, sin modificar ni inventar aprobación de sus registros. No se necesita RTX o generación de IA.

## Comportamiento

Biblioteca en la navegación de administración/profesorado abre `/teacher/library`, con controles ES/EN y texto libre en su idioma original. Cada ficha incluye título, familia/sector libre, finalidad/límites, instrucciones, motivo del cambio, opción de compartir y rúbrica de 2–12 criterios. Los anclajes comunes en español son 1 Insuficiente, 2 Parcial, 3 Adecuado, 4 Sólido y No observable. No se guardan puntuaciones o notas de alumnos.

Cada guardado crea una versión con SHA-256 calculado y comprobado por PostgreSQL. Centro y propietario no se reasignan. El guardado exige la base vigente y bloquea la cabecera transaccionalmente: dos pestañas/procesos no pueden sustituir una versión ni crear sucesoras conflictivas. Cada versión admite una decisión inmutable Aprobar/Solicitar cambios con observaciones y motivo. Una corrección requiere otra versión y otra decisión; no hereda la aprobación anterior.

Un revisor solicitado puede leer la copia pendiente; debe ser otro docente aprobado de ese centro o administración. No se permite autoasignación del autor. Administración puede revisar cualquier versión, incluida una propia, sin presentar esa decisión como independiente. Las versiones privadas asignadas para revisión no conceden reutilización/exportación al revisor. Los compañeros ven exclusivamente versiones compartidas aprobadas de su centro; una sucesora privada no revela contenido ni título por compartir su historial con una antecesora aprobada.

Copiar instrucciones aprobadas comprueba de nuevo la autorización y escribe solo el texto de la versión elegida en el portapapeles. Después se pega en la ficha del asistente, se guarda una versión y se sigue su publicación habitual. No hay vínculo automático de origen plantilla/rúbrica en el asistente en esta fase; no se modifican asistentes existentes. La exportación JSON privada contiene ficha, rúbrica, versión, hash y decisión; no incluye conversaciones o identidades de alumnos. Los textos libres requieren revisión antes de compartir fuera del centro; no se promete anonimización automática ni se permite importación JSON todavía.

Archivar retira acceso compartido y de revisión sin borrar historia; propietario y administración conservan lectura/exportación. Restaurar recupera el acceso que permitan las decisiones originales. La paginación ofrece 20 versiones por petición, sin truncar la historia persistida. El listado inicial limita a 100 fichas accesibles y cada ficha dispone de enlace privado reutilizable.

## Permisos y operación

Cada petición relee rol, aprobación y centro. Las mutaciones bloquean la identidad de actor/revisor y la plantilla dentro de la transacción. Un cambio de centro o revocación del actor o del autor retira el acceso correspondiente. Las rutas aplican permisos en servidor aunque se conozcan los UUID. Las respuestas y descargas son privadas/no-store; se acota el formulario a 100.000 bytes y se exige JSON validado. No hay datos de alumnos en el selector de revisores.

Migración nueva `0016_pedagogical_library.sql`, sin modificar migraciones aplicadas: tres tablas y restricciones de integridad, huella, unicidad e inmutabilidad. Mantiene referencias de cuentas/centros con borrado restringido para preservar evidencia, al igual que las versiones de asistentes existentes. No se han generado datos de ejemplo o decisiones dentro de la instalación real.

Copia previa `backup-1792485302293-590e9b9b1efd`: restaurada en un destino nuevo con 44 tablas y cinco originales físicos; destino temporal eliminado. Migración aplicada con `npm run db:migrate`.

## Límites y siguientes pasos

Esta entrega no acredita la aceptación completa de T08 ni el objetivo de veinte asistentes aprobados por docentes. Quedan la validación metodológica de las rúbricas, la revisión pedagógica de los casos reales y la asociación automática de procedencia/rúbrica a la ficha del asistente. No se desarrollan pre/post, calificación académica o comparativa de modelos. RTX y sus 25 sesiones siguen pendientes de acceso.

## Validación

329 pruebas unitarias en 54 archivos, comprobación de tipos y compilación de producción correctas. Se incorpora el descubrimiento de pruebas TSX dentro de `lib/` y `app/`; las pruebas nuevas de interfaz verifican retirada de permiso antes de copiar y reinicio de observaciones/envío de la revisión para la versión elegida. Se validan límites, criterios distintos, campos inesperados, base de edición y motivo obligatorio.

49 comprobaciones con PostgreSQL real y HTTP en dos procesos sobre una base sintética eliminada al terminar. Incluyen roles y centros, asignación del revisor, ausencia de autoasignación, exportación exacta, privacidad de sucesoras, borrador frente a aprobación, decisión inmutable, guardado/revisión concurrentes, restricciones SQL, archivo/restauración, cambios de centro del autor/revisor, revocación, paginación, gestor antiguo, validación/límite de cuerpo y guías por rol. No se usa inferencia RTX ni se acreditan resultados pedagógicos.

Se verificó con sesión administrativa el servicio local 0.1.37, guía y changelog, biblioteca vacía sin datos/decisiones ficticios, tres motores protegidos y capacidad 1 restaurada sin pausas tras mantenimiento. Se conservaron 240 asistentes con versiones, mensajes, corpus, vectores, permisos y publicación. Los cinco originales físicos de avatares, cuatro copias GLB finales y doce revisiones GLB anteriores coinciden con sus huellas; el VRM previo y CharacterStudio privado permanecen operativos. La instalación tiene 47 tablas contando `_app_migrations` y diecisiete migraciones registradas.

Comprobación visual del formulario real en `/es/teacher/library`, sin enviarlo ni crear registros: `.local-inference/library-create-final.png`. La interfaz y el selector de centro/revisor se verificaron con la cuenta administradora; los flujos de escritura/revisión se ensayaron en las bases sintéticas.

Copia posterior `backup-1792486378107-f6886f223f33`: restaurada en una base nueva con 47 tablas y cinco avatares físicos en 49,1 segundos; destino temporal eliminado. La captura adicional `.local-inference/library-rubric-final.png` muestra los criterios, anclajes, motivo, opción de compartir y selector de revisor del formulario real. `npm run version:check` confirma 0.1.37 con manifiestos, changelog y guía sincronizados.
