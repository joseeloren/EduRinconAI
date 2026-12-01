# S-D — Imágenes, OCR y trazabilidad

Entrega técnica 0.1.28. OCR local instalado y ensayado en CPU; no se necesita la RTX para leer texto de capturas. El adaptador visual está implementado y probado con un proveedor simulado, pero no se ha instalado ni evaluado un modelo visual real. La aceptación mixta de 25 alumnos sigue pendiente hasta disponer del servidor RTX, según la indicación de Jose del 19/10/2026.

## Flujos implementados

### Imagen del alumno

La ficha versiona `imageMode` (`disabled`, `ocr`, `vision`) y la política `image-input-v1`. Las fichas anteriores se interpretan con imágenes desactivadas sin cambiar su JSON ni sus publicaciones. Restaurar una ficha anterior no hereda la capacidad visual de la ficha más reciente.

PNG/JPEG/WebP: hasta 5 MB, 12 millones de píxeles y 6000 píxeles por lado. Se limita el cuerpo antes de parsear JSON/multipart (16 MiB en chat y 5 MiB en revisión), además del lector acotado previo de carga documental. Se valida firma, formato y decodificación; se rechazan SVG, URLs remotas y animaciones. Se normaliza orientación, se eliminan metadatos y se guarda PNG de hasta 2400 píxeles por lado. Se conservan hashes del original y del PNG, pero no el binario original del alumno. La imagen privada y sus datos se vinculan a la conversación y ejecución, con comprobación de permisos y reserva antes de escribir. Borrar la conversación elimina sus imágenes; las copias privadas tienen su retención independiente.

- **OCR:** hasta dos imágenes por consulta y veinte referencias en el historial. Tesseract local español/inglés devuelve texto, índice interno de lectura y cajas por palabra en coordenadas normalizadas. El proveedor recibe texto marcado como observación no verificada. Con índice inferior a 45, menos de diez caracteres o sin texto utilizable, la aplicación se abstiene antes de llamar al LLM. No se garantiza reconstrucción de columnas, tablas, manuscritos ni diagramas sin texto.
- **Visión:** hasta dos imágenes en todo el contexto enviado. El operador debe declarar `nativeVision: true` en el modelo del catálogo privado; el docente no puede añadir esa capacidad. Se comprueba que `/v1/models` anuncia el identificador antes de enviar únicamente imágenes saneadas como bytes al proveedor elegido. Esa presencia no certifica que los pesos sean visuales ni su calidad: hace falta evaluación real del operador. No hay descarga de URLs aportadas por el alumno ni cambio automático de modelo/proveedor. Las entradas visuales se distinguen de las transcripciones OCR; no se inventa una transcripción para ellas.

En ambos casos hay cuota y cola de inferencia, cancelación y comprobación de autorización antes de guardar o entregar. La respuesta aparece completa. La aplicación da instrucciones al modelo para tratar imágenes/OCR como datos no confiables y abstenerse ante ilegibilidad; esto no prueba inmunidad semántica a ataques ni permite diagnósticos clínicos o personales.

### Fuente docente

Se mantienen PDF/DOCX/TXT y se admiten imágenes PNG/JPEG/WebP. El original docente permanece privado. Las imágenes se leen con OCR; en PDF de hasta veinte páginas se rasterizan solo las páginas sin texto extraíble, conservando también las páginas de texto nativo. No se aplica OCR a imágenes incrustadas en DOCX o en páginas PDF que ya tienen texto. Los PDF nativos mantienen su límite previo de 200 páginas.

El resultado inferido queda `partial` con `OCR_REVIEW_REQUIRED`, sin calcular embeddings ni incorporarlo a fuentes publicables. En **Versiones y procedencia**, el propietario docente o el administrador contrasta el original, corrige todas las páginas y confirma su autorización. Se exige la versión actual y se bloquean revisiones obsoletas o simultáneas que intenten sobrescribirla. Confirmar crea otra versión con el mismo original y hash, transcripción revisada, autor/fecha y referencia a la inferencia original. Se mantienen ambas versiones inmutables. Solo la revisión nueva se procesa hasta `ready`.

Después hay que guardar otra ficha con fuentes obligatorias, revisarla/publicarla y abrir otra conversación. No se actualiza el corpus de conversaciones anteriores. La evidencia conserva página, región completa para páginas OCR, versión/hash y detalles de lectura. Las páginas nativas conservan su referencia de página, sin inventar regiones. La confirmación docente acredita su revisión del texto y permiso de uso, no la verdad del contenido.

### RAG y observación visual

El OCR del alumno puede orientar la consulta, pero nunca se carga en el corpus. Las citas salen exclusivamente de versiones docentes listas, autorizadas y fijadas en la ficha; el servidor sigue verificando extractos literales. Se rechaza combinar `imageMode: vision` con fuentes obligatorias: para ese caso se utiliza OCR. La visión libre carece de verificador automático de descripciones o de citas.

## Instalación y operación

