# CharacterStudio y avatares anteriores privados — 0.1.31

Por petición expresa del usuario se conserva CharacterStudio y se descarta su archivo. No se eliminan ni mueven sus 1.189 archivos locales ni los cinco originales de avatares. No se modifican fichas, versiones ni mensajes existentes.

## Integración

El formulario ofrece Crear con CharacterStudio. El iframe y todos sus recursos se reescriben a una ruta Node con autenticación actual y rol aprobado de docente con centro o administrador. El alumnado y el acceso anónimo quedan excluidos. Cache-Control privado/no-store, CSP restringida al origen propio, frame-ancestors self, sin formularios ni conexiones externas. Los recursos binarios se sirven mediante streaming y rango único autorizado. Se valida raíz real y se rechazan escapes y enlaces simbólicos hacia fuera del directorio.

Los manifiestos que apuntaban al catálogo m3-org se resuelven al catálogo local conservado. Se aplica en la respuesta una sustitución mínima al bundle instalado para dirigir postMessage al origen exacto; el archivo original sigue intacto. No se recompila ni se descarga otro editor. Se conserva la licencia MIT del código; no se atribuye esa licencia a todos sus activos.

El padre solo acepta AVATAR_DOWNLOADED de la ventana del iframe abierto y del mismo origen. Solo admite ArrayBuffer GLB/VRM de hasta 100 MiB antes de compactación; el candidato debe quedar dentro de los 10 MiB habituales. No acepta URLs, descarga remota ni confirmación automática de licencias. La recepción prepara un File; el usuario completa procedencia/licencia y confirma derechos antes de llamar al endpoint privado existente. La exportación no publica asistentes ni modifica sus versiones.

La conversión local elimina extras redundantes y, en GLB, morphs/animaciones que no utiliza el renderizador de pose estática. Compacta vistas/accesores y elimina UV secundarios inconsistentes solo cuando no los usa ningún material. En VRM conserva extensiones y expresiones. No ejecuta decodificadores remotos, no relaja el validador ni certifica todos los exportadores. Los archivos grandes, con texturas excesivas u otros defectos requieren optimización/reexportación.

## Migración sin borrado

Se creó backup-1792406078255-f15e259d5548 y se restauró en un destino nuevo: 41 tablas y cinco archivos. La migración 0014, nueva y aditiva, crea avatar_legacy_imports y avatar_legacy_adoptions, con evidencia inmutable. Quince migraciones y 43 tablas en total. PostgreSQL contiene originales completos, SHA-256, propietario/centro históricos si existen, informe y candidato opcional. La copia PostgreSQL incluye estos datos.

scripts/avatars/migrate-legacy.mjs revisa sin cambios por defecto; --apply copia y verifica el original con SHA-256 calculado también en PostgreSQL. Repetir no duplica filas y rechaza originales modificados. No se inventan propietarios para ficheros huérfanos. Los registros anteriores de teacher_avatars se conservan intactos.

| Original | Bytes originales | Candidato GLB validado |
| --- | ---: | ---: |
| avatar-1784576005886-507813201.glb | 66844500 | 4492036 |
| avatar-1784576391196-733603186.glb | 71807952 | 5319756 |
| avatar-1784577922806-88834158.glb | 82808228 | 5826244 |
| avatar-1784578238062-459527207.glb | 68017984 | 4735460 |
| avatar-1784579001965-308530818.vrm | 46347916 | Sin candidato válido |

Los cuatro GLB no tenían propietario registrado ni licencia declarada: quedan archivados en privado con candidatos técnicamente válidos pero pendientes de revisión. El VRM pertenece a una cuenta antigua sin centro, declara Redistribution_Prohibited y falla el validador; se conserva sin habilitarlo para asistentes. La migración no interpreta ese texto como una autorización ni lo sustituye por CC0.

Las URL /models/uploads anteriores se interceptan también en formas codificadas y pasan a descargar el original privado bajo autorización. Administración puede revisar todos; un docente aprobado solo su original histórico y del centro vigente. El alumnado y otros docentes no reciben originales. Los archivos físicos permanecen; desplegar otro servidor estático que omita el middleware los volvería a exponer. No se soporta ese despliegue.

## Revisión administrativa

Solo administración ve Avatares antiguos en navegación y /admin/avatars. La lista omite bytes originales/candidatos. Permite descargar originales privados, revisar huella e informe y seleccionar responsable aprobado, centro, nombre, procedencia, licencia y evidencia de permiso. Una confirmación expresa es obligatoria; restricciones previas requieren autorización adicional documentada. El sistema registra la declaración, no certifica derechos legales. Un docente debe pertenecer al centro; sin centro solo se admite responsable administrador.

La incorporación crea un nuevo avatar privado con la huella del candidato revalidada y una evidencia de adopción inmutable. No cambia el propietario histórico del original, no publica nada y no duplica la incorporación al repetirla. El responsable elige la copia desde el formulario normal y guarda una versión nueva. Las consultas y el cambio se autorizan en servidor, con cuerpo acotado y origen comprobado.

## Pruebas y límites

Pruebas unitarias de puente de mensajes, ventana/origen, compactación, referencias externas, UV usados/no usados, VRM y confinamiento de rutas. Regresión de avatares/voz, acceso al editor, CSP/rangos, aislamiento de originales y adopción, inmutabilidad y restauración en destinos sintéticos. Resultados finales se registran al terminar la ejecución.

