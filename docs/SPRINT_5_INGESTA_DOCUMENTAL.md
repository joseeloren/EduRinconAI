# Sprint 5: ingesta documental robusta — 0.1.12

Entrega T06 sobre permisos y contexto de T02/T04 y versiones de T05. No activa RAG ni acredita una puerta de pilotaje.

## Funciones y persistencia

Originales privados en bytea de PostgreSQL, con SHA-256, nombre, versión, procedencia, autorización, modelo/revisión declarada y dimensión. Los metadatos de procedencia y los bytes se protegen mediante trigger. La descarga requiere los permisos de gestión del asistente; no se guardan originales en public ni se crean URLs anónimas.

Trabajos y fragmentos persistentes. La carga devuelve 202 cuando se ha guardado, con independencia del procesamiento. Las transacciones conservan original, versión y trabajo juntos. Se rechazan duplicados activos del mismo asistente, también con cargas concurrentes. Sustituir y reindexar crean versiones nuevas; retirar cancela el trabajo y conserva el historial privado.

El procesador reserva trabajos con bloqueo de fila, token y caducidad; las escrituras comprueban la reserva y la fuente vigente. Un resultado tardío no puede reactivar una fuente retirada o sobrescribir una versión posterior. Las reservas se renuevan; tras un reinicio se recuperan al caducar. Tres intentos automáticos como máximo y reintento manual explícito. La concurrencia global entre procesos se serializa mediante advisory lock y se limita a 1–4 trabajos (2 por defecto). Cada trabajo hace una petición de embeddings a la vez.

Extracción y fragmentación deterministas, con ordinal y hash únicos por versión. Los fragmentos completados se conservan al reintentar. Listo exige el total de fragmentos, sin fallos ni páginas PDF sin texto; un éxito parcial nunca se presenta como completo. Se valida que los vectores sean finitos, no nulos y de 768 dimensiones. Un cambio de destino, modelo, revisión declarada o dimensión no puede reutilizarse silenciosamente para completar la misma versión.

Referencias: página PDF, párrafo DOCX y líneas TXT. PDF.js recibe una copia de bytes dedicada para evitar interpretar áreas ajenas del Buffer compartido. Los archivos se consideran datos no confiables; no se ejecutan sus instrucciones.

## Límites

10 MB por archivo; 200 páginas PDF; 2 millones de caracteres; 1000 fragmentos. DOCX se valida antes de extraer: ZIP sin cifrado/ZIP64 ni rutas anómalas, 2048 entradas, 20 MB expandidos y relación de compresión acotada. TXT exige UTF-8 sin NUL. Los PDF sin texto necesitan OCR o exportación externos; no se añade OCR sin un corpus que lo justifique. Un PDF mixto queda parcial con advertencia.

La retirada es lógica, no una política de eliminación física o conservación investigadora (T16). El chat sigue sin recuperación documental ni citas (T07). Una versión documental nueva no cambia una configuración publicada del asistente. Las revisiones de modelos son declaradas por operación, no una comprobación automática de pesos.

## Operación

npm start ejecuta migraciones versionadas y supervisa web y procesador; el contenedor incluye APP_HOST=0.0.0.0 y el arranque nativo usa loopback por defecto. Si un servicio termina, se cierra el conjunto para que el supervisor externo pueda reiniciarlo; Docker utiliza su política de reinicio existente. En desarrollo o arranque manual de Next se necesita además npm run ingestion:worker. npm run ingestion:once procesa, como máximo, un trabajo y sirve para ensayos.

INGESTION_CONCURRENCY controla el límite global; INGESTION_EMBEDDING_TIMEOUT_MS limita la espera del proveedor. El trabajador utiliza un máximo de heap de 384 MB. Un fallo abrupto conserva los datos ya confirmados y se recupera por caducidad de la reserva (120 segundos por defecto).

EMBEDDING_API_BASE_URL y EMBEDDING_API_KEY permiten separar embeddings del chat; si se omiten, se utiliza el proveedor global LLM_API_BASE_URL / LLM_API_KEY. LLM_EMBEDDING_MODEL y LLM_EMBEDDING_REVISION identifican el perfil; LLM_EMBEDDING_DIMENSIONS debe ser 768. Las claves y URLs no se devuelven en la API. Los originales y trabajos quedan incluidos en la copia de PostgreSQL y se ensaya su restauración.

## Migración

0007_document_ingestion.sql es aditiva. Conserva los documentos y fragmentos anteriores y registra su estado previo; los marca legacy porque faltan originales y procedencia verificable. No inventa hashes, versiones o autorizaciones anteriores. Es necesario aportar el original como nueva versión para procesarlo con garantías. No se modifica ninguna migración aplicada.

## Validación

Pruebas de tipos, tamaño, ZIP/DOCX, UTF-8, extracción PDF y DOCX reales sintéticos, hashes, perfiles y vectores. El ensayo HTTP/SQL cubre permisos, descarga privada, duplicados, fallo parcial, reintentos acotados, reinicio abrupto del proceso, retirada durante una petición, concurrencia entre procesos, reindexación y sustitución. Se utilizan bases y proveedores simulados aislados. Resultados: 146 pruebas unitarias superadas, 328 comprobaciones HTTP/SQL superadas y 19 comprobaciones operativas superadas. Compilación de producción y comprobación de tipos correctas. Se ensayaron procesos reales del trabajador, con interrupción abrupta, recuperación y límite global de concurrencia, frente a proveedores de embeddings simulados; no se utilizaron documentos ni conversaciones reales.

## Instalación local verificada

Copia preventiva privada creada y migración aplicada de forma idempotente; ocho entradas verificadas en el registro. Los recuentos de todas las tablas anteriores coinciden con la copia previa. Los estados documentales antiguos se señalan como no verificados sin borrar registros ni fragmentos. Arranque supervisado en el puerto 3301 con web y procesador activos; comprobados el acceso del administrador, las guías, el changelog y el listado documental privado. Antes del arranque se verificaron cola y originales vacíos y destino de embeddings en localhost; no se enviaron documentos reales al proveedor durante estas comprobaciones.
