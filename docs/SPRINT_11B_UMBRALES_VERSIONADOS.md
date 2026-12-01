# T11-B: umbrales revisables por centro

Entrega 0.1.41. Administración puede calibrar los cinco criterios de percepción desde Indicadores educativos, en un panel separado de los filtros del informe. Cada centro dispone de revisiones inmutables con valores y motivo; la revisión cero es la configuración inicial común (medias ≤ 3, proporción de logro parcial/no ≥ 0,50). No se crean perfiles automáticamente en la instalación real.

Las medias admiten 1–5 en pasos de 0,1. La proporción de logro admite 0,05–0,95 en pasos de 0,05 y excluye las respuestas «no puedo valorar» del denominador. Estos límites delimitan el control técnico y no constituyen validación metodológica. El mínimo de cinco participantes, las supresiones de categorías pequeñas, los instrumentos y las publicaciones mensuales permanecen fuera de este control.

Los cambios afectan a la evaluación actual de las cohortes ya publicadas del centro. No recalculan los agregados ni atribuyen mejoras: una señal que deja de activarse por cambiar el umbral no demuestra aprendizaje ni eficacia. Si tiene decisiones anteriores sigue visible como seguimiento no activo. Sin historial previo, una regla no activa no permite iniciar decisiones ficticias.

Cada decisión conserva la referencia al perfil y una copia de sus cinco valores. Las decisiones anteriores a esta migración reciben los valores exactos que usaba el código de 0.1.39/0.1.40, con origen revisión cero; sus identificadores, notas, estados y fechas se conservan. Cuando cambia el criterio se muestra evaluación pendiente bajo la revisión nueva; las decisiones originales mantienen su propia revisión de criterio. No se mezclan estados de revisiones distintas.

Los perfiles solo pueden escribirse por administración aprobada. Los docentes leen únicamente su centro y sus asistentes/cohortes autorizados; los alumnos no acceden. Motivos de calibración visibles para docentes del centro: no introducir nombres ni datos personales. Los bloqueos sobre el centro serializan cambios de criterio con decisiones. Un formulario con perfil o revisión antiguos recibe conflicto y exige recarga. Copiar valores iniciales o históricos solo rellena el formulario: guardar crea otra revisión con motivo.

La migración nueva `0018_pattern_thresholds.sql` añade una tabla y dos columnas al historial de intervenciones. Se aplica con `db:migrate`, sin reescribir migraciones anteriores ni fichas/versiones, conversaciones, documentos o vectores. Perfiles y decisiones quedan incluidos en las copias privadas y protegidos contra UPDATE/DELETE. La interfaz muestra las últimas 50 revisiones por centro; las anteriores se conservan en base. La selección inicial ofrece hasta 500 centros.

T11 sigue pendiente de contraste humano, calibración y documentación de falsos positivos en el piloto, cinco patrones reales por familia/conjunto y diseño autorizado de reglas de repetición/reformulación. No se analizan conversaciones ni se infiere abandono por inactividad. La validación RTX sigue pendiente de acceso al servidor.

## Pruebas y operación

- 366 pruebas unitarias en 61 archivos y dos pruebas posteriores del nuevo formulario (restauración sin guardado automático y separación al cambiar de centro). Repetidas las cuatro pruebas del formulario de seguimiento para verificar el identificador del criterio visualizado; 17 comprobaciones focalizadas de guía/API/formulario también correctas.
- Compilación final de producción y TypeScript correctos, con los avisos previos de Next/next-intl e importación de versión en analítica.
- `test:analytics:integration`: 91 comprobaciones HTTP/PostgreSQL finales sobre una base sintética eliminada al terminar, incluyendo 17 nuevas de criterios y la nueva captura administrativa. Se validan límites, permisos, revisión concurrente, criterio obsoleto, conservación de historial, restauración y ausencia de cambios en publicaciones.
- La captura del panel y la nueva imagen de seguimiento se obtuvieron sobre un entorno sintético de preparación de esta entrega, compilado sobre la base 0.1.40; se indica expresamente en sus pies. La imagen anterior de seguimiento se conserva en `data/guide-images/patrones-v039.jpg`, fuera de rutas públicas. El fixture de captura terminó y eliminó su base independiente.
- En producción: 19 migraciones y 49 tablas (incluida la de control), criterios iniciales sin perfiles ni decisiones ficticias, 240 asistentes y 791 versiones conservados. Verificadas también las huellas previas de mensajes, corpus, vectores, permisos y publicación. Guía, changelog y cinco capturas administrativas comprobadas por SHA-256; exportaciones HTML/Markdown íntegras y capturas cargadas en navegador.
- Admisión e ingesta restauradas a su estado previo y capacidad local de una ejecución; no se declara capacidad RTX.
- Copia previa `backup-1792501534996-a51adf3bd56d`: restauración correcta en un destino separado, 48 tablas y cinco avatares; destino eliminado.
- Copia final 0.1.41 `backup-1792502488379-3a492e168d59`: restauración verificada de 49 tablas y cinco avatares en una base nueva; destino temporal eliminado. La base existente no se sobrescribió.
- `version:check` final: manifiestos, historial, guía revisada y huellas de sus capturas sincronizados en 0.1.41.
