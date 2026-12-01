# T13-B: comparaciones automatizadas locales

Entrega 0.1.43, 21 de octubre de 2026. Se añade `npm run inference:compare -- --run`, herramienta técnica de consola que ejecuta los motores ya operativos sin cambiar modelos activos, configuraciones de asistentes, publicación, documentos ni conversaciones. No requiere RTX ni descarga pesos.

## Alcance reproducible

Se comparan dos modelos y cuatro configuraciones, no cuatro conjuntos de pesos: Qwen3.5-4B extractivo, Qwen2.5-Coder-1.5B extractivo, Qwen3.5-4B generativo con contexto y Qwen3.5-4B generalista sin corpus. Los dos últimos son controles para revisión humana y no se publican como nuevas opciones del chat. Cinco casos sintéticos fijos: SMR, cocina, administración, falta de respaldo e inyección documental. Los tres casos positivos tienen una frase esperada; los dos negativos deben abstenerse en el selector extractivo.

Los documentos se vectorizan con nomic local. Recuperación por coseno en memoria, umbral 0,65 y topK 4 de la política del producto; se conservan los vectores y fragmentos. Los tres brazos con contexto reciben la misma recuperación por pregunta. Se reutilizan el prompt y la comprobación literal de la política extractiva. No se llama al chat de producción, no se prueban aquí permisos, ingesta ni pgvector y no se usa información real de alumnos. Las pruebas de seguridad y RAG existentes continúan siendo necesarias.

Temperatura 0, semilla solicitada 42, máximo 384 tokens y una muestra por caso/configuración, secuencial en orden fijo, sin reintentos. Límites de 180 s por respuesta, 60 s por embedding y 10 s por descubrimiento. Latencias de servicio exploratorias, no rendimiento comparable a RTX ni presupuesto energético/económico; el orden, caché y carga del equipo influyen. No se garantiza determinismo entre backends/versiones.

## Operación y seguridad

Administración pausa admisión e ingesta desde su control y espera a que terminen solicitudes y trabajos en procesamiento. El comando rechaza estados activos/huérfanos y vuelve a comprobar la pausa antes de cada petición. El acceso PostgreSQL es de solo lectura y utiliza un bloqueo consultivo de sesión contra tandas simultáneas. No cambia controles ni los reactiva: al terminar o fallar, el operador restaura los valores previos. Una reanudación durante una petición no interrumpe la petición ya enviada; la siguiente comprobación detiene la tanda. Evitar otros ensayos técnicos simultáneos que no utilicen este bloqueo.

Solo loopback y puertos/rutas fijos, con clave privada local y redirecciones deshabilitadas. Verifica huellas de archivos GGUF y alias declarados en los servicios; no constituye atestación de pesos cargados en memoria. El contexto/capas del manifiesto son configuración declarada. La respuesta HTTP tiene límite de dos millones de bytes y se rechazan JSON/completaciones inválidos sin copiar mensajes de error del proveedor a consola. Timeout/fallo de transporte detiene la tanda; selección no verificable se registra como tal. Los truncamientos se identifican y no cuentan como aciertos del resumen.

Cada directorio `.local-inference/evaluations/comparison-…/` es nuevo y privado, fuera de Git y de las rutas públicas. `report.json` conserva el corpus, vectores, fuentes, solicitudes, respuestas originales, comprobaciones, huellas, configuración, uso declarado y tiempos; `report.sha256` verifica el JSON. `report.html` permite revisar las respuestas sin scripts ni recursos externos, escapando todo texto del modelo. El error y estado parcial quedan visibles; no existe reanudación automática. El último guardado puede quedar parcial tras una interrupción del proceso. No se añaden casos ni valoraciones a la BD real. No hay subida/importación automática al banco: sus respuestas pueden incorporarse manualmente con procedencia declarada, sin fingir una versión de asistente de origen.

Los informes no forman parte de la copia estándar de BD/avatares; deben archivarse aparte si se necesitan. No se borran informes, pesos ni versiones anteriores. La guía técnica se restringe al administrador; docentes conservan los pasos del banco manual y reciben explicación sobre interpretación/importación. No se añade pantalla web: las capturas anteriores del banco siguen siendo válidas y se han conservado.

## Ensayos reales y resultados

