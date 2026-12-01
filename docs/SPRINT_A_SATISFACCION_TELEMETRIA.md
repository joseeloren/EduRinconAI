# S-A: satisfacción por tarea y telemetría mínima

Entrega técnica: 0.1.25, 16/10/2026. Instrumento `perceived-help-v1`, cuestionario de percepción voluntario; pendiente de revisión metodológica y de pilotaje con alumnado. No es una encuesta validada ni una prueba de aprendizaje.

## Comportamiento

Una conversación propia de un alumno aprobado con al menos un mensaje real equivale a un intento. Se conserva su versión de asistente. La actividad, módulo, periodo, centro, curso y grupos aplicables se obtienen en servidor; si no hay actividad se etiqueta como valoración de sesión. No se crea una entrega ni una nota. Un intento nuevo requiere una conversación nueva; no se genera al hacer doble clic, reintentar, valorar o continuar un chat.

La acción explícita de finalizar abre el formulario y registra finalización declarada, sin bloquear más mensajes. Se ofrecen utilidad, comprensión, autonomía y satisfacción con todos los anclajes 1–5, «No puedo valorar» como null, logro declarado y comentario opcional de hasta 1000 caracteres. Guardar borrador, omitir o cerrar nunca obliga a responder. El envío requiere revisión y confirmación. La corrección se habilita expresamente y conserva las revisiones previas.

`learning_sessions` mantiene el estado vigente; `learning_feedback_revisions` conserva los comandos/revisiones y rechaza UPDATE en SQL; `learning_events` guarda eventos estructurados. Una transacción bloquea principal, asistente e intento; el ámbito reutiliza el predicado de acceso del chat. UUID de comando, unicidad y revisión esperada resuelven reintentos/conflictos. No se reinterpreta un instrumento histórico como uno nuevo. El código solo contiene el formulario v1; una futura versión requiere implementación explícita.

Profesorado propietario en su centro y administración consultan en la ficha del asistente recuentos por instrumento: elegibles, finalizadas declaradas, respondidas vigentes, omitidas y pendientes. Pendientes = elegibles − respondidas − omitidas. No hay resultados individuales, comentarios, puntuaciones, distribuciones, filtros cruzados ni nube en esta entrega. No se amplía el acceso a conversaciones ajenas. Una respuesta sin puntuaciones es un envío; null no se convierte en cero. Estos recuentos son por conversación, no por alumno único ni por matrícula total.

## Telemetría y límites

- Inicio tras primer mensaje real/primer uso elegible, fin explícito, mensaje, resultado de ejecución, resultado RAG, error, apertura explícita de fuente, envío/corrección u omisión. No se copian contenidos, imágenes o comentarios a eventos. No hay backfill de todos los chats previos.
- Saludos, quiz y pruebas con cuentas docentes/administrativas no cuentan como alumnado. Los fixtures se crean en bases desechables. No se etiquetan automáticamente todos los ejemplos curriculares como uso real: hace falta un alumno aprobado autorizado que los utilice.
- El navegador observa foco, visibilidad e interacción reciente (<60 s); envía cada 15 s y el servidor suma únicamente intervalos de 10–20 s. Se deduplican UUID y se descartan intervalos largos. Pausa/finalización limpian el reloj. No es medida de atención ni tiempo real de estudio; los beacons no son evidencia inviolable y un cierre abrupto puede perder el último evento.
- El registro ligado a generación/fuentes es de mejor esfuerzo, sin impedir la respuesta ante un fallo de telemetría. Los eventos no garantizan exhaustividad frente a caída del proceso. No hay reconstrucción automática de ejecuciones interrumpidas.
- Este sprint prepara denominadores y observaciones para S-B; no implementa admisión global, balanceo de GPU ni certifica 25 alumnos. Las pruebas simultáneas de la API de encuesta no son pruebas de inferencia concurrente.
- Sin retención/purga programada nueva; T01/T16 siguen pendientes. Las copias privadas incluyen respuestas e historial, con acceso operativo restringido. Las rutas HTTP no permiten consultar la respuesta individual de otro usuario, incluido administrador.

## Verificación

`npm test`: instrumento, rangos/null, obligatoriedad, cambios de instrumento, corrección explícita y cálculo de observación. `npm run test:learning:integration`: instalación migrada nueva e idempotencia, HTTP/SQL con dos centros/dos docentes del mismo centro, alumnos diferentes, borrador, envío/reintento/concurrencia/conflicto, ausencia, no valoración, instrumento histórico, denominadores, revocación, traslado y desactivación, eventos sin textos y rutas ES/EN. La prueba usa un servidor temporal y elimina solo su base sintética.

`npm run test:operations:integration`: migraciones 0000–0009, copia/restauración en destino nuevo con encuestas, versiones de respuestas, eventos y trigger de inmutabilidad. `npm run test:security:integration -- --rag`: regresión de permisos y evidencia documental. Compilación de producción y `version:check` completan la entrega. Los formularios usan controles nativos y diálogo Radix para foco/teclado, ancho adaptable y scroll; queda pendiente el contraste de accesibilidad con usuarios y la validación de navegadores/dispositivos de aula.

## Operación

Crear y verificar copia privada antes de `npm run db:migrate`. La nueva migración es `0009_learning_feedback.sql`; no cambia pesos, corpus, documentos ni configuraciones/versiones existentes de asistentes. Reiniciar la aplicación compilada para activar el formulario y el resumen. El administrador accede al resumen desde Asistentes → ficha del asistente; las métricas operativas e incidencias continúan en sus rutas administrativas.

S-B es el siguiente sprint: agregación reproducible, indicadores, protección de grupos pequeños y nubes de palabras; no exponer comentarios por reutilizar estas tablas.


Resultados de la entrega: 195 pruebas unitarias; 49 comprobaciones HTTP/SQL específicas de S-A (incluidas 12 consultas simultáneas de encuesta); 321 comprobaciones de seguridad/RAG, con apertura de fuente deduplicada y evento de error; 23 comprobaciones operativas de copia/restauración. Compilación de producción superada. Migración 0009 aplicada a la instalación tras verificar la copia privada anterior; versiones, mensajes, corpus, vectores y permisos de los 240 asistentes comprobados sin cambios. Los ensayos no constituyen certificación de concurrencia de inferencia ni validación metodológica.
