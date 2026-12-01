# Ampliación del plan: aula concurrente, analítica y experiencia multimodal

Diagnóstico inicial: 16/10/2026, código 0.1.19. Actualización: 16/10/2026. S-0 ejecutado sobre 0.1.23 para la entrega 0.1.24. Requisitos expresos de Jose. Este documento distingue entregas técnicas registradas y trabajo pendiente; los criterios de aceptación futuros no acreditan implementación. Complementa PLAN_IMPLEMENTACION_MENTORIA_FP.md y actualiza sus prioridades para estas peticiones.

Jose ha confirmado que el servidor previsto dispone de una RTX PRO 6000 de 96 GB y que podría disponer de más tarjetas en máquinas diferentes. Eligió actualizar primero el plan. Posteriormente solicitó ejecutar S-0 en la GTX 1070; S-A se entrega en 0.1.25 y S-B en 0.1.26; S-C entrega controles técnicos en 0.1.27; su aceptación real en RTX sigue pendiente. S-D entrega OCR local seguro y adaptador visual en 0.1.28; S-E entrega voz local seleccionable en 0.1.29; la evaluación con oyentes, un modelo visual real y la carga mixta RTX siguen pendientes, junto a la aceptación de S-F, que entrega configuración técnica en 0.1.30. El inventario funcional siguiente actualiza satisfacción (S-A) e indicadores mensuales/nubes protegidas (S-B); los ejemplos curriculares añadidos posteriormente no acreditan encuesta, analítica ni capacidad concurrente.

## Estado comprobado

| Requisito | Estado actual | Evidencia y brecha |
|---|---|---|
| 20–25 alumnos concurrentes | Sin capacidad validada | El perfil de pruebas actualizado usa GTX 1070, Qwen3.5-4B y llama.cpp con una generación por motor; conserva Qwen Coder 1.5B en CPU para históricos. Hay admisión global PostgreSQL, cuota por usuario y ruta, drenaje y pruebas funcionales con motor simulado. No hay ensayo real de 25 generaciones en RTX ni objetivos medidos. |
| Indicadores y estadísticas | S-B: entrega técnica 0.1.26 | Paneles mensuales de cohortes autorizadas, eventos/denominadores, gráficos, filtros y JSON con diccionario; publicación única de meses UTC cerrados. No hay conteo global de alumnos entre cohortes ni datos en directo. |
| Nubes de palabras | S-B: entrega técnica 0.1.26 | Solo comentarios autorizados, vocabulario genérico revisado, presencia por participante y umbral cinco; nube y tabla accesible. Las publicaciones se congelan para reducir deducción por consultas sucesivas. |
| Avatares configurables | Parcial | Selector, subida GLB/VRM, listado/renombrado/baja de registros, editor CharacterStudio embebido y escena Three.js. Falta validar exportación/reapertura del editor y compatibilidad real de los modelos, persistir parámetros de apariencia y sincronizar labios con audio. Aceptar la extensión VRM no demuestra interpretación completa de su especificación. |
| Comprensión de imágenes | S-D: OCR local 0.1.28; visión nativa pendiente | OCR español/inglés de imágenes del alumno, adjuntos privados, límites y abstención; imágenes y PDF escaneados docentes con revisión versionada previa al RAG. Adaptador visual preparado y probado con proveedor simulado; falta modelo real para objetos/escenas y prueba mixta en RTX. |
| TTS local seleccionable | Entrega técnica S-E, 0.1.29; aceptación de calidad/aula pendiente | Navegador conservado y Piper CPU español, controles y cola independiente, permisos y cancelación probados. Escucha humana y carga mixta RTX pendientes; el dictado continúa en el navegador. |
| Satisfacción al finalizar la tarea | S-A entregado en 0.1.25; revisión metodológica pendiente | Cuestionario voluntario v1 por conversación/actividad, borrador, confirmación, corrección con historial y recuentos protegidos. No equivale al quiz ni a una prueba de aprendizaje. |

## Orden de ejecución

0. **S-0 / laboratorio GTX 1070: entrega técnica completada, Qwen3.5-4B con RAG e históricos.** Comparar candidatos con llama.cpp y RAG, admitir mayor latencia y conservar el modelo anterior para reversión; no esperar al servidor RTX.
1. **S-A / T09 + T12-A (P0): entrega técnica 0.1.25, satisfacción por tarea y telemetría mínima.** Instrumento integrado, asociación académica y eventos coherentes antes de calcular indicadores.
2. **S-B / T10 + T11 (P1): entrega técnica 0.1.26, paneles y nubes de palabras.** Agregados reproducibles y autorización por ámbito; reutilizar T02/T04.
3. **S-C / T14 (P0 para el aula): concurrencia y operación en RTX.** Preparar pruebas y admisión desde S-A; aceptación final en el equipo de destino, primero texto/RAG y después carga mixta.
4. **S-D / T22 (P1): imágenes y OCR con trazabilidad.** Separar análisis del adjunto del respaldo documental; integrar modelo visual permitido.
5. **S-E / T15 (P1): voz local de calidad.** Servicio TTS, reproducción cancelable y evaluación en español; incorporar al ensayo mixto.
6. **S-F / T23 (P1): avatar configurable, accesible y sincronizado.** Reutilizar lo existente y validar el editor antes de incorporar otra herramienta. La configuración básica pasa a P1 por petición de Jose; refinamientos visuales adicionales siguen en P2.

Estas iteraciones no sustituyen T08 (biblioteca/rúbricas), T13 (evaluación de respuestas), ni T01/T16 (decisiones sobre datos). No se fija una fecha de entrega sin capacidad de equipo e inventario del servidor.

## S-0: Qwen para GTX 1070 · entrega técnica completada

