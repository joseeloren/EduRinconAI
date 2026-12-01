# Geometría y vestuario de los cuatro GLB — 0.1.35

Se añaden copias privadas estáticas a partir de `glb-bind-pose-v1`. Los originales, los candidatos iniciales y todas las revisiones anteriores se conservan. No hay migración nueva ni incorporación/publicación automática de activos.

## Corrección explícita

La inspección de conectividad agrupa vértices coincidentes para identificar componentes completos, sin soldar ni simplificar el modelo. Las recetas están vinculadas al SHA-256 exacto y a conteos revisados: no son un filtro automático para avatares nuevos. Se excluyen de los índices de dibujo 64 componentes (26.498 triángulos) situados fuera del cuerpo junto al suelo. Los bytes de esa geometría siguen en el BIN de partida y las revisiones anteriores siguen siendo descargables.

| Archivo abreviado | Componentes excluidos | Triángulos excluidos | Triángulos visibles | Ajuste de vestuario |
|---|---:|---:|---:|---|
| 6005886-507813201 | 1 | 1.088 | 25.328 | 1.228 vértices de hombreras, descenso 0,105 m |
| 6391196-733603186 | 25 | 5.754 | 32.746 | Bajo del abrigo separado de las botas; holgura máxima 0,045 m, gradual hasta y=0,55 m |
| 7922806-88834158 | 34 | 17.408 | 23.814 | Sin recolocar prendas que ya estaban alineadas |
| 8238062-459527207 | 4 | 2.248 | 25.488 | 1.364 vértices de hombreras, descenso 0,078 m |

Las posiciones y los índices se añaden al final del BIN; el prefijo anterior permanece idéntico. Texturas, materiales, UV, pesos, jerarquía y matrices de piel mantienen sus referencias. No se generan animaciones ni morphs. Las revisiones intermedias `glb-wardrobe-v1` se conservan; la inspección trasera detectó intersección entre botas y abrigo, corregida en `glb-wardrobe-v2`. En los otros tres modelos ambas revisiones tienen los mismos bytes y comparten correctamente informe por huella.

## Revisión y operación

El administrador utiliza Avatares antiguos → Versión de la copia → `glb-wardrobe-v2` → Previsualizar copia revisada. Puede comparar revisiones históricas mediante el mismo selector y descargar exactamente la elegida. Cambiar de copia cierra la escena y reinicia la confirmación de permisos. Siguen pendientes licencia, responsable y centro antes de incorporar o publicar; la corrección geométrica no acredita derechos.

`node --import tsx scripts/avatars/repair-wardrobe.mjs` revisa sin escribir la base. Genera `.local-inference/glb-wardrobe-repair.json` y copias locales privadas de diagnóstico. `--apply` archiva nuevas revisiones inmutables. La repetición comprueba la misma huella sin duplicar ni sobrescribir. Se rechazan otra huella, otra topología, morphs/animaciones, formatos o prendas no compatibles. Cada candidato pasa el validador normal, la reapertura con GLTFLoader real y la comprobación de índices sin geometría en las zonas excluidas.

Copia previa `backup-1792483920123-8dbd5380c465`: restauración verificada en una base nueva con 44 tablas y cinco avatares físicos; la base temporal se eliminó.

La revisión es de pose estática frente/espalda. No certifica el ajuste en animaciones futuras, una retopología artística completa o derechos de uso. No se altera la capacidad de generación local ni se considera validada la RTX.

## Validación de la entrega

323 pruebas unitarias en 52 archivos, comprobación de tipos y compilación de producción completadas. Los ensayos nuevos reabren un GLB con el cargador real, verifican que se dibujan solo los índices previstos y que se ajustan las hombreras sin desplazar el cuerpo; también comprueban conservación binaria, determinismo y rechazo de huellas/topología/prendas incompatibles, desplazamientos excesivos, animaciones y morphs.

Las cuatro copias finales se abrieron con WebGL por delante y por detrás. En el segundo modelo se repitió la inspección tras separar el abrigo de las botas. Se registraron ocho capturas privadas `wardrobe-N-front.png` / `wardrobe-N-back.png` y sus SHA-256 en `data/legacy-avatar-visual-reviews.json`. Los 24 archivos de evidencia, históricos y nuevos, coinciden con las huellas registradas. Tres copias finales coinciden byte a byte con la primera revisión de vestuario ya inspeccionada; el segundo modelo tiene nueva huella y nuevas vistas. La captura adicional `.local-inference/wardrobe-final-status.png` acredita el visor y el informe de la compilación 0.1.35.

La aplicación se reinició en `localhost:3301`. Copia posterior `backup-1792484500137-a26dc3cc9c19`: restauración comprobada en destino nuevo con 44 tablas y cinco avatares físicos, en 58 segundos; base temporal eliminada. La ejecución repetida de `--apply` confirma las mismas huellas de `glb-wardrobe-v2` sin sobrescribir revisiones.

Las 139 comprobaciones de integración pasaron en una base sintética eliminada al finalizar. Incluyen aislamiento de usuarios/centros, descargas históricas exactas y protegidas, rechazo de revisiones ajenas, inmutabilidad de correcciones y revocación de acceso. Se verificaron además los 240 asistentes existentes con sus versiones, mensajes, corpus, vectores, permisos y publicación conservados. La matriz concurrente del ensayo es sintética y no acredita capacidad de la RTX.

La comprobación autenticada final confirmó guía e historial 0.1.35, cinco originales físicos y archivados coincidentes por SHA-256, cuatro copias finales y doce revisiones GLB anteriores descargables con huellas válidas, VRM previo intacto, dieciséis migraciones y ninguna incorporación automática. Los tres motores locales siguen protegidos y la lectura Piper de una respuesta propia existente funciona. `npm run version:check` confirma manifiestos, historial y guía sincronizados.
