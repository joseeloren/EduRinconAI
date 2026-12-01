# Guía ilustrada de MentorIA-FP

Entrega 0.1.40. La fuente sigue siendo `data/user-guide.json`: cada sección puede declarar capturas con identificador, alternativa textual, pie, versión capturada, dimensiones y SHA-256. Los cuatro JPEG originales están en `data/guide-images`, fuera de rutas públicas. Se muestran en asistentes, biblioteca/rúbricas, patrones/seguimiento y administración de centros/cursos. Son detalles de pantalla con datos enteramente ficticios, capturados sobre la interfaz 0.1.39, sin modificar imágenes ni datos de la instalación principal.

La página adapta la imagen al ancho, ofrece ampliación mediante enlace protegido e incluye pies y alternativas accesibles. Las imágenes se cargan sin diferirlas para incluirlas al imprimir/guardar PDF; se evita cortar cada figura entre páginas. El administrador ve cuatro y el docente tres; los alumnos y usuarios anónimos no reciben ninguna. Los enlaces administrativos tampoco sirven a docentes que conozcan el identificador.

La descarga HTML contiene imágenes incrustadas y estilos locales, sin scripts ni dependencias externas; permite consulta e impresión sin conexión. El Markdown anterior se conserva y también incorpora las imágenes como datos. Algunos lectores Markdown eliminan o no admiten estas imágenes: se recomienda HTML o la impresión web. Las copias descargadas conservan la información autorizada al descargarlas; la revocación posterior de sesión no retira archivos que el usuario ya guardó.

## Actualizar una captura

1. Revisar las funciones modificadas y sus pasos en `data/user-guide.json`. La versión visible de cada captura es su origen, no se cambia automáticamente al incrementar la aplicación.
2. Para ejemplos nuevos, iniciar `node scripts/guide/capture-fixture.mjs`: crea una base desechable `mentor_guide_*` en PostgreSQL local y un servidor de loopback con datos ficticios. Usa la compilación existente; no reconstruir `.next` mientras este servidor esté activo. Las credenciales aleatorias y URL quedan únicamente en `.local-inference/guide-capture.json`, fuera de Git; no copiarlas a la guía.
3. Capturar con el navegador únicamente datos sintéticos. Revisar legibilidad, contexto y ausencia de credenciales. Conservar los bytes JPEG originales en `data/guide-images` y actualizar los metadatos correspondientes en JSON. Las capturas no sustituyen las instrucciones ni acreditan resultados pedagógicos.
4. Terminar el fixture creando `.local-inference/guide-capture.stop`: cierra su proceso y elimina exclusivamente su base sintética y archivos temporales de control. No elimina las capturas registradas. Nunca sustituir su destino por la base principal.
5. Revisar visualmente las secciones, impresión y descargas por perfil; ejecutar pruebas, `guide:review`, `release:patch` y `version:check`. La revisión y la comprobación de versión verifican existencia y huella de cada archivo; una imagen alterada sin actualizar/revisar la fuente bloquea la entrega. Una huella correcta no prueba que una captura siga siendo editorialmente vigente.

No requiere migraciones SQL, cambios de asistentes ni acceso al servidor RTX.

## Validación de 0.1.40

- 15 pruebas de guía/exportación/API: perfiles, archivos autorizados, formatos, imágenes incrustadas e integridad; una captura alterada bloquea `version:check` en una copia de prueba.
- 73 comprobaciones HTTP/PostgreSQL de integración, incluidas 10 nuevas para capturas y descargas por perfil. Base sintética eliminada al finalizar. El fixture de captura también terminó y eliminó su base separada.
- TypeScript y compilación de producción correctos; continúan los avisos previos de Next/next-intl y de importación de la versión en analítica.
- En producción: acceso administrativo, guía/changelog 0.1.40, cuatro imágenes descargadas y comprobadas por SHA-256 y HTML/Markdown con imágenes incrustadas íntegras. Admisión e ingesta restauradas a su estado previo, sin cambiar la capacidad local de una ejecución.
- Navegador: las cuatro imágenes de la guía administrativa cargan con alternativas y pies; revisada la presentación y las reglas para mantener la figura unida al imprimir. No se generó ni se alteró un PDF existente.
- `version:check` comprueba manifiestos, guía revisada, historial y archivos de capturas sincronizados.
