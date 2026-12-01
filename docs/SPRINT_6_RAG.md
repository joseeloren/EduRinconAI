# Sprint 6: consulta documental y evidencias — 0.1.15

T07 sobre las versiones T05 y la ingesta T06. El modo Fuentes obligatorias es explícito por ficha; los asistentes anteriores siguen desactivados. Guardar captura las versiones listas y autorizadas, incluyendo su identidad inmutable; las fuentes añadidas después requieren otra ficha. Continuar una conversación conserva su ficha. Restaurar una ficha crea un borrador con el corpus vigente, que debe volver a revisarse.

## Recuperación y respuesta

Los filtros de asistente, centro, versiones vinculadas, autorización vigente y estado completo se aplican en SQL antes de ordenar por distancia coseno. Se exige el perfil exacto de embeddings de la instalación, estado ready, extracción completa y sin advertencias. Se excluyen fuentes retiradas, fragmentos antiguos sin procedencia y cargas parciales. No se mezclan perfiles vectoriales.

Política extractive-v1: umbral provisional 0,65, máximo cuatro fragmentos, máximo 1000 caracteres por cita. Se busca con el último texto, hasta 6000 caracteres, sin imágenes ni reformulación por historial. Se revalida disponibilidad tras seleccionar los extractos. La respuesta generada es una selección extractiva: se acepta únicamente JSON cerrado con identificadores recuperados y citas literales de 20–1000 caracteres, sin prosa libre. El servidor forma las referencias y escapa Markdown/HTML del documento. No se acredita relevancia o verdad por coincidencia literal: requieren revisión docente. Una instrucción maliciosa puede citarse como texto, pero no se ejecuta ni se convierte en instrucción del servidor.

Ausencia de fuentes, ausencia de coincidencias, selección no verificable y fallos del proveedor tienen estados distintos. No se recurre silenciosamente a conocimiento general. El modo desactivado conserva chat general. El quiz no incorpora este RAG.

## Persistencia y acceso

0008_rag_evidence.sql añade evidencia a assistant_runs y vincula los mensajes a su ejecución. La evidencia conserva política, resultado, versiones, hashes, fragmentos y extractos usados; un trigger impide modificarla una vez escrita. No se guardan claves, destinos ni vectores en ella. Las referencias se transmiten como anotaciones y se reconstruyen al cargar el historial.

La consulta protegida de extractos exige propiedad de la conversación y acceso vigente al asistente, y comprueba que el fragmento fue usado en esa ejecución y sigue disponible en su ámbito. No permite al alumnado descargar originales ni leer otros fragmentos. Retirar una fuente invalida enlaces y nuevas recuperaciones; los mensajes anteriores conservan lo ya respondido como historial privado.

## Validación y pendientes

Corpus y proveedores sintéticos para comprobar recuperación positiva, ausencia de similitud y respaldo, instrucciones adversarias, citas inventadas, aislamiento por asistente/docente/centro, manifest de fuentes, continuidad histórica, referencias protegidas, retirada y fallos diferenciados. Se comprueban migración, inmutabilidad y copia/restauración en destinos desechables.

Antes de pilotaje: calibrar el umbral con docentes y corpus real autorizado; evaluar relevancia, calidad pedagógica y ataques reales contra el modelo elegido. No se presenta la selección literal como síntesis generativa validada ni se dan por completadas T01/G0, telemetría investigadora o evaluación educativa.

## Resultado de verificación

154 pruebas unitarias superadas; compilación de producción y tipos correctos. Ensayo HTTP/SQL de permisos y RAG con --rag: 319 comprobaciones superadas. El bloque previo de ingesta (50 comprobaciones, posiciones 279–328 de la suite completa) también pasó; se corrigió después una aserción nueva de RAG para comprobar el extracto persistido en lugar de buscar texto sin escapes en el flujo Markdown. El bloque RAG se volvió a ejecutar íntegro con permisos. 21 comprobaciones de migración/copia/restauración superadas, incluyendo evidencia RAG y su inmutabilidad restaurada. Se usaron bases y proveedores sintéticos.

Instalación local: copia privada preventiva, migración 0008 aplicada y nueve entradas verificadas. Se compararon los recuentos con la copia: todos los anteriores se conservaron; solo aumentó en uno el registro de migraciones. Antes de arrancar se verificaron destino de embeddings local y originales/cola vacíos, sin inferencia sobre documentos reales. Docker necesitó regenerar dos directorios que contenían únicamente sockets temporales; se conservaron sus carpetas anteriores y todos los volúmenes de datos.
