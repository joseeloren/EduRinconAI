# T08-B · Plantillas y rúbricas en versiones de asistentes · 0.1.38

Se completa la asociación técnica pendiente de T08-A. El formulario de asistente permite elegir una versión aprobada y copiar sus instrucciones, conservando su rúbrica y revisión dentro de la nueva versión inmutable del asistente. No cambia el catálogo de modelos, la recuperación documental ni las versiones anteriores.

## Contrato de la copia

`AssistantConfig.pedagogicalBinding` es opcional/nullable para compatibilidad con históricos. Guarda política `template-binding-v1`, IDs de plantilla y versión, número, SHA-256 de origen, centro, configuración original, criterios, anclajes con revisión `pedagogical-rubric-v1` y decisión aprobada con motivo y fecha. El servidor obtiene el conjunto de la biblioteca; no acepta un snapshot enviado por cliente como prueba de procedencia. El único selector de solicitud es `templateVersionId`: omitido conserva la copia propia anterior, null retira y un ID nuevo exige validación actual del origen.

Las instrucciones del asistente pueden adaptarse; la interfaz compara el texto utilizado con el original guardado. El origen no se reescribe ni se presenta una adaptación como coincidencia literal. El uso del gestor antiguo de instrucciones retira el vínculo en el formulario para evitar atribuir a esa copia otro origen. La rúbrica no se introduce automáticamente en el prompt ni calcula notas.

Cada versión del asistente muestra su propio resumen, criterios y procedencia en el historial. No se deducen asociaciones anteriores a partir de similitudes del texto. Una actualización de biblioteca no cambia asistentes ni conversaciones; cambiar de origen o retirar la asociación requiere guardar otra ficha. Las conversaciones fijadas conservan su configuración original.

## Permisos y conservación

Para una incorporación nueva se exigen actor aprobado vigente, centro coincidente con el asistente, fuente activa, aprobación y propietario del origen autorizado. Una privada solo puede vincularse si pertenece al responsable del asistente; una compartida aprobada puede utilizarse en el mismo centro. La administración no distribuye privadas ajenas a otros responsables mediante la vinculación. Revisión solicitada no equivale a permiso de reutilización.

La selección y el guardado se comprueban por separado. El guardado usa la misma transacción que la versión del asistente y bloquea autor/plantilla durante la copia para ordenar archivo, revocación o cambio de centro concurrentes. El selector está protegido, es privado/no-store y muestra hasta 100 versiones elegibles recientes. Una respuesta antigua de selección se descarta al cambiar el ámbito del formulario.

Archivar o revocar el origen impide nuevas incorporaciones. Las copias ya guardadas continúan siendo parte del historial autorizado del asistente: pueden conservarse al editar o restaurarse sin consultar una fuente ya retirada. Esto no es retirada global; requiere revisar/publicar otra ficha o desactivar el asistente para retirar su uso. Las restauraciones solo obtienen el vínculo del historial de ese mismo asistente. Restaurar una ficha sin asociación no hereda la de la última versión.

No hay cambio SQL ni migración nueva: se amplía el JSON de configuración, protegido por la inmutabilidad existente. Las diecisiete migraciones aplicadas no se editan. No se generan plantillas, vínculos, revisiones o asistentes ficticios en la instalación real.

## Verificación y límites

Copia previa `backup-1792498270691-331078822ff1`: restaurada en destino nuevo con 47 tablas y cinco originales físicos, en 56 segundos; destino temporal eliminado.

Las rúbricas siguen siendo apoyo docente sin validación metodológica automática. Vincular una plantilla no publica el asistente ni acredita resultados educativos. La calidad del caso y de cualquier adaptación requiere revisión humana. RTX y la aceptación de 25 alumnos permanecen fuera del alcance de esta entrega local.

## Resultados de validación

336 pruebas unitarias en 56 archivos, comprobación de tipos y compilación de producción correctas. Las nuevas pruebas verifican esquema de procedencia, conservación/retirada sin consultar otra fuente, límites de centro y actor vigente, resumen con instrucciones adaptadas, anclajes históricos y descarte de una selección asíncrona anterior al cambiar de centro. El doble de base de la prueba existente de creación de asistentes se actualizó para proporcionar la relectura real de aprobación/centro que ahora exige el guardado.

85 comprobaciones reales de PostgreSQL y HTTP en dos procesos sobre una base sintética eliminada al terminar. Incluyen las 58 comprobaciones de servicio/base: fuente pendiente rechazada, copia exacta, privadas y centros, snapshots de cliente ignorados, evolución de biblioteca sin cambios retroactivos, adaptación, conversación fijada, retirada concurrente, restauración con origen archivado/autor revocado, restauración sin vínculo, rechazo de otro asistente e inmutabilidad SQL. Las pruebas HTTP añaden selector anónimo/alumnado, ámbito y copia exacta, creación, historial protegido, retirada y restauración, además de los ensayos previos de biblioteca y guías por rol. No se hace ninguna llamada de inferencia en este banco.

La comprobación autenticada de la instalación confirma 0.1.38, selector privado, nueva guía y formulario, 47 tablas y diecisiete migraciones. Se conservan los 240 asistentes y las 791 versiones anteriores sin vínculos atribuidos retroactivamente, así como mensajes, corpus, vectores, permisos y publicación. Los cinco avatares físicos/archivados, revisiones GLB y VRM y CharacterStudio privado mantienen sus huellas y acceso. La admisión/ingesta se pausaron sin solicitudes activas durante la actualización y se restauró la configuración anterior: una generación local, sin pausas; tres motores protegidos y Piper operativo.

Comprobación visual del formulario real de creación, sin enviarlo ni crear registros: `.local-inference/binding-form-final.png`. El selector indica que no hay versiones aprobadas seleccionables en ese ámbito; no se crean plantillas o aprobaciones ficticias para rellenarlo. El flujo con vínculos completos e historial se ensayó sobre los datos sintéticos.

Copia posterior `backup-1792499119501-a203049aca7f`: restaurada en una base nueva con 47 tablas y cinco avatares físicos en 47,3 segundos; destino temporal eliminado. `npm run version:check` confirma 0.1.38 con manifiestos, changelog y revisión de guía sincronizados.
