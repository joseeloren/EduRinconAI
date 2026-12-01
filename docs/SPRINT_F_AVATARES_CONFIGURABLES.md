# S-F — Avatares y voz por versión

Estado histórico 0.1.30. La decisión de retirada queda sustituida en 0.1.31: CharacterStudio se conserva e integra con permisos privados y los cinco originales se migran sin borrado. Véase [SPRINT_F1_CHARACTERSTUDIO_PRIVADO.md](SPRINT_F1_CHARACTERSTUDIO_PRIVADO.md). El antiguo script de archivo se ha eliminado para evitar una retirada contraria a esa decisión.

Entrega técnica **0.1.30**. Configuración por asistente, persistida en la ficha inmutable y conservada en sus conversaciones. Se reutiliza Three.js, se añade `@pixiv/three-vrm` 3.4.2 y se ofrece una alternativa estática. No se instala un editor completo de pelo o ropa.

## Auditoría del editor y los activos anteriores

La copia local `tmp-research/CharacterStudio` identifica el origen `https://github.com/M3-org/CharacterStudio.git`, commit `293182bf4a6087f4a4a7fd00e4fbdfb590029da7` y paquete `@m3-org/characterstudio` 0.5.0. Su LICENSE declara MIT, copyright Atlas Foundation 2022. El sitio estático existente carga `assets/index-Dn3Gwl1Q.js` y recursos de `loot-assets`; esto no acredita que cada activo tenga la misma licencia ni que el bundle corresponda de forma reproducible a ese commit. No se ha certificado su ciclo de exportación y reapertura ni su mantenimiento.

El formulario anterior aceptaba GLB/VRM solo por extensión y tamaño, escribía bajo `public/models/uploads` y guardaba una URL pública. El renderizador usaba un cargador GLTF genérico, predescargaba numerosas animaciones y aproximaba la boca con oscilaciones. No era un runtime VRM completo ni una garantía de compatibilidad o privacidad.

La nueva configuración no incrusta ese editor ni descarga automáticamente los modelos históricos sin revisión. Los dos modelos de catálogo son geometría propia construida por código; no dependen de los modelos o animaciones anteriores. Los archivos y referencias históricos siguen conservados.

**Retirada física pendiente de autorización:** la revisión automática rechazó la acción combinada de archivar los cinco archivos públicos anteriores y CharacterStudio, por su posible efecto sobre enlaces y por no existir autorización expresa para esa retirada. No se ha ejecutado el traslado. Los archivos antiguos siguen públicos y el editor conserva su dirección directa. Se preparó y verificó el plan de `scripts/avatars/quarantine-legacy.mjs`, con copia previa restaurada e integridad por SHA-256, pero no se ejecutó `--apply`. La retirada requeriría aprobación expresa; conservaría los bytes en `backups/` y las fichas originales, y dejaría de servir las antiguas URL. El nuevo almacenamiento privado no depende de esa retirada.

## Funciones implementadas

- Catálogo local: docente geométrico, robot geométrico y sin avatar. Fondo claro/azul/oscuro, retrato/cuerpo completo, presentación 3D/estática y color del catálogo. El docente admite tono de piel y gafas; los dos modelos admiten expresión neutral/sonrisa y movimiento suave o desactivado.
- Modelos importados: GLB 2 autocontenido y VRM compatible con los límites del validador. Conservan materiales, texturas y pose; no se anuncia un editor de sus rasgos. El runtime VRM utiliza la expresión `aa` si existe durante la lectura. Los GLB importados no tienen reproducción de clips o morphs en esta entrega.
- Voz inicial por ficha: Navegador/Piper, voz del navegador y velocidad 0,75–1,5×. El usuario puede modificarla en el chat; abrir otro aplica los valores de su propia ficha. Las fichas históricas sin configuración nueva mantienen las preferencias personales anteriores. Si la voz elegida no existe en otro navegador, se usa una voz automática del mismo proveedor; no hay salto a Piper o a servicios cloud.
- Guardar/reabrir, revisión y publicación utilizan el mecanismo existente de versiones. Publicar otra ficha no altera el avatar o voz de conversaciones ya fijadas. Restaurar crea un borrador nuevo. Restaurar un legado sin presentación no hereda la presentación de una versión posterior.
- Historial: resumen y previsualización de la ficha elegida, con un único panel abierto, créditos y licencia. El profesorado autorizado y administración pueden revisar su procedencia; el alumnado recibe nombre y atribución, no la nota privada de procedencia o huella.
- Retirar un modelo elimina su selección nueva en otros asistentes, conservando bytes y referencias históricas. Una ficha que ya lo mantiene, o su restauración, puede seguir utilizándolo mientras los permisos sigan vigentes.

