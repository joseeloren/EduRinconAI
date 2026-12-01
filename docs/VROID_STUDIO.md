# VRoid Studio en MentorIA-FP

La opción **Usar avatar de VRoid Studio** importa exportaciones VRM 0.0 y 1.0 como copias privadas. Convive con CharacterStudio y con el catálogo histórico. No incorpora el editor de escritorio, no instala software de pixiv en el servidor y no utiliza OAuth ni VRoid Hub. No es una integración oficial de pixiv.

`lib/avatars/vroid-import.ts` inspecciona únicamente el contenedor y los metadatos acotados. La lectura del navegador no renderiza recursos, no interpreta HTML ni visita las URL de licencia. La autoría y los permisos son declaraciones del archivo. No acredita que lo haya generado VRoid Studio ni convierte sus recursos en CC0. La procedencia se prepara como texto; licencia y confirmación de derechos se revisan explícitamente.

El formulario envía `importSource=vroid-studio` a `/api/upload/avatar`. `uploadAvatar` conserva los controles de sesión vigente, rol, propietario y centro, y ejecuta el validador completo antes de insertar. Exige extensión y contenido VRM y vuelve a extraer nombre, autores y versión en el servidor. Se añade esa información al JSON de metadatos ya existente; no añade columnas. Desde 0.1.86, la migración versionada 0023_vrm_upload_size.sql amplía la comprobación de tamaño de avatar_assets solo para VRM; no altera las filas ni el disparador de inmutabilidad. Los clientes anteriores conservan el flujo genérico. El origen sirve para identificar la opción declarada, no como prueba de autoría.

Desde 0.1.86 se admiten hasta 50 MiB por VRM, con un margen acotado adicional para los campos multipart. Los GLB conservan 10 MiB. El servidor decide por el contenido VRM real; renombrar un GLB no amplía su límite. `lib/avatars/limits.ts` centraliza las cotas que usan la carga, el validador, el importador VRoid y el puente del editor original de CharacterStudio. El límite de Server Actions no interviene en esta ruta API ni se amplía para otros tipos de carga.

Desde 0.1.88, `avatarBudgets` aplica un perfil ampliado al contenido VRM real: 300.000 triángulos, 256 llamadas, 64 materiales, 64 imágenes de hasta 4096 por dimensión y 67.108.864 píxeles totales; 192 MiB de geometría expandida y 8 millones de vértices de morph. Admite hasta 1024 nodos, 128 mallas y restricciones, 64 grupos de física con 256 articulaciones y 64 colisionadores. JSON VRM admite hasta 4 MiB. El GLB ordinario conserva sus cotas anteriores y renombrarlo no activa el perfil. El límite de fichero VRM sigue siendo 50 MiB; no requiere otra migración.

Los mensajes identifican cantidades y máximos cuando se supera una lista o presupuesto. Se siguen rechazando recursos externos, SVG, compresión sin cargador, referencias inválidas, restricciones circulares, datos no finitos y archivos dañados. Si una exportación excede los límites ampliados debe reducirse en una copia; los bytes originales no se comprimen ni reparan. El visor existente emplea `@pixiv/three-vrm`, orienta VRM 0.0 y aplica gestos y expresiones compatibles después de validar. No se previsualiza un archivo local sin validar. El máximo de fichero no acredita fluidez para cualquier dispositivo ni cargas concurrentes de 50 MiB.

La muestra oficial `VRM1_Constraint_Twist_Sample.vrm` de pixiv se ha ensayado con su archivo intacto, 19 imágenes y 22 grupos de física. Supera los anteriores límites de imágenes y píxeles. Se comprueban validación, reapertura con texturas mediante el runtime real y visualización WebGL; los ensayos no afirman que todos los VRM posibles sean compatibles. La muestra no se añade automáticamente a los catálogos de producción.

Los metadatos y bytes se guardan con los mecanismos privados e inmutables de avatares. Añadir un recurso solo cambia la selección del formulario; guardar el asistente crea otra versión. Retirar no borra el historial. Los archivos de CharacterStudio y los avatares anteriores permanecen intactos.

Pruebas: contenedores inválidos, GLB renombrado, metadatos incompletos, VRM 0.0/1.0 con el runtime real, selección explícita, cancelación de lecturas tardías, licencia pendiente y separación de centros en el formulario. La integración usa PostgreSQL y usuarios sintéticos para comprobar ambos formatos, validación del origen, permisos, bytes idénticos, publicación, conversaciones previas, retirada e historial inmutable. Los fixtures geométricos son propios y no se anuncian como modelos generados en VRoid Studio.

Fuentes oficiales consultadas el 27 de octubre de 2026:

- https://vroid.com/en/studio
- https://vroid.com/en/studio/guidelines
- https://vroid.pixiv.help/hc/en-us/articles/15760756822297-I-want-to-learn-more-about-the-VRM-export-feature
- https://vroid.pixiv.help/hc/en-us/articles/38726063278233-How-do-I-export-a-model-as-VRM
- https://developer.vroid.com/en/sdk/index.html (el SDK conecta con Hub; no crea personajes).