`npm run ocr:setup` instala datos oficiales de `tesseract-ocr/tessdata_fast`, commit `87416418657359cb625c412a48b6e1d6d41c29bd`, en `.local-inference/ocr`, con licencia y hashes SHA-256 comprobados. Tesseract.js 6.0.1 y Sharp 0.35.5 quedan fijados en los manifiestos. Cada reconocimiento verifica los archivos locales antes de iniciar el motor; las consultas no descargan idiomas ni envían imágenes a un servicio OCR externo.

`OCR_DATA_DIR` permite otro directorio privado. PDF requiere Poppler y `pdftoppm` en PATH, o ruta absoluta en `OCR_PDFTOPPM`. El Dockerfile instala Poppler y prepara idiomas al construir; no se ha reconstruido automáticamente el contenedor de producción. El OCR utiliza un proceso Node independiente, heap limitado, plazo de 60 s y salida limitada; el proceso se detiene antes de liberar la exclusión. La extracción documental tiene un plazo de 180 s para la parte OCR. Un lock global PostgreSQL permite un lector a la vez entre aplicaciones y trabajadores; ocupado devuelve 429 y no crea una cola OCR adicional. La ingesta puede reintentar temporalmente. Esto es un límite conservador de laboratorio, no capacidad de aula validada.

Estado muestra presencia de archivos OCR como comprobación estática, no salud ni calidad. Las imágenes/OCR no pasan a telemetría, cola o nubes de palabras. La nueva migración **0012** conserva datos OCR docentes y añade imágenes privadas de conversaciones. El ensayo de restauración verifica binarios, hashes, texto y revisión inmutable. La copia previa se restauró en un destino nuevo antes de migrar la instalación.

## Pruebas y límites de la evidencia

`npm test`, tipos y build; `npm run test:images:integration` (OCR real, dos procesos de aplicación, PostgreSQL temporal y LLM/embeddings simulados); `npm run test:security:integration` (permisos, ingesta y RAG); `npm run test:operations:integration` (restauración aislada), más controles de versión y guía.

Resultados finales: 233 pruebas unitarias, 80 comprobaciones de imágenes/admisión, 371 de permisos/ingesta/RAG y 29 de copia/restauración superadas, además de tipos, compilación y consistencia de versión/guía. El runtime Docker superó arranque sin root, migraciones, diagnósticos protegidos, Poppler, OCR real y recursos de solo lectura; las imágenes de ensayo y sus bases temporales se eliminaron. Se comprobó que la imagen no incorporaba la configuración ni la clave privadas del host.

Prueba adicional en base aislada con OCR, Qwen3.5-4B y embeddings locales reales: 13 comprobaciones superadas, cita literal resuelta y abstención sin respaldo. Una respuesta positiva tardó 9870 ms (similitud 0,929), dato puntual que no acredita capacidad concurrente. Informes privados: `.local-inference/sprint-d-load-report.json` y `.local-inference/sprint-d-real-rag-report.json`.

El corpus sintético incluye captura de inventario/tabla con números, página escaneada y página de texto nativo, imagen vacía e instrucciones visuales adversarias. Se verifica reconocimiento, cajas/huellas, saneamiento, privacidad incluso frente al administrador de conversaciones ajenas, revocación, cancelación, contención entre procesos, revisión y citas. El transporte visual se prueba con datos saneados y capacidad declarada; no se atribuye reconocimiento de objetos al proveedor simulado.

La guía está en `data/user-guide.json`; sus páginas y descarga aplican los filtros de perfil existentes. Se conservan los 240 asistentes y sus versiones/materiales anteriores; no se habilita OCR ni visión modificando publicaciones antiguas.

## Aceptación pendiente en RTX

Se evaluó documentalmente [Qwen3-VL](https://github.com/QwenLM/Qwen3-VL) como candidato multimodal. Sus tamaños y capacidades declaradas no son una medición de este equipo. Elegir pesos/revisión, licencia de los activos y runtime compatible; evaluar capturas, tablas, diagramas, ilegibilidad, ataques y español con docentes. No se selecciona un tamaño ni se instala un runtime nuevo en la GTX 1070 sin esa evaluación.

El banco `npm run inference:rtx:benchmark -- <perfil privado> --run --images` prepara mezcla de texto, RAG/OCR y visión si el modelo declara soporte; registra modalidad y fallos en un entorno sintético. Requiere idiomas locales, inventario RTX y motores reales, y todavía no se ha ejecutado en ese servidor. Medir calidad, tiempo, CPU/RAM, VRAM, cancelación y 25 sesiones sostenidas; dimensionar la exclusión OCR y límites de contexto según resultados. No afirmar capacidad por haber superado pruebas funcionales con proveedor simulado.

Referencias técnicas: [Tesseract.js local](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md), [licencia de los datos fijados](https://github.com/tesseract-ocr/tessdata_fast/blob/87416418657359cb625c412a48b6e1d6d41c29bd/LICENSE), [límites de decodificación Sharp](https://sharp.pixelplumbing.com/api-constructor/).
