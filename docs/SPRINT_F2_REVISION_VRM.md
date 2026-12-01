# Revisión técnica del VRM conservado · 0.1.32

El original `avatar-1784579001965-308530818.vrm` sigue íntegro tanto en disco como en el archivo privado PostgreSQL. No se borran ni cambian las cinco importaciones, los cuatro candidatos GLB anteriores, sus propietarios históricos ni las fichas de asistentes. CharacterStudio se conserva.

## Diagnóstico y corrección

El VRM 0 emplea 32 accesores dispersos para 16 morphs POSITION/NORMAL. El validador anterior solo admitía accesores densos; además, el compactador no incluía las vistas de índices y valores dispersos al reconstruir el BIN. No era una diferencia en el número de vértices. Se corrige la recolección y remapeo de esas vistas y se incorpora decodificación limitada: base existente o ceros, sustituciones dispersas con índices enteros, estrictamente crecientes y dentro del rango, tipos uint8/16/32, offsets alineados, vistas completas sin stride/target disperso y valores finitos. Se conserva el presupuesto de 64 MiB expandido, cobrado antes de cada asignación. El análisis de índices de triángulos usa también los valores decodificados; no se eluden las verificaciones para ficheros dispersos.

La copia mantiene todos los accesores, triángulos, atributos, matrices de piel y deltas de expresiones. Solo se estrechan de uint32 a uint16 las vistas de índices exclusivas que cumplen los límites, sin cambiar valores. Las texturas se convierten a PNG de hasta 512 px; esto reduce detalle visual y es necesario para mantener el límite de 10 MiB. No se relajan los límites. Se corrige `firstPersonBone` de 44 (dedo de la mano izquierda) a 52 (cabeza declarada en el humanoide). Se conservan el resto de metadatos VRM, las 16 vinculaciones de expresiones y la licencia.

| Evidencia | Original | Copia revisada |
|---|---|---|
| Bytes | 46.347.916 | 9.251.960 |
| SHA-256 | 24ad1f8187dce5ad75b92432e04cba5bf5fa0c1007c02495e3a8427ed09bdd52 | 1ac24e640d9ec2d481a1c6a96a19a9282cc7af63115ac14fd2e0c312f0b7d4bc |
| Triángulos | 44.352 | 44.352 |
| Expresiones | 16 | 16 |
| Geometría expandida validada | — | 18.869.752 bytes |

## Archivo, permisos y operación

La migración nueva `0015_avatar_legacy_corrections.sql` añade una tabla con bytes limitados a 10 MiB, huella calculada en PostgreSQL, informe, revisión única por original y un disparador que impide editar o borrar la evidencia. No se modifica la migración 0014 ni su informe inicial de rechazo. Instalación actual: 16 migraciones y 44 tablas.

`node --import tsx scripts/avatars/review-vrm.mjs` revisa sin escribir en la base. `--apply` inserta la revisión `vrm-sparse-v1` una vez, verifica su huella y falla si una revisión existente difiere. Compara los originales de disco y base antes y después, así como los 39 accesores decodificados sin pérdida. Se ha ejecutado dos veces con `--apply`: una inserción y una repetición idempotente.

En `/es/admin/avatars`, las revisiones se muestran aparte del informe histórico, sin devolver binarios en el listado. Solo administración aprobada puede descargar o previsualizar la copia; la prueba de boca usa el visor normal y no crea un activo ni publica un asistente. La incorporación posterior identifica explícitamente la revisión elegida, comprueba pertenencia al original y vuelve a validar la copia y su huella. Su identidad y SHA quedan en la procedencia inmutable del activo. Los permisos docentes y de centro del catálogo normal siguen aplicándose.

La licencia original continúa siendo `Redistribution_Prohibited`. No se declara CC0, no se inventa una autorización y no se incorpora ni publica automáticamente el VRM. El permiso adicional, el responsable aprobado y el centro siguen pendientes de revisión administrativa. La validación técnica no resuelve ese pendiente.

## Validación

- 300 pruebas unitarias en 47 archivos: incluyen dispersión sobre ceros/base, conservación y compactación, reducción de índices, duplicados/desorden/rango, vistas truncadas, alineación, tipos (incluidos números enviados como texto), NaN y límites existentes.
- Script sobre el VRM real: 39 accesores comparados, metadatos y vinculaciones sin cambios, reapertura con GLTFLoader/VRMLoaderPlugin reales y aplicación de las 16 expresiones; Sharp decodifica las texturas en el ensayo sin interfaz. Este ensayo no acredita rendimiento ni apariencia WebGL.
- 135 comprobaciones de integración: autorización entre docentes/centros, descarga administrativa, listado sin binarios, selección explícita de revisión, incorporación auditada, huella falsa rechazada y original/rechazo inicial intactos; además de voz, cola e historial previos en destinos sintéticos. La matriz sintética no acredita capacidad RTX.
- 35 comprobaciones operativas: migración idempotente, restauración de correcciones e informe y rechazo de modificación/borrado tras restaurar, además de las garantías anteriores.
- Copia previa `backup-1792429167412-8c8fea173ab7`: restaurada en una base nueva con 43 tablas y cinco ficheros; destino temporal eliminado. No se sobrescribe la instalación.

- Prueba web real con sesión administradora: previsualización WebGL del VRM conservando pose base y materiales; control aa activado y devuelto a reposo, sin incorporar ni publicar. Evidencia privada: `.local-inference/vrm-preview.png`. La reducción a 512 px limita el detalle de texturas.
- Copia posterior `backup-1792429632930-cff844ac15a4`: restaurada en base nueva con 44 tablas y cinco originales físicos; el destino de ensayo se eliminó. Las pruebas operativas verifican la copia e inmutabilidad de la revisión añadida.
- Acceso administrativo, guía y changelog 0.1.32, 16 migraciones y huellas originales/revisión verificados en la instalación; 240 asistentes con versiones, mensajes, RAG y publicación conservados.

Pendientes de aceptación general: calidad visual y rendimiento en equipos del aula, matriz amplia de exportaciones CharacterStudio y validación RTX cuando el equipo sea accesible.
