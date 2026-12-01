# Avatar seleccionado y alternativa ligera · 0.1.54

El fallo se reprodujo en la edición de Hardware básico: la ficha tenía guardado `legacy-profe`, pero, al activarse la alternativa ligera, el componente dibujaba el mismo docente SVG para todos los GLB del catálogo anterior. La selección y las versiones estaban conservadas; el problema era la sustitución visual.

La vista ligera utiliza ahora ocho PNG distintos, renderizados sin navegador a partir de la geometría y materiales de los GLB originales. `scripts/avatars/render-catalogue-posters.mjs` genera los carteles mediante rasterización CPU, sin descargar recursos ni modificar los modelos. El manifiesto de `public/models/posters/` registra las huellas de originales e imágenes. Son vistas de cuerpo completo sin animación; iluminación, transparencias y encuadre pueden diferir del visor WebGL. No son imágenes generadas por IA.

El visor identifica el modelo por su nombre. En pantallas pequeñas comienza en modo ligero, pero permite activar 3D si hay WebGL; conserva la reducción de movimiento. Cambiar modelo o acceso autorizado reinicia el lienzo, y la carga importada descarta la escena anterior. Sin una URL autorizada de un modelo privado no se monta otro personaje como sustituto. No se generan miniaturas de archivos privados: en modo ligero se muestran su identificación y un aviso.

Los originales, configuraciones y conversaciones anteriores permanecen intactos. Un chat existente conserva su versión; guardar una elección nueva requiere abrir otro chat y, para alumnado, publicar la nueva versión. No hay migraciones SQL ni reasignación masiva de asistentes.

Validación local: TypeScript sin errores y 80 pruebas de avatares correctas, incluidas las ocho imágenes/huellas, cambio de selección sin WebGL, activación manual en pantalla pequeña, recuperación al cambiar tras un fallo, archivo privado sin acceso y serialización de la configuración. La inspección del navegador valida la alternativa ligera; no acredita animación ni sincronización bucal en WebGL.

En Isard se compiló la imagen 0.1.54 sin red, reutilizando las dependencias existentes. Las 156 comprobaciones de integración de avatares/voz/RAG y permisos pasaron en una base temporal que se eliminó al terminar. No se cambiaron las asignaciones de avatares ni las versiones de asistentes de producción.

Comprobación visual final en producción mediante el dominio largo de Isard: Astronauta y Robot Expresivo mostraron sus imágenes respectivas al cambiar el selector. Se restauró Profesor Base en el formulario sin guardar cambios, manteniendo la versión 6 existente del asistente. Captura privada: `.local-inference/avatar-display/astronauta-produccion.png`. El dominio corto devolvió timeout desde Windows en esta comprobación, mientras la aplicación y sus certificados respondían por resolución local dentro de Isard; no se alteraron DNS ni certificados.
