# Revisión de cuatro GLB conservados · 0.1.33

Se revisan las cuatro copias GLB privadas preparadas anteriormente. Los originales de disco y PostgreSQL, los candidatos iniciales y sus informes no se modifican ni se borran. Cada revisión `glb-base-review-v1` enlaza una copia idéntica del candidato existente en la tabla inmutable de correcciones; no se regeneran modelos ni se atribuyen permisos de uso. No hay migración de esquema nueva: siguen 16 migraciones y 44 tablas.

## Resultado técnico

| Fichero | Bytes originales | Bytes copia | Triángulos | Accesores comparados |
|---|---:|---:|---:|---:|
| avatar-1784576005886-507813201.glb | 66844500 | 4492036 | 26416 | 8 |
| avatar-1784576391196-733603186.glb | 71807952 | 5319756 | 38500 | 8 |
| avatar-1784577922806-88834158.glb | 82808228 | 5826244 | 41222 | 8 |
| avatar-1784578238062-459527207.glb | 68017984 | 4735460 | 27736 | 8 |

Cada GLB se ha validado con los límites existentes y reabierto con GLTFLoader real: un mesh con piel, tres texturas de 1024×1024 y una escena de tamaño finito. La comparación por bytes de los ocho accesores verifica atributos, índices y matrices de piel respecto al original compactado; se comparan también jerarquía, escenas, mallas, piel, materiales y declaraciones de texturas. Los PNG se decodifican con Sharp en la prueba sin interfaz, que no acredita render WebGL.

Se conservan las limitaciones de la conversión inicial: pose base, sin morphs faciales ni animaciones, extras de editor retirados y UV secundarios inválidos retirados solo cuando no los usa un material. No se declara que esta copia conserve animaciones del archivo original. El script falla si una copia válida cambia geometría, estructura o materiales; no acepta esas diferencias como una optimización.

## Inspección visual: cuatro modelos con incidencias

Los cuatro se han inspeccionado con WebGL desde la web administrativa, por delante y por detrás mediante giro real del visor. Cargan texturas y materiales, pero **ninguno queda visualmente aprobado**: los cuatro muestran brazos excesivamente alargados y componentes separados del cuerpo. Las capturas privadas son `.local-inference/glb-1-front.png` / `glb-1-back.png`, y equivalentes para 2, 3 y 4 en el orden de la tabla. No se han ocultado estos defectos ni modificado originales o candidatos para que parezcan corregidos.

La comparación confirma que los candidatos conservan las matrices de piel originales. En el primero, el producto de la transformación global de rightHand por su matriz inversa de enlace produce un desplazamiento X de aproximadamente −1,6433 m (leftHand +1,6433 m), coherente con la extensión visible. Los pesos suman aproximadamente 1 y los 16 pesos iniciales de morph son cero: el defecto no se explica por haber quitado una expresión activa. Es un indicio concreto de matrices de enlace incoherentes en la exportación, no un fallo de descarga de texturas. Queda pendiente corregir el skinning en nuevas copias, verificar la pose y repetir inspección visual; no se considera resuelto por pasar el validador de ficheros.

`data/legacy-avatar-visual-reviews.json` registra los cuatro hallazgos, fecha, huellas del original/candidato y huellas de las capturas. Se muestra solo en el catálogo administrativo y solo para la pareja exacta de huellas: una copia posterior diferente no hereda esta revisión. El panel destaca «Revisión visual: con incidencias»; estos metadatos no son licencia ni autorización de uso. La evidencia del render se mantiene privada; no se añade a las rutas públicas de modelos.

## Revisión privada

El modo de inspección ajusta la escala a la anchura y altura disponibles, añade giro y zoom mediante OrbitControls y restablece la cámara al cerrar y reabrir. Solo se activa en el visor administrativo; no cambia la configuración ni el encuadre guardados en chats. GLB no muestra el control aa; VRM lo conserva. El visor se carga bajo demanda, al cerrar se desmonta y un fallo WebGL mantiene disponibles informe y descarga.

La revisión no asigna responsable ni centro y no incorpora ni publica los activos. Los cuatro GLB siguen con licencia no acreditada; el administrador deberá registrar la procedencia y el permiso antes de una incorporación. Se mantienen los permisos por docente y centro del catálogo normal y la autorización administrativa del endpoint de descarga de revisiones.

## Operación y evidencia

`node --import tsx scripts/avatars/review-glb.mjs` revisa los cuatro candidatos sin escribir en la base. `--apply` inserta las revisiones sin sobrescribir ninguna existente, verifica originales físicos/archivados antes y después y comprueba huellas e informe del registro existente. El informe técnico privado se genera en `.local-inference/glb-review.json`.

Copia previa: `backup-1792430080864-c71d450844d1`, restaurada en base separada con 44 tablas y cinco originales físicos; destino de ensayo eliminado.

La aceptación amplia de rendimiento y usabilidad en equipos de aula y las pruebas RTX siguen pendientes de la disponibilidad del equipo.


## Comprobaciones de la entrega

- Compilación y tipado de producción; pruebas unitarias de integridad geométrica, materiales/jerarquía, carga diferida/liberación del visor, control aa exclusivo de VRM e informes visuales vinculados a huellas exactas.
- Repetición de `review-glb.mjs --apply` completada sin duplicar revisiones ni alterar candidatos iniciales. Originales físicos y PostgreSQL coinciden por SHA-256.
- La primera ejecución de integración se detuvo en el ensayo temporal de cancelación de voz, después de 59 comprobaciones; se conserva `.local-inference/glb-integration.log`. No se ha relajado la comprobación ni cambiado la voz para ocultar el fallo; se repite el ensayo aislado al terminar la compilación y las copias.

Pendiente técnico concreto: crear nuevas copias con matrices de piel coherentes, conservar estos originales y candidatos, y repetir la inspección antes de aprobar el aspecto. Continúan pendientes las licencias y la asignación de responsable/centro.


La entrega final supera 306 pruebas unitarias en 50 archivos y la compilación de producción. La copia posterior `backup-1792430464528-e7c82aa7989c` se ha restaurado en otra base con 44 tablas y cinco originales físicos; el destino temporal se ha eliminado. Las ocho capturas coinciden con las huellas registradas. En el visor final se han comprobado también giro y zoom; la evidencia de estado administrativo es `.local-inference/glb-review-status.png` y la de zoom `.local-inference/glb-zoom.png`.


La repetición aislada de integración termina correctamente: 135 comprobaciones, incluida la cancelación activa de voz que falló en el primer intento, sin cambios en voz ni en sus umbrales. Evidencia: `.local-inference/glb-integration-complete.log`. Los ensayos crean y eliminan sus bases sintéticas; no acreditan capacidad RTX. El diagnóstico visual con incidencias sigue pendiente de corrección aunque estas comprobaciones técnicas pasen.