Petición expresa de Jose: incluir la instalación del Qwen que mejor se adapte a su GTX 1070, aunque tarde más en responder. La entrega técnica se ha ejecutado: Qwen3.5-4B Q4_K_M, contexto 8192, versiones anteriores y motor histórico CPU conservados. Pruebas y límites en [SPRINT_0_QWEN_GTX1070.md](SPRINT_0_QWEN_GTX1070.md). Las tareas siguientes conservan los criterios del plan; no acreditan validación pedagógica ni capacidad de aula.

- Priorizar calidad en español, seguimiento de instrucciones y selección documental fiable por encima de velocidad. No escoger automáticamente el modelo más grande o el más reciente: comparar resultados en el equipo real y registrar el compromiso entre calidad, memoria y espera.
- Mantener llama.cpp con el backend Vulkan usado actualmente como punto de partida. Inventariar VRAM libre real, RAM, CPU y disco antes de descargar; no asignar toda la VRAM nominal a pesos, porque también la necesitan contexto, buffers y escritorio.
- Candidatos iniciales: Qwen3-8B en GGUF Q4_K_M como referencia de compatibilidad; comparar Qwen3.5-4B y Qwen3.5-9B cuantizados si la revisión de llama.cpp/backend admite sus operaciones. Estas familias constan en los repositorios oficiales enlazados abajo; el soporte y rendimiento en Pascal/Vulkan están pendientes de prueba. Si un modelo requiere actualizar el runtime, ensayarlo por separado con reversión, sin sustituir a ciegas el ejecutable operativo.
- Para Qwen3.5, verificar procedencia/licencia del GGUF o convertir los pesos oficiales con una herramienta fijada; registrar revisión, cuantización, hash y plantilla de chat. Una conversión comunitaria no se presenta como publicación oficial de Qwen. Probar Q4_K_M inicialmente y cuantizaciones de mayor precisión solo si dejan margen de memoria y mejoran resultados.
- Permitir descarga prolongada y, si hace falta, descarga parcial de capas a CPU/RAM para priorizar calidad. Medir esa configuración antes de adoptarla; no aceptar paginación continua, bloqueo del escritorio u OOM como precio de una respuesta mejor. Empezar con una generación simultánea y contexto 4k, ensayar 8k solo con margen; el contexto máximo publicitado no es un objetivo para esta GPU.
- Comparar cada candidato con el Qwen Coder 1.5B actual usando el mismo banco: español, cocina, SMR, ASIR, DAM, DAW y administración; incluir conversación, instrucciones, quiz y selección JSON del RAG. Verificar respuestas respaldadas, citas de la fuente propia, abstención sin evidencia y resistencia a instrucciones dentro del documento. Separar modo de razonamiento y salida final: el selector RAG debe producir el esquema esperado sin filtrar razonamiento al alumno; verificar plantilla, opciones y límites de tokens del modelo.
- Medir calentamiento, primera salida útil, respuesta completa, tokens/s, VRAM/RAM y errores en varias repeticiones. La aceptación de mayor espera permite ajustar los plazos de chat, proxy y supervisor al resultado medido, manteniendo cancelación y aviso visible. No quitar límites ni dejar peticiones colgadas indefinidamente.
- Elegir el candidato que mejore o mantenga la calidad y supere todas las comprobaciones de seguridad/RAG, con ejecución estable en sesiones repetidas. Si los más grandes fallan, probar el tamaño inferior o la referencia Qwen3; documentar el resultado y la elección. Conservar pesos/configuración anterior para volver a ella.
- Instalar el ganador en el servicio supervisado y comprobar reinicio, autenticación de API, chat y RAG reales. Actualizar los asistentes mediante nuevas versiones que fijen proveedor/modelo; conservar fichas, corpus y versiones anteriores. Mantener inicialmente el embedding Nomic y sus vectores: cambiar el LLM no obliga a cambiar embeddings ni a reingerir documentos. Si se decide cambiar embeddings, hacerlo como migración independiente con reindexación y validación.
- La selección de un modelo con capacidad visual no activa por sí sola imágenes u OCR: esas funciones requieren S-D y pruebas específicas. El ensayo local lento tampoco acredita 20–25 alumnos ni se somete a los objetivos de latencia del servidor RTX.

**Aceptación y entrega:** informe comparativo con pesos/configuraciones y casos reproducibles; Qwen ganador instalado y accesible desde la aplicación; RAG, aislamiento entre dos centros, historial de versiones y reversión verificados; guía con modelo elegido, tiempos observados y límites reales, patch y changelog. Solo marcar S-0 como completado cuando existan estos resultados.