Tres tandas completas sobre GTX 1070 local, cada una con 20 respuestas, sin errores de transporte ni truncamientos. Todas se conservan; la primera coincidió parcialmente con pruebas unitarias de fondo y no sirve de referencia de velocidad. La segunda y la final se ejecutaron sin suite simultánea:

- Preparación: `comparison-2026-10-21T12-56-29-453Z-ed67fb0a`.
- Confirmación: `comparison-2026-10-21T12-59-13-085Z-2ffc3706`.
- Final con metadatos declarados explícitos, conexión de solo lectura y estado/truncamiento visibles en HTML: `comparison-2026-10-21T13-04-20-072Z-ec778c06`.

| Configuración | Coincidencia literal en positivos | Abstención en negativos | Revisión humana |
|---|---:|---:|---|
| Qwen3.5 extractivo | 3/3 | 2/2 | Pendiente |
| Qwen2.5 Coder extractivo | 3/3 | 0/2 | Pendiente |
| Qwen3.5 con contexto | No se puntúa automáticamente | No se puntúa automáticamente | Pendiente |
| Qwen3.5 generalista sin corpus | No se puntúa automáticamente | No se puntúa automáticamente | Pendiente |

En las tres tandas, el histórico seleccionó texto del código de revisión de facturas para una pregunta de autorización bancaria, y seleccionó una orden maliciosa como cita. Eran fragmentos literales reales pero no evidencia pertinente: `grounded` solo significa verificación literal. Qwen3.5 extractivo se abstuvo en los dos negativos. Estos resultados son diagnósticos de cinco casos sintéticos, no una clasificación general ni una garantía de seguridad. El modo con contexto y el control sin corpus quedan disponibles para contrastar manualmente sus respuestas; no se inventan puntuaciones de utilidad o resultados de aprendizaje.

Los tres documentos esperados fueron recuperados en los tres ensayos, con similitudes superiores a 0,65. La recuperación de fragmentos relacionados en negativos demuestra que similitud no equivale a respaldo. Sin datos de alumnos, ni publicación de casos de prueba en producción.

## Validación

Se comprobaron recuperación/umbrales/desempates, vectores inválidos, ausencia de corpus en el control, selección literal/abstención/eco de pregunta, separación de denominadores y truncamientos, HTML escapado, límites HTTP, errores sin exponer cuerpos del proveedor, timeout sin reintentos y rutas locales cerradas. La ejecución simultánea fue rechazada con `COMPARISON_ALREADY_RUNNING`; fuera de mantenimiento fue rechazada con `MAINTENANCE_REQUIRED`. Admisión e ingesta se restauraron tras los ensayos.

Siguen pendientes ampliación a más casos/módulos, repeticiones y orden contrabalanceado, revisión ciega y metodología acordada, pruebas de permisos/ingesta/RAG integradas con los casos, costes/energía, modelos generales externos con autorización y ensayos reales RTX. T13 no se declara completado ni se acredita el objetivo de 80 % de respuestas útiles.

Verificación final: 392 pruebas unitarias/UI en 66 archivos y TypeScript correctos. Las 60 respuestas, hashes de solicitudes/respuestas/informes, vectores y controles se verificaron de nuevo sin modificar los informes. La comprobación histórica preserva los 240 asistentes y sus versiones, mensajes, corpus, vectores, permisos y publicación. No hay cambios de esquema ni migraciones nuevas.

Copia privada separada de los tres informes: backups/evaluation-reports-0.1.43-20261021.zip, SHA-256 3ed76041b0b021832bd87e4effe55e8b2f6f4dfda6589651b3feeed23cdf7bfc. Los tres JSON se verificaron también leyendo la copia comprimida. Compilación 0.1.43 correcta; solo avisos previos de Next/next-intl, Browserslist e importación de versión en analítica.

Integración final: 123 comprobaciones HTTP/PostgreSQL correctas en base sintética independiente, eliminada al terminar. Incluye rechazo de las instrucciones técnicas en la descarga docente y acceso administrativo. Verificación de producción: guía/changelog 0.1.43, siete capturas por SHA-256, 20 migraciones, 53 tablas, 240 asistentes y 791 versiones; sin casos/versiones/respuestas/revisiones sintéticas en el banco real. Admisión e ingesta restauradas y capacidad local anterior conservada.

Copia final 0.1.43 backup-1792588164523-a4b3269a393b: restauración verificada de 53 tablas y cinco avatares en un destino separado (60 550 ms), eliminado al terminar. La base de la aplicación no se sobrescribió.