## Aislamiento y validación

La migración nueva `0013_avatar_assets.sql` añade `avatar_assets`: propietario, centro, bytes privados, huella, recursos estimados, procedencia, licencia y retirada. El trigger impide sobrescribir bytes, huella, propietario, centro, metadatos, procedencia y licencia, y prohíbe borrar la fila. No se edita una migración aplicada ni una versión antigua. El esquema tiene catorce migraciones y 41 tablas en esta instalación.

Las subidas nuevas no se escriben en `public`. `/api/upload/avatar` limita el cuerpo, exige docente/administrador aprobado, procedencia y licencia con confirmación. Las nuevas selecciones se limitan al catálogo propio y centro de la ficha. La aprobación del usuario se comprueba de nuevo tras validar el archivo. Las lecturas requieren sesión actual y aprobación del propietario del recurso.

`/api/avatar-assets/[id]` sirve bytes solo al propietario autorizado, a gestión de una ficha permitida o al alumnado con su versión publicada o un chat propio fijado a aquella versión. Conocer un UUID o pertenecer al mismo centro que otro docente no permite seleccionar o descargar su archivo. Administración no tiene una descarga directa general de catálogos ajenos: utiliza el ámbito de una ficha que pueda revisar. Los metadatos siguen el mismo control; nombre/licencia se muestran como créditos, y procedencia/huella se reservan a docentes o administración autorizados. Las respuestas son privadas y sin caché compartida.

Antes de almacenar se comprueban firma/longitud GLB 2, JSON hasta 1 MiB, un escenario, BIN autocontenido, vistas y accesores, índices, números finitos, jerarquías sin ciclos, recursos gráficos y formato VRM básico. Se rechazan URI externas o data URI, SVG, glTF con archivos separados, compresores remotos/Draco/KTX y extensiones fuera del subconjunto permitido. Las texturas deben tener firma raster válida antes de invocar Sharp y superar su decodificación acotada.

Límites principales: archivo 10 MiB; 100.000 triángulos totales/instancias; 128 llamadas de dibujo; 512 nodos; 32 materiales; ocho imágenes de hasta 2048×2048 y 16 millones de píxeles conjuntos; geometría expandida hasta 64 MiB; morphs hasta dos millones de vértices; ocho skins y 128 joints por skin. Las restricciones y física VRM tienen cupos y las dependencias circulares se rechazan. La estimación de texturas incluye RGBA/mipmaps, sin pretender medir toda la VRAM del navegador. El formato admitido es un subconjunto, no una certificación de cualquier GLB/VRM o de sus derechos legales.

El código del catálogo no comparte escenas mutables entre asistentes. Los modelos importados se cargan por bytes autorizados y se liberan al cerrar/cambiar la vista; no se precargan animaciones anteriores. La consulta de metadatos no carga el binario completo en memoria ni lo devuelve.

## Movimiento, accesibilidad y recursos

El servidor no dibuja avatares por alumno: renderiza cada navegador. La vista 3D se importa de forma diferida, usa DPR 1, sin sombras y sin controles que exijan arrastrar el lienzo. En pantallas menores de 1024 px, con movimiento reducido, sin WebGL o tras un fallo de modelo/contexto se utiliza SVG estático. En el chat móvil se mantiene el texto y no se muestra el panel lateral. La vista estática de un modelo importado es una figura genérica, no una miniatura de sus rasgos. Existe un botón Modo ligero.

La boca del catálogo y VRM acompaña el booleano de reproducción, se detiene en pausa/cancelación y no analiza amplitud ni produce visemas. No se afirma sincronización fonética precisa. La voz sigue pasando por la autorización del sprint S-E y por su propio control de cancelación; el avatar no introduce otro canal de audio o acceso a conversaciones ajenas.

## Copias y pruebas