**Fuentes oficiales consultadas el 16/10/2026:** [Qwen3-8B GGUF](https://huggingface.co/Qwen/Qwen3-8B-GGUF), [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B), [Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B) y [guía Qwen con llama.cpp](https://github.com/QwenLM/Qwen3/blob/main/docs/source/run_locally/llama.cpp.md). Son candidatos, no pruebas de compatibilidad con esta tarjeta ni un resultado ya instalado.

## S-A: cuestionario integrado tras la tarea · entrega técnica 0.1.25

Implementación y límites: [SPRINT_A_SATISFACCION_TELEMETRIA.md](SPRINT_A_SATISFACCION_TELEMETRIA.md). Un intento es una conversación; actividades y sesiones se distinguen, sin entregas o notas académicas. Se entregan registros y recuentos iniciales; revisión metodológica, accesibilidad con usuarios y validación en dispositivos de aula siguen pendientes. Los puntos siguientes conservan los criterios originales para su contraste.

- Acción «Finalizar tarea y valorar la ayuda» en la experiencia del alumno; preguntar en el contexto de una actividad asignada, sin deducir que cerrar una pestaña equivale a terminar.
- Si el chat no está ligado a una actividad, ofrecer valoración de sesión claramente diferenciada; no inventar una tarea, una entrega ni una nota académica.
- Instrumento corto y versionado. Propuesta inicial, pendiente de revisión docente/metodológica: escala 1–5 con todos los anclajes visibles (1 nada, 2 poco, 3 moderadamente, 4 bastante, 5 mucho) para utilidad en la tarea, comprensión y ayuda para avanzar de forma autónoma; satisfacción global 1 muy insatisfecho a 5 muy satisfecho. Opción «No puedo valorar» separada del cero. Pregunta de logro: sí/parcialmente/no, sin presentarla como rendimiento medido. Comentario opcional y limitado.
- Participación voluntaria; omitir o no responder no bloquea el chat, la tarea ni la calificación. No se fuerza una valoración favorable ni se ofrece premio académico.
- Guardar alumno autenticado, actividad/sesión, centro/curso/grupo aplicables, asistente, versión de ficha e instrumento, intento de tarea y fechas. El contexto se obtiene y valida en servidor, no del centro declarado por el cliente.
- Una respuesta vigente por alumno/intento/instrumento; envío idempotente, control de concurrencia, borrador/confirmación y corrección explícita con trazabilidad. Definir el intento antes de permitir repeticiones; nunca contar doble clic o reenvío como participación adicional.
- Profesorado: resultados agregados solo de actividades/grupos autorizados; administración: resumen entre centros y operación. No habilitar lectura de conversaciones ajenas por añadir una encuesta.
- Instrumento de percepción de ayuda; no se denomina encuesta validada ni prueba de mejora del aprendizaje. Mantener separado de pretest/postest y del quiz.
- Eventos mínimos: inicio/fin explícito de sesión/tarea, mensaje, resultado RAG, error, apertura de fuente y encuesta enviada/omitida; IDs idempotentes y versiones, sin copiar textos completos ni imágenes a telemetría. Definir actividad real e inactividad del navegador; medir tiempo observado sin llamarlo tiempo de estudio.

**Aceptación:** alumno solo responde por su ámbito; otro alumno/docente/centro no lee ni escribe su respuesta; pendiente/revocado queda bloqueado. Dataset sintético verifica duplicados, corrección, ausencias, cambios de instrumento, sesión sin actividad y denominadores. API y pantallas funcionan en español/inglés, teclado y móvil; migración versionada y restauración probada.

## S-B: indicadores, paneles y nubes · entrega técnica 0.1.26

Implementación, reglas de conteo, supresión y límites: [SPRINT_B_INDICADORES_NUBES.md](SPRINT_B_INDICADORES_NUBES.md). Se publican cohortes fijas de meses UTC cerrados, sin totales de grupos ocultos ni actualización individual posterior. Los filtros seleccionan celdas completas; se evita deducción del resto por agregar cohortes ocultas. No es privacidad diferencial ni garantiza anonimato frente a toda información externa. Pendientes revisión metodológica/conservación y contraste en dispositivos reales. Los puntos siguientes conservan los criterios originales para contraste.

- Indicadores: usuarios activos únicos, sesiones, tareas iniciadas/finalizadas declaradas, mensajes de alumno y respuestas por separado, recurrencia, tiempo activo observado, aperturas de fuentes, RAG con respaldo/sin coincidencias/no verificado/no disponible, errores y latencia p50/p95.
- Satisfacción: distribución 1–5, mediana y media cuando tenga sentido, n respondidas/n elegibles, tasa de respuesta y no valoración, por versión del instrumento. Finalización declarada no prueba aprendizaje ni éxito académico.
- Filtros por fecha, centro, ciclo/curso, módulo, actividad, grupo y versión. Explicar zona horaria y reglas de conteo; excluir salud HTTP, salud de modelos, saludos automáticos, ensayos técnicos y materiales sintéticos de los indicadores de alumnado real.
- Panel docente limitado a propiedad/responsabilidad efectiva; administrador con agregados entre centros. Métricas de infraestructura y registros de incidencias siguen restringidos al administrador. Nada de paneles globales accesibles solo porque el rol se llame TEACHER.
- Nubes basadas inicialmente en comentarios autorizados de la encuesta, no en todos los chats por defecto. Si luego se habilita análisis de mensajes, hacerlo con finalidad/datos permitidos definidos y cálculo local.
- Normalización Unicode, minúsculas, stopwords por idioma, exclusión de identificadores/correos/teléfonos y revisión de términos; contar presencia por participante o tarea, no repeticiones que inflen una palabra. Revisar que la anonimización automática no garantiza ausencia de identificadores.
- Umbral mínimo de participantes distintos, supresión de grupos pequeños y consultas por diferencias entre filtros; valor inicial conservador propuesto k=5, pendiente de T01. Mostrar también tabla accesible de términos, frecuencia y origen. «Sin datos suficientes» cuando se suprime, no cero.
- Exportación agregada protegida, con diccionario, filtros, versión y reglas. No incluir comentarios individuales ni identificadores por defecto.

**Aceptación:** totales exactos frente a fixture conocido, aislamiento entre docentes y centros, nubes sin términos bloqueados, supresión resistente a filtros solapados, acceso por teclado y tabla alternativa. No se presenta una nube como clasificación de capacidad o diagnóstico de dificultades.

## S-C: 20–25 alumnos concurrentes en RTX

**Entrega técnica 0.1.27:** cola compartida, cuotas, cancelación, plazos, drenaje y pausa de ingesta; perfil RTX y banco de ensayo preparados. Véase [SPRINT_C_CONCURRENCIA_RTX.md](SPRINT_C_CONCURRENCIA_RTX.md). **Pendiente por indicación expresa de Jose (19/10/2026):** servidor RTX inaccesible; desplegar y medir 25 alumnos cuando lo esté. No se acredita aceptación de capacidad, modelo final ni operación multinodo.

**Hardware confirmado por Jose:** RTX PRO 6000 de 96 GB como equipo principal; posibilidad de añadir tarjetas en máquinas diferentes. No se ha accedido ni medido el equipo de destino. Faltan CPU, RAM, SO, almacenamiento, red entre nodos, número de equipos disponibles simultáneamente y modelo/VRAM de las tarjetas adicionales: no se presupone que todas tengan 96 GB.

La configuración inicial propuesta es una sola GPU de 96 GB. Añadir hardware depende de las mediciones de capacidad y calidad, no del número de asistentes configurados. Los objetivos siguientes se mantienen como criterios de aceptación pendientes.

- Objetivo de aceptación: 25 alumnos activos y pico de 25 solicitudes de respuesta concurrentes; diferenciar conexiones abiertas, usuarios que alternan lectura/escritura y generaciones activas.
- Prototipar vLLM en Linux/CUDA en el equipo nuevo para batching continuo y memoria KV; conservar llama.cpp para la GTX 1070 y comparar si conviene al servidor definitivo. Elegir por pruebas y compatibilidad de versiones/modelos, no por marca de motor.
- Empezar por un modelo instructivo o visual de tamaño moderado, con revisiones fijadas y evaluación de T13; no declarar que un modelo grande cabe para 25 contextos solo porque sus pesos caben en VRAM.
- Presupuesto explícito para pesos, KV cache, longitud de contexto, tokens de salida, embeddings, TTS, imágenes y margen operativo. Separar servicios y colas; reducir o pausar ingesta en horario de aula. Los asistentes comparten motores, conservando sus configuraciones y corpus separados; no se carga una copia del modelo por cada asistente.
- Admisión global entre procesos/servicios, límite por usuario, cola acotada, espera visible, cancelación, expiración y rechazo recuperable. Equidad entre usuarios; un alumno no monopoliza múltiples ranuras. Retirar aprobación cancela nuevas operaciones autorizadas; comprobar acceso al recuperar resultado.
- Pruebas 1/5/10/20/25 usuarios: carga de aula con pausas de lectura y ráfaga de 25 prompts a la vez, contextos 2k/4k/8k, salidas acotadas, corpus distintos. Prueba sostenida de 30 minutos, repetida tras calentamiento, y sobrecarga de 30/50 para probar cola/cancelación y recuperación.
- Pruebas mixtas separadas: texto/RAG; texto/RAG + imágenes; texto/RAG + TTS; combinación final. Declarar proporciones, tamaños de imagen, duración de audio y tokens reales. Escenarios de caída del motor, desconexión del cliente y reinicio, sin perder mensajes confirmados.
- Informe con hardware, drivers/runtime, pesos/revisión/cuantización, configuración, muestra, colas, latencia primer token/primer extracto, latencia completa, throughput, RAM/VRAM, OOM, errores y percentiles por modalidad. El RAG extractivo actual entrega al finalizar selección: no simular streaming ni medir un primer token inexistente.
- Objetivos iniciales de servicio propuestos para texto/RAG: al menos 99 % solicitudes válidas completadas en la carga de aula, sin OOM ni mezcla de usuarios, p95 de primera salida útil ≤10 s y respuesta completa ≤30 s con entradas hasta 4k tokens y salida hasta 512. Son metas de ingeniería a validar, no resultados ni promesas de capacidad. Informar por separado esperas en ráfaga y SLAs de imagen/voz; si no se cumplen, ajustar tamaño/contexto/cuotas e informar límites, sin declarar cumplimiento artificial.

**Aceptación:** informe repetible que demuestra 25 usuarios con los objetivos acordados, límites visibles y plan de degradación. La GTX 1070 actual solo sirve para ensayos funcionales; no acredita la capacidad del nuevo servidor.

### S-C.1: topología y ampliación a varias máquinas

Esta es una propuesta de arquitectura que se decidirá con ensayos. La documentación de [vLLM sobre paralelismo](https://docs.vllm.ai/en/latest/serving/parallelism_scaling/) distingue ejecución en una GPU, paralelismo dentro de un nodo y entre nodos; para distribuir un modelo advierte de la importancia de una red rápida y de proteger la red del clúster. Esa documentación no demuestra el rendimiento de MentorIA-FP.

| Escenario | Distribución propuesta | Condición para elegirlo |
|---|---|---|
| Un nodo GPU de 96 GB | LLM principal; embeddings y extracción en CPU cuando resulte viable; TTS/visión con presupuesto y colas independientes | Primera referencia: medir 25 alumnos con la calidad y mezcla de trabajo acordadas |
| Segundo nodo disponible | Separar TTS/visión/ingesta, o replicar el mismo LLM para repartir solicitudes | Separar si las modalidades compiten por memoria/tiempo; replicar si el cuello de botella son generaciones simultáneas |
| Más nodos | Réplicas de inferencia y servicios especializados según medidas; estudiar reserva para fallos | Solo después de comprobar demanda, red y capacidad de los nodos; la reserva reduce capacidad disponible para uso normal |
| Un modelo que no cabe en una GPU | Evaluar paralelismo de un mismo modelo entre nodos, frente a un modelo menor que sí cumpla calidad | Requiere compatibilidad, red adecuada y beneficio medido; no es la opción inicial para aumentar concurrencia |

- La memoria de tarjetas en máquinas distintas no se suma automáticamente como un único espacio: dos tarjetas de 96 GB no hacen que el motor actual disponga de 192 GB. Replicar reparte solicitudes; distribuir un modelo es una configuración diferente. Tampoco se presupone que duplicar tarjetas reduzca a la mitad la latencia de una respuesta.
- Mantener aplicación, PostgreSQL/pgvector, originales privados y copias con responsables y recuperación definidos. Los trabajadores GPU reciben únicamente solicitudes y contexto autorizado; no duplicar la base académica ni montar todos los documentos privados en cada nodo por comodidad. Resolver el ámbito RAG en servidor antes de llamar al motor y verificar acceso al devolver el resultado.
- Inventario versionado de nodos: capacidades reales, proveedor, modelo/revisión/cuantización, tokenizer, límites, salud, dirección privada y credenciales propias. Réplicas intercambiables deben ofrecer la misma configuración; registrar el nodo y modelo efectivos en cada ejecución. No sustituir silenciosamente por un modelo de distinta calidad o por un servicio externo.
- Una admisión global para todos los procesos y nodos, con cuotas de usuario y colas por modalidad. Evitar que cada réplica admita 25 peticiones como si no existieran las demás. Propagar cancelación, plazos y revocaciones; recuperar trabajos con IDs idempotentes sin duplicar respuestas, encuestas o eventos.
- Balanceo por capacidad disponible y salud, sin exigir afinidad por alumno salvo necesidad demostrada del motor. Prever drenaje antes de actualizar un nodo, detección de fallo y corte temporal de peticiones al nodo averiado. Un reintento no debe mezclar respuestas parciales ni ocultar qué versión produjo el mensaje final.
- Inferencia y coordinación entre nodos en red privada autenticada, con TLS o túnel privado según el servicio. No publicar puertos de administración o de Ray en Internet ni asumir que su tráfico interno está cifrado. El cliente del alumno solo accede a la aplicación, que conserva la autorización.
- Separar capacidad y continuidad: varias GPU no convierten la base de datos, la red o la aplicación en servicios redundantes. Definir recuperación de esos componentes en T03; publicar el límite de usuarios sostenible cuando falte un nodo, en lugar de prometer alta disponibilidad por disponer de otra tarjeta.

### S-C.2: tareas, puertas de decisión y evidencias

1. **Inventario y entorno reproducible:** recoger especificaciones de cada máquina, conectividad, versiones compatibles y disponibilidad; fijar imagen/runtime, pesos, licencia y configuración. Mantener el laboratorio GTX 1070 con llama.cpp y Qwen3.5-4B como entorno funcional independiente.
2. **Referencia de un nodo:** ejecutar el mismo banco T13 y la matriz 1/5/10/20/25; dimensionar contexto/KV y colas. Entregar configuración e informe, no una estimación basada solo en VRAM.
3. **Decisión documentada:** si un nodo cumple, conservar esa topología. Si falla, identificar CPU, base de datos, recuperación, red, memoria o generación; elegir separación de modalidades, réplicas o ajuste del modelo según el cuello de botella. No añadir GPU para resolver un problema de consultas o permisos.
4. **Ensayo multinodo, solo si procede:** repetir el mismo banco de calidad y carga; medir tiempo de red, espera y uso por nodo. Verificar autorización con dos centros y docentes distintos, distribución desigual de carga, nodo lento, credenciales inválidas, desconexión, cancelación y caída durante una respuesta.
5. **Aceptación final de aula:** prueba sostenida y ráfagas con 25 alumnos, primero texto/RAG y después mezcla declarada de visión/voz. Simular pérdida de un nodo; comprobar recuperación, ausencia de duplicados y capacidad degradada comunicada. Adjuntar límites, procedimiento de reinicio/drenaje y evidencia de aislamiento. No certificar modalidades o tolerancia a fallos que no se hayan ensayado.

**Dependencias:** disponer de una GPU real y su inventario para la aceptación de rendimiento; segunda máquina y red solo para el ensayo multinodo. S-A y S-B pueden desarrollarse con datos sintéticos mientras tanto. No se ha fijado tamaño definitivo del modelo, cantidad necesaria de tarjetas ni compromiso de latencia antes de medir.

## S-D: imágenes y OCR

**Entrega técnica 0.1.28:** OCR local, adjuntos privados, adaptador de visión declarado y revisión docente versionada antes del RAG; véase [SPRINT_D_IMAGENES_OCR.md](SPRINT_D_IMAGENES_OCR.md). La evaluación del modelo visual nativo real y la aceptación de carga mixta siguen pendientes; el servidor RTX continúa inaccesible. Los criterios siguientes incluyen trabajo futuro, no solo lo entregado.

- Incorporar capacidades declaradas y versionadas del modelo: texto/visión, tamaño máximo, límites de imágenes y disponibilidad real. Ocultar o rechazar con mensaje claro los adjuntos cuando la ruta no los procesa; no aparentar análisis por guardar/mostrar una imagen.
- Evaluar Qwen3-VL como candidato visual local; medir calidad en tablas, diagramas, capturas, documentos y español. No se selecciona automáticamente una revisión o tamaño sin probar GPU y runtime.
- Validar firma/formato, dimensiones y tamaño decodificado, limitar píxeles y número de páginas, eliminar metadatos y no descargar URLs arbitrarias. Autorización de adjuntos por chat propio; evitar que el proveedor acceda libremente a la red interna.
- Distinguir dos flujos: imagen aportada por alumno (observación del caso) y documento fuente autorizado de docente (respaldo recuperable). Las descripciones/OCR generados se marcan como inferencias y no se convierten automáticamente en documentos acreditados.
- Integrar extracción visual/OCR con hash del original, región/página y revisión. Si una respuesta usa RAG, sus afirmaciones documentales deben tener respaldo; una imagen no se usa para inventar una cita al corpus. Revisar prompt injection dentro de imágenes igual que texto.
- No convertir fotografías de personas o imágenes clínicas en diagnóstico; para ensayo usar material sintético autorizado. Conservar originales y derivados solo según política, sin duplicar binarios en telemetría.

**Aceptación:** corpus de prueba visual positivo/ilegible/adversario; lectura de una tabla y una captura, abstención razonada, citas coherentes y no acceso cruzado. Ensayo de carga mixto en RTX.

## S-E: voz local de calidad

Entrega técnica 0.1.29: Piper CPU español y voces actuales del navegador seleccionables. Véase [SPRINT_E_VOZ_LOCAL.md](SPRINT_E_VOZ_LOCAL.md). La aceptación completa siguiente sigue condicionada a oyentes y RTX real: no se certifican naturalidad ni 25 sesiones de voz. Qwen3-TTS queda como candidato de mayor coste para comparar en RTX, sin instalación ni fallback implícito en la GTX 1070.

- Comparar Qwen3-TTS (candidato principal, español y streaming declarados) con Piper como alternativa ligera. Revisar licencia de código y de cada voz/peso antes de distribuir; la licencia del repositorio no autoriza automáticamente todos los activos.
- Servicio local separado, autenticado y con cola por usuario y global. Audio por fragmentos/frases, reproducir/pausar/parar, cancelar al cambiar de chat o interrumpir respuesta, controles de voz y velocidad y alternativa de texto siempre disponible.
- Sintetizar solo texto autorizado del mensaje del usuario actual; no aceptar IDs ajenos. Evitar leer tokens de Markdown/citas como si fueran prosa, preservando acceso textual a fuentes. Audio transitorio con expiración, no conservación por defecto ni caché compartida de contenido privado.
- Voz de catálogo con licencia adecuada; no se requiere clonación de voces de docentes ni grabaciones personales para esta función.
- Evaluación con español, números, siglas FP, fórmulas y nombres de módulos; muestra de oyentes para inteligibilidad, naturalidad, pronunciación y molestias. Documentar n, rúbrica y fallos, sin afirmar calidad solo por una demo del fabricante. Medir primer audio, factor de tiempo real y carga junto al LLM.
- STT local es una ampliación de T15 diferente de TTS: no atribuir privacidad local al reconocimiento actual del navegador. Evitar fallback cloud automático; si falla la voz, mantener texto y avisar.

**Aceptación:** lectura clara local sin Internet, cancelación efectiva, permisos y aislamiento, calidad revisada y ensayo de 25 sesiones con mezcla declarada de peticiones de audio, sin degradar el chat por encima de los objetivos acordados.

## S-F: avatares configurables

Entrega técnica 0.1.30: catálogo local, importación privada GLB/VRM validada, apariencia admitida, voz inicial, fondo/encuadre y modo ligero, guardados por versión. Véase [SPRINT_F_AVATARES_CONFIGURABLES.md](SPRINT_F_AVATARES_CONFIGURABLES.md). Actualización 0.1.31: se descarta retirar CharacterStudio; se conserva y adapta a recursos autenticados y exportación privada. Los cinco originales se conservan en PostgreSQL y en disco, con sus antiguas URL protegidas. Cuatro candidatos GLB válidos requieren revisión de responsable, centro y licencia; el VRM permanece conservado sin candidato válido. Faltan aceptación de rendimiento/usabilidad en equipos del aula y validaciones RTX pendientes.

- Auditar primero la integración de CharacterStudio: repo/origen, licencia, activos, versión, guardado/exportación y reapertura. La presencia de un iframe no acredita un editor funcional mantenido.
- Reutilizar Three.js; valorar @pixiv/three-vrm como runtime para esqueletos, expresiones y formato VRM. Es un cargador/runtime, no un editor completo de peinado y ropa. Para crear activos, valorar MakeHuman y exportación revisada, separando licencias del programa y de los modelos.
- Configuración por asistente/versionada: modelo, voz, fondo/encuadre y parámetros soportados de apariencia, gestos y expresión. Selección de catálogo consistente y opción «sin avatar». No anunciar personalización de rasgos que un activo no soporte.
- Validar GLB/VRM y referencias externas, texturas/polígonos/memoria, permisos de activos y previsualización segura; revisar la exposición pública actual antes de permitir modelos privados.
- Persistir parámetros y reabrirlos; conservar configuración anterior en chats. Sincronización labial mediante visemas si el motor los facilita, o aproximación declarada basada en audio; no llamar fonética precisa a mover la boca con un booleano speaking.
- Renderizar en el navegador del alumno con nivel de detalle y recursos locales; medir equipos del aula y ofrecer modo ligero/estático. El servidor de inferencia no debe renderizar 25 avatares por alumno.

**Aceptación:** guardar/reabrir dos configuraciones diferentes, selección por asistente con historial, voz sincronizada sin reproducir audio ajeno, teclado/móvil y chat operativo sin WebGL o con movimiento reducido.

## Fuentes técnicas primarias revisadas

Consulta del 16/10/2026; candidaturas, no dependencias ya instaladas ni resultados de rendimiento.

- NVIDIA RTX PRO 6000 Blackwell Workstation: https://www.nvidia.com/en-gb/products/workstations/professional-desktop-gpus/rtx-pro-6000/ (96 GB).
- vLLM, paralelismo/capacidad y multimodal: https://docs.vllm.ai/en/latest/serving/parallelism_scaling/ y https://docs.vllm.ai/en/latest/features/multimodal_inputs/ . Comprobar compatibilidad Blackwell/CUDA/modelo de la versión elegida.
- Qwen3-VL, visión: https://github.com/QwenLM/Qwen3-VL . Selección de tamaño/pesos pendiente de evaluación.
- Qwen3-TTS, español y streaming: https://github.com/QwenLM/Qwen3-TTS ; licencia Apache-2.0 del repositorio, https://github.com/QwenLM/Qwen3-TTS/blob/main/LICENSE . No usar su latencia de demostración como medida de esta aplicación.
- Piper, motor local ligero: https://github.com/OHF-Voice/piper1-gpl . Revisar copyleft y licencias de voces.
- Three.js: https://github.com/mrdoob/three.js ; @pixiv/three-vrm: https://github.com/pixiv/three-vrm (MIT, runtime de VRM).
- MakeHuman: https://github.com/makehumancommunity/makehuman . Candidato de creación de activos fuera de la web; no se promete editor web directo.

## Entrega de desarrollo y pruebas

Cada sprint incluye migraciones nuevas si corresponden, pruebas de autorización con dos centros y docentes distintos, fixtures sintéticos, verificación de guías por perfil, patch único y changelog. Nunca se rellenan estadísticas, encuestas o validaciones docentes reales con los ensayos. Los criterios futuros de este documento solo se marcan como superados al aportar su evidencia. La disponibilidad de GPU nueva es una dependencia de la certificación de capacidad, no del desarrollo inicial de encuesta, agregados o controles de cola.


Actualización 0.1.31: por petición del usuario se conserva CharacterStudio y se integra con recursos autenticados, exportación al catálogo privado y permisos de docente/centro. Se descarta su archivo o retirada. Cinco originales heredados migrados sin borrado a PostgreSQL privado y rutas protegidas; cuatro candidatos GLB válidos pendientes de asignación y licencia explícitas, un VRM conservado sin candidato válido y con restricción de redistribución. Administración dispone de revisión e incorporación auditada en /admin/avatars. Véase SPRINT_F1_CHARACTERSTUDIO_PRIVADO.md. Siguen pendientes inspección visual/exportación con WebGL, rendimiento en aula y acceso al hardware RTX. Las propuestas anteriores de retirar el editor quedan sustituidas por esta decisión.

Prueba técnica 0.1.31 completada con WebGL: CharacterStudio conserva el catálogo local, muestra un personaje y exporta un GLB con atlas 1024 al File pendiente de validar de MentorIA-FP. La prueba no incorporó ni publicó activos con licencia desconocida. Se mantiene la evaluación amplia de prendas/formatos VRM, reapertura visual de candidatos, usabilidad y rendimiento en aula.


Actualización 0.1.32: el VRM pendiente dispone de revisión técnica privada válida, conservando el original y el rechazo inicial. Se corrigen la conservación/validación de accesores dispersos, el tamaño de índices sin pérdida y el anclaje de primera persona; texturas de 512 px para cumplir 10 MiB. Se mantienen 44.352 triángulos y 16 expresiones. Nueva migración 0015 y previsualización/descarga administrativas; la incorporación requiere revisión explícita de responsable, centro y permiso adicional por Redistribution_Prohibited. Véase SPRINT_F2_REVISION_VRM.md. Continúan pendientes la autorización de los activos, la aceptación amplia en aula y el hardware RTX.


Actualización 0.1.33: revisión técnica adicional de los cuatro GLB privados, con ocho accesores, geometría base, materiales y piel comparados y reapertura del candidato existente sin sobrescribir originales. Visor administrativo con encuadre de inspección, giro/zoom y control aa exclusivo de VRM; informes adicionales inmutables. Véase SPRINT_F3_REVISION_GLB.md. Licencias, responsable y centro pendientes de acreditar; sin incorporación ni publicación automática.

Inspección visual 0.1.33: los cuatro GLB cargan por delante y por detrás con WebGL, pero presentan brazos alargados y piezas separadas. Se registran incidencias administrativas por huella; no están visualmente aprobados. Pendiente corregir skinning/matrices de enlace en copias nuevas y repetir la inspección, además de acreditar permisos.


Entrega 0.1.34: cuatro nuevas copias GLB con matrices de piel reconstruidas y alargamiento de brazos corregido, sin sobrescribir originales ni revisiones anteriores. Comparación histórica administrativa y confirmación de permisos vinculada a la copia seleccionada. Persisten pequeñas piezas y ajustes de vestuario de la geometría original, así como licencias y asignación pendientes. Véase SPRINT_F4_CORRECCION_PIEL_GLB.md. RTX sigue pendiente de acceso y medidas reales.


Entrega 0.1.35: corrección estática de geometría/vestuario de los cuatro GLB, accesorios aislados excluidos del dibujo, hombreras reajustadas en dos y bajo de abrigo separado de las botas en uno. Originales y todas las revisiones conservadas; comparación privada administrativa. Véase SPRINT_F5_GEOMETRIA_VESTUARIO_GLB.md. Siguen pendientes licencias/asignación y validación de animación si se incorpora en el futuro; RTX pendiente de acceso y medidas reales.


Seguimiento 0.1.36 (20/10/2026): DNS del bastión correcto, dos conexiones SSH al puerto externo 443 y HTTPS de la publicación agotadas antes de autenticación. No hay inventario ni despliegue remoto ni ensayo real de 25 alumnos. Se mantiene pendiente RTX y la capacidad local no cambia. Véase RTX_ACCESO_2026-10-20.md y deploy/rtx/README.md.


Entrega T08-A, 0.1.37: biblioteca pedagógica y rúbricas con versiones y decisiones inmutables, revisor solicitado, ámbito por docente/centro, reutilización de instrucciones aprobadas y exportación privada por versión. Gestor anterior y asistentes conservados. Véase SPRINT_8A_BIBLIOTECA_PEDAGOGICA.md. No completa la aceptación humana de T08: quedan asociación automática de plantilla/rúbrica en ficha, validación de rúbricas y aprobación de asistentes piloto por sus responsables. RTX y su prueba de 25 alumnos continúan pendientes de acceso; esta entrega funciona localmente.


Entrega T08-B, 0.1.38: vinculación explícita de plantilla y rúbrica aprobadas a versiones de asistentes, con copia inmutable, procedencia y huella obtenidas por servidor, adaptación de instrucciones, retirada y restauración por historial propio. Sin reasignación retroactiva ni actualización automática por cambios de biblioteca; conversaciones y corpus previos conservados. Cierra la asociación técnica pendiente de T08-A. Véase SPRINT_8B_VINCULOS_PLANTILLAS.md. Siguen pendientes validación metodológica/pedagógica y aceptación de asistentes por docentes; RTX permanece sin validar.


T11-A, 0.1.39: cinco señales explicables de percepción sobre cohortes mensuales publicadas y seguimiento docente con decisiones inmutables y control de concurrencia. Permisos actuales por responsable y centro; retirada/exclusión ocultan el seguimiento conservando evidencia. No se analizan conversaciones ni se infiere abandono de la inactividad. Umbrales fijos versionados; pendientes calibración, reglas adicionales de repetición/reformulación con autorización, validación de falsos positivos y aceptación humana de cinco patrones por familia/conjunto de actividades. No se da T11 completo ni se valida RTX. Véase SPRINT_11A_PATRONES_SEGUIMIENTO.md.


T11-B, 0.1.41: umbrales revisables por centro con perfiles inmutables, motivo, restauración como nueva revisión, copia de criterios en cada decisión y conflictos ante formularios obsoletos. Historial conservado aunque la señal no se active con los criterios nuevos; sin recalcular publicaciones ni reducir privacidad. Guía ilustrada actualizada. Véase SPRINT_11B_UMBRALES_VERSIONADOS.md. Siguen pendientes calibración/contraste humano, falsos positivos y patrones reales; T11 no se declara completo y RTX continúa pendiente.


T13-A, 0.1.42: banco privado de evaluación manual de respuestas sintéticas, casos/corpus/rúbrica versionados, procedencias configuradas propias o declaradas, revisión con historial, denominadores y exportación privada. Sin generación automática ni llamadas externas, sin alterar asistentes/conversaciones. Guía con capturas de ejemplo. Véase SPRINT_13A_BANCO_RESPUESTAS.md. No completa T13: quedan comparación real de tres configuraciones y generalista, ejecución automatizada, cegamiento, revisión metodológica y métricas de recuperación/latencia/costes. T12 requiere instrumentos/protocolo docente y RTX permanece pendiente.


T13-B, 0.1.43: comparador local automatizado de dos modelos Qwen y cuatro configuraciones (tres con corpus y control generalista), con casos sintéticos de SMR, cocina, administración, falta de respaldo e inyección. Recuperación por embeddings/coseno en memoria y política extractiva compartida; informes privados con corpus, vectores, prompts, respuestas, huellas, uso y latencias. Tres tandas completadas (60 respuestas), sin cambiar BD ni versiones. La rúbrica sigue siendo humana; no se ejecuta el chat de producción ni se completan revisión ciega, protocolo metodológico, validación de utilidad, costes o pruebas RTX. Véase SPRINT_13B_COMPARACIONES_LOCALES.md.


S-C2, 0.1.44, 21/10/2026: SSH operativo; controlador NVIDIA abierto reparado con reinicio y RTX PRO 6000 de 97 887 MiB verificada. Motor privado llama.cpp/CUDA 13 y Qwen3.5-4B Q4_K_M fijados por imagen/revisión/huella. Ensayo real en base aislada, dos procesos y 50 cuentas ficticias: ráfagas 1/5/10/20/25/30/50 y 30 minutos de 25 usuarios, 11 475 solicitudes sostenidas sin errores, 5967/5967 evidencias RAG del documento esperado y p95 4,364 s; pico observado de 25 slots activos. Calidad: 3/3 coincidencias y 2/2 abstenciones esperadas; cancelación real comprobada sin respuesta tardía. Prueba mixta breve: OCR/voz funcionales y dos rechazos 429 por la exclusión OCR; no valida 25 sesiones mixtas. Catálogo RTX adicional sin reasignar versiones; túnel supervisado y clave por modelo, capacidad global 25 tras las comprobaciones, rutas locales a 1. Guía con gráfico administrativo. Pendientes aceptación docente/SLO, contexto largo, carga mixta sostenida, otros modelos, GPU/VRAM/fallos y multinodo. Véase SPRINT_C2_RTX_REAL.md.


S-C3, 0.1.47, 22/10/2026: Isard completó 30 minutos de 25 alumnos ficticios con RAG, una imagen OCR y descarga de voz Piper por ciclo: 4881 ciclos sostenidos, cero errores, OCR y citas del centro propio verificados. P95 texto 1.554 s, primer WAV 9.449 s y ciclo 10.545 s. Corregidos rechazos iniciales y adelantamientos en las colas; perfil Isard de cuatro OCR y cuatro Piper, 32 admitidos y 120 segundos de espera. Datos y versiones anteriores conservados. Prueba de backend local: no valida red/navegadores del aula, escucha, PDF simultáneo, visión nativa, respuestas largas ni otros modelos. Los pendientes anteriores de carga mixta quedan resueltos únicamente para este perfil sintético; continúan aceptación humana/SLO y los demás alcances. Véase [S-C3](SPRINT_C3_CARGA_MIXTA_ISARD.md).


Voz adicional (0.1.69): OmniVoice 0.2.1 instalado en un contenedor GPU privado en Isard, con cuatro perfiles sintéticos ES/EN y arranque automático. Piper y voces históricas conservados; elección solo al crear. Cuatro muestras GPU y 138 comprobaciones de integración con Piper/OmniVoice reales; no certifican 25 alumnos con OmniVoice, calidad percibida ni pronunciación. Pesos CC-BY-NC y español experimental. Pendientes escucha humana y carga de aula del motor adicional. Véase OMNIVOICE_LOCAL.md.
