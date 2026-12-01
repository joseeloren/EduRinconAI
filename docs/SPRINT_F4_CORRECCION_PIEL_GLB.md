# Corrección de pose base GLB · 0.1.34

Se reconstruyen las matrices inversas de enlace de los cuatro GLB que en 0.1.33 presentaban brazos alargados. Se crean revisiones `glb-bind-pose-v1` adicionales e inmutables. Los cinco originales físicos, sus archivos PostgreSQL, los cuatro candidatos iniciales, sus revisiones técnicas y el VRM revisado permanecen íntegros. No hay migración nueva: 16 migraciones y 44 tablas.

## Corrección limitada y reproducible

Para que la pose almacenada de los huesos represente la pose base de la malla, se calcula `inverseBind = inverse(jointWorld) * meshWorld`. El producto `inverse(meshWorld) * jointWorld * inverseBind` queda próximo a identidad; el residuo máximo observado baja de 2,042 a aproximadamente 2,54e-9. Se rechazan transformaciones singulares, escenas solapadas y pieles compartidas entre mallas con transformaciones globales distintas. No se aplica automáticamente a VRM, morphs ni animaciones; no es retargeting ni una corrección general de exportaciones CharacterStudio.

Las matrices nuevas se añaden al BIN y se cambia la referencia de cada piel. El BIN anterior se conserva como prefijo byte a byte, incluidas geometría, índices, normales, pesos, matrices anteriores y texturas. Se mantienen jerarquía y materiales. Las matrices antiguas quedan sin usar en la nueva copia; los registros anteriores continúan siendo inmutables y seleccionables.

| Archivo | Vértices comprobados | Error máximo de pose | Bytes nueva copia |
|---|---:|---:|---:|
| avatar-1784576005886-507813201.glb | 18517 | 8.24e-08 | 4495672 |
| avatar-1784576391196-733603186.glb | 35446 | 8.13e-08 | 5323392 |
| avatar-1784577922806-88834158.glb | 33417 | 8.08e-08 | 5829880 |
| avatar-1784578238062-459527207.glb | 23301 | 8.08e-08 | 4739096 |

El script reabre las cuatro copias con GLTFLoader real y comprueba cada vértice transformado contra su posición base. Se revisaron también frente y espalda con WebGL, usando el visor habitual antes de publicar la versión de aplicación: el alargamiento desaparece. Las capturas privadas son `.local-inference/bind-1-front.png` / `bind-1-back.png`, y equivalentes para 2, 3 y 4 en el orden de la tabla. `data/legacy-avatar-visual-reviews.json` conserva los cuatro informes anteriores y añade cuatro nuevos ligados a las huellas nuevas, con las huellas de estas ocho capturas.

## Observaciones conservadas

Persisten pequeñas piezas separadas y ajustes de vestuario que ya forman parte de la geometría de origen. No se borran ni se rediseñan triángulos para ocultarlos. Las copias están corregidas con observaciones y siguen siendo estáticas, sin morphs ni animaciones. La revisión no acredita licencia, responsable o centro y no incorpora ni publica activos automáticamente. La corrección artística restante y los permisos requieren revisión separada.

## Comparación histórica y permisos

En Avatares antiguos, «Versión de la copia» permite elegir una revisión válida. Cambian simultáneamente la huella, el informe y la descarga/previsualización privada. Cambiar de revisión cierra y libera la escena y restablece el formulario de incorporación y su confirmación de permisos. El formulario envía la revisión exacta elegida; el servidor comprueba de nuevo el original al que pertenece, la huella, el fichero y la autorización.

La descarga histórica utiliza `?revision=<UUID>` y exige administración aprobada, igual que la descarga de la última copia. Una revisión de otro original y un identificador inválido se rechazan. Los informes visuales se calculan por original y SHA de cada revisión, no por el último estado de la ficha. Las versiones antiguas mantienen «Con incidencias» y las corregidas «Corregida con observaciones».

## Operación

`node --import tsx scripts/avatars/repair-glb.mjs` genera un informe privado en `.local-inference/glb-bind-repair.json` sin escribir la base. Tras copia verificada, `--apply` archiva las cuatro correcciones de forma idempotente. Se verifica el original físico contra PostgreSQL antes y después, se comprueba la integridad del candidato inicial y se rechaza una revisión existente con huella distinta. El proceso se ejecutó dos veces con aplicación sin duplicar registros.

Copia previa `backup-1792431947048-b9bf9c361f20`: restaurada en una base nueva con 44 tablas y cinco originales físicos; destino temporal eliminado. Nunca se sobrescribe la instalación al ensayar una restauración.

## Validación

317 pruebas unitarias en 51 archivos. Incluyen desplazamiento de piel reproducido y corregido con el cargador real, transformaciones distintas de malla/hueso, rotación/escala, conservación binaria, idempotencia y rechazo de contextos incompatibles; cambio de revisión, descarga/informe exactos y retirada de una confirmación de permiso al cambiar la copia.

Comprobación de tipos y compilación de producción completadas. Las 139 comprobaciones de integración pasaron en una base sintética que se eliminó al terminar; incluyen descarga de una revisión histórica exacta, rechazo de una revisión de otro original, rechazo de identificadores inválidos y denegación a docentes. La matriz concurrente sintética no acredita capacidad real de GPU.

Copia posterior `backup-1792432592116-e001f1a2a9df`: restaurada en destino separado con 44 tablas y cinco originales físicos en 59,5 segundos; base temporal eliminada. La aplicación se reinició en `localhost:3301` con 0.1.34. Se compararon la revisión anterior y la corregida en el visor WebGL de esta compilación; cambiar de revisión cierra la escena y actualiza informe y descarga. Captura adicional privada: `.local-inference/bind-final-status.png`.

Verificación autenticada de la instalación: guía e historial 0.1.34, acceso privado, nueve correcciones conservadas (ocho GLB y una VRM), huellas de los cinco originales, descargas de ambas revisiones de cada GLB y ninguna incorporación automática. Se conservaron las dieciséis migraciones y se verificaron 240 asistentes con sus versiones, mensajes, corpus, vectores, permisos y publicación. Los tres motores locales protegidos y la lectura Piper de una respuesta propia existente funcionan; la admisión local sigue limitada a una generación. `npm run version:check` confirma manifiestos, historial y guía sincronizados.

Siguen pendientes la limpieza artística de los elementos de origen, la acreditación de licencias/propietarios/centros y la aceptación amplia en aula. El trabajo RTX continúa pendiente del acceso remoto; no se declara validada su capacidad.