Antes de migrar se creó la copia privada `backup-1792403108583-7374b628fe5a` y se restauró en un destino nuevo: 40 tablas y cinco archivos, sin sustituir la base de trabajo. La migración aplicada añade la tabla privada sin cambiar los recursos anteriores. Los nuevos binarios y licencias quedan cubiertos por PostgreSQL; los originales públicos anteriores siguen cubiertos por la copia del directorio de subidas.

- Pruebas unitarias: configuración/serialización, límites y ataques a GLB, texturas y referencias; reapertura con los cargadores GLTF y VRM reales; alternativa sin WebGL, reducción de movimiento, móvil, pérdida de contexto y sin avatar; valores de voz por ficha y cambio de chat.
- Banco `test:avatars:integration`: dos aplicaciones y base desechable, publicación real de dos configuraciones, aislamiento entre docentes del mismo centro y otros centros, alumno/borrador/histórico, retirada/restauración, inmutabilidad y revocación. Incluye la regresión de voz con Piper real; LLM/embeddings de este banco son simulados. La matriz funcional 1/5/10/20/25/30/50 no acredita capacidad GPU.
- Regresión de seguridad/RAG y compilación de producción; los ensayos no crean asistentes en producción ni modifican las fichas existentes.
- Operación: 31 comprobaciones superadas, incluida restauración de bytes, huella y licencia de un avatar privado, y conservación de su trigger. La simulación de adopción se hace en una base sintética anterior al almacenamiento privado; no se borra el diario de la instalación real.

La aceptación de FPS/memoria y usabilidad en equipos representativos del aula está pendiente; no se inventan medidas de rendimiento a partir de pruebas de jsdom o un cargador sin WebGL. La carga mixta RTX y las evaluaciones de voz/visión pendientes conservan su estado.

## Licencias y fuentes

[CharacterStudio, licencia del código](https://github.com/M3-org/CharacterStudio/blob/main/LICENSE); [three-vrm, runtime MIT](https://github.com/pixiv/three-vrm); [VRM 1](https://vrm.dev/en/vrm1/); [glTF 2, especificación](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html).

Se valoró MakeHuman como herramienta futura de creación, sin instalarlo: su [página oficial](https://static.makehumancommunity.org/about/license.html) distingue MakeHuman/AGPL, MPFB/GPL y activos básicos CC0. No se extrapola esa licencia a contenido de terceros. Se requerirían un flujo de exportación revisado y licencias por activo. La entrega actual usa el catálogo generado por código y modelos que el docente aporta con su procedencia; la licencia del runtime no autoriza automáticamente los modelos.

Validación automatizada final: 271 pruebas unitarias en 42 archivos, 98 comprobaciones de integración de avatares y voz, 371 de seguridad, 321 de RAG y 31 de operación, todas superadas. La matriz sintética no acredita rendimiento de 25 clientes ni FPS de sus dispositivos.

La compilación nativa de producción 0.1.30 y la comprobación HTTP autenticada superaron el acceso administrativo, guía, changelog, catálogo privado y formulario. Los tres motores locales respondieron y exigieron autorización; se reprodujo con Piper una respuesta propia previa sin guardar audio ni mensajes. Se verificó la conservación de los 240 asistentes y sus versiones, mensajes, corpus, vectores y permisos.

Revisión de interfaz en navegador: selección de robot, cuerpo completo, fondo oscuro y Piper, sin guardar una ficha de prueba en producción. La alternativa SVG se mostró correctamente, también con viewport de escritorio 1366×900; WebGL no estuvo disponible en el navegador de comprobación. Los cargadores GLTF/VRM se ensayaron por separado con modelos sintéticos reales; queda pendiente inspección visual 3D en un navegador compatible, además de las medidas en aula. Los cambios de formulario de prueba se descartaron.

Docker: imagen `mentoria-avatar-smoke:0.1.30` construida y ensayo `test:docker:smoke` superado. Se comprobaron versión, arranque no root, migraciones, diagnóstico protegido, OCR real, Piper real también sin red, validación GLB/VRM en Linux y montaje legado de solo lectura. La base y los contenedores sintéticos del ensayo se eliminaron; el editor y los cinco recursos públicos originales siguen conservados y accesibles, pendientes de autorización para archivarlos. La instalación nativa sigue funcionando en localhost:3301.