Pendientes: inspección visual 3D y exportación artesanal real en navegador con WebGL, calidad de todas las prendas/modelos del editor y rendimiento en aula. Los fixtures prueban el puente y el ciclo guardar/reabrir bajo permisos, sin afirmar que un navegador sin WebGL haya renderizado el editor. RTX conserva sus pendientes anteriores.

La inspección de navegador detectó que el enlace Embind/KTX instalado generaba funciones JavaScript y chocaba con la CSP. Se mantiene la prohibición de unsafe-eval: lib/avatars/ktx-csp.ts comprueba la huella exacta del archivo original y sustituye cuatro generadores por cierres estáticos únicamente en la respuesta autenticada. Los archivos libktx.js y libktx.wasm originales siguen intactos. La adaptación falla ante una versión distinta y no se aplica a código arbitrario. Una prueba inicializa el WASM real, crea una textura KTX sintética, lee ancho/alto/datos y la libera en un contexto con strings:false; se comprueba también el rechazo de new Function. No se ha ampliado la política CSP.

Validación registrada: 121 comprobaciones de integración avatares/voz/editor y archivos heredados; 371 de seguridad y RAG; 33 operativas con restauración e inmutabilidad. La copia posterior backup-1792406683883-762c2af660e3 se restauró en un destino aislado: 43 tablas y cinco archivos físicos. La comprobación autenticada de la instalación 0.1.31 verificó los cinco originales y cuatro candidatos, quince migraciones y SHA-256 de los originales de disco y PostgreSQL; los 240 asistentes y su corpus, mensajes y versiones permanecen conservados. La evaluación final de navegador, Docker y unidades se añade al cerrar la ejecución.

Prueba visual técnica completada en el navegador del administrador: apertura del editor protegido, catálogo local, selección de Anata/Male, personaje 3D visible y paso a Save your character. Se configuraron atlas opaco/transparente de 1024×1024, KTX Compression desactivado y exportación GLB. El formulario recibió Anon.glb, cerró el iframe y lo mostró como Archivo preparado y pendiente de validar. No se aceptó una licencia desconocida, no se subió el ejemplo al catálogo ni se creó/publicó un asistente. Al navegar a la revisión administrativa se descartó el File temporal. Los errores CSP anteriores conservados en el registro del navegador pertenecían al intento previo; no aparecieron errores nuevos de generación dinámica durante esta prueba.

Esta prueba acredita un recorrido de edición/recepción GLB, no todas las combinaciones de prendas, exportación VRM, reapertura visual de todos los candidatos ni rendimiento en aula. Estas validaciones amplias siguen pendientes. La guía conserva esa limitación general y los pasos de revisión obligatoria. La suite final contiene 284 pruebas en 46 archivos, todas superadas con dos trabajadores y plazo de 15 segundos para evitar falsos agotamientos mientras se compila. La migración se repitió con --apply: cinco originales, mismas huellas y sin duplicados.

Las rutas de archivos se reescriben sobre la petición original de Next antes de que Auth.js normalice su URL al origen público. Así conservan el origen interno utilizado por el router, también cuando Docker publica otro puerto. Las API Node continúan comprobando sesión, aprobación y ámbito. La reescritura no acepta destinos aportados por el usuario ni usa la cabecera Host para abrir conexiones. El ensayo Docker publica un puerto aleatorio distinto del 3301 interno para comprobar este caso.

Regresión de la reescritura completada: prueba rápida de Docker con el middleware final montado en solo lectura, puerto externo aleatorio, acceso anónimo bloqueado y docente autenticado, CSP, rango y KTX WASM real. La imagen definitiva se construye desde el código fuente y su ensayo final se ejecuta sin ese montaje. Se repitieron las 121 comprobaciones de integración tras la corrección; todas pasaron. Las variantes de rutas codificadas se probaron además contra un original real conservado: respuestas 404/401, sin bytes anónimos.

La imagen definitiva mentoria-studio-smoke:0.1.31 se construyó desde el código fuente y superó test:docker:smoke sin SMOKE_MIDDLEWARE_OVERRIDE: arranque no root, migraciones, acceso anónimo bloqueado y docente autenticado, CSP, rangos, KTX WASM con JavaScript dinámico prohibido, validación GLB/VRM, OCR y Piper también en un contenedor sin red. Se eliminaron las bases y contenedores sintéticos del ensayo. La aplicación nativa permanece disponible.

Durante verificaciones simultáneas con compilación/empaquetado hubo un fallo sintético en el reintento de ingesta y un agotamiento del plazo de arranque del servidor de pruebas. Se añadió diagnóstico de estado sin contenido privado y se amplió únicamente la espera de arranque de 40 a 120 intentos de 250 ms; no se cambiaron aserciones, plazos de API ni leases de ingesta. Se repite la regresión aislada y se registra a continuación su resultado; no se atribuyen esos fallos al código de avatares sin evidencia.

Cierre: la ejecución aislada de test:security:integration superó las 371 comprobaciones, incluidos el reintento parcial, la conservación de fragmentos y el RAG; su base sintética se eliminó. No se reprodujo el fallo de reintento y no se modificó código productivo de ingesta; se conserva el diagnóstico para investigar futuras incidencias sin atribuir una causa no demostrada. Resultados finales: 284 pruebas unitarias en 46 archivos, 121 comprobaciones de avatares/voz/editor, 371 de seguridad/ingesta/RAG, 33 operativas y ensayo Docker definitivo superados. Compilación nativa y Linux completadas.
