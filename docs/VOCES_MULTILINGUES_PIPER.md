# Voces locales en español e inglés — 0.1.64

Se conserva Davefx (es-ES, masculina) y se añaden Sharvard M/F (es-ES), Cori (en-GB, femenina) y Ryan (en-US, masculina). Sharvard usa un único modelo con speaker_id 0/1, según su configuración oficial. El catálogo data/local-voices.json fija la revisión c10ece1aade47bb51c153c893d14e5bf8e5b7117 y SHA-256 de pesos, configuración y fichas del repositorio oficial https://huggingface.co/rhasspy/piper-voices. Se conservan créditos y condiciones de cada dataset; Ryan declara CC BY-NC-SA 4.0. La licencia del catálogo o del motor no se extrapola a los datasets.

La preparación añade los archivos a una imagen privada basada en 0.1.63, sin reinstalar el runtime ni borrar modelos anteriores. npm run tts:voices:setup descarga únicamente las voces; tts:setup prepara también el runtime. No se descarga nada al leer. El selector autenticado informa disponibilidad y ofrece créditos. El formulario permite guardar la voz en una versión nueva; cambiarla dentro del chat es temporal. Las versiones históricas con identificador vacío conservan Davefx. No se han modificado fichas de asistentes ni sus conversaciones.

La API admite un voiceId de la lista fija y lo resuelve en el servidor a modelo y hablante. No admite rutas, URLs, speakerId o texto libre. Se conservan respuesta propia guardada, hash, fragmentación, mismo origen, aprobación, centro y autorización durante cola/síntesis. Cambiar de voz cancela el audio y los fragmentos pendientes. El procesamiento sigue en CPU con dos hilos por trabajo, límites y colas anteriores; no usa VRAM de Qwen ni implica capacidad certificada para 25 lectores con las voces nuevas.

Validación: 116 pruebas unitarias/UI de voz y avatares en 22 archivos; TypeScript y compilación de producción correctos. Cinco síntesis reales de frases originales ES/EN comprobaron WAV mono de 16 bits, duración y señal no vacía. No certifican calidad por oyentes. La integración de dos procesos web pasó 91 comprobaciones en una base sintética nueva, eliminada al terminar: incluye cinco voces, textos ingleses para Cori/Ryan, rechazo de voiceId arbitrario y speakerId del cliente, privacidad de WAV, acceso ajeno, revocación durante cola/síntesis, límites y cancelación. No se usó la base real como fixture.

Producción: imagen c07b5dad0575, versión 0.1.64 saludable; admisión e ingesta restauradas. En el navegador público se vieron las cinco opciones instaladas, se reprodujo Sharvard F con el saludo existente y el avatar pasó a Lectura en curso. Se seleccionó Cori y se comprobó idioma en-GB, después se dejó Sharvard F seleccionada sin reproducción en curso. No se alteró la versión 5 del tutor ni su preferencia de movimiento guardada. Captura privada: .local-inference/voice-catalogue/voces-0164.png. Evidencias remotas privadas: evidence-voices-0164/install.log, synthesis.json, integration/report.json y registros de integración/despliegue.


## 0.1.65 — Voz elegida solo al crear

La política de 0.1.65 sustituyó los selectores temporales descritos en 0.1.64: fuente, voz y velocidad inicial se fijan al crear. Editar o restaurar conserva la configuración vigente; no reescribe versiones previas. El chat muestra la voz y conserva velocidad de reproducción, lectura automática, pausa y parada. Ignora preferencias personales antiguas de fuente/voz.

La API estricta rechaza `voiceId` del cliente. Resuelve el modelo y hablante desde la versión vinculada al chat autorizado; una ficha de navegador no puede pedir Piper. Los chats históricos sin configuración conservan el valor implícito anterior del endpoint (Davefx); la interfaz sin ficha usa navegador automático. Si se elimina la presentación del avatar, una voz explícita se conserva mediante presentación Sin avatar.

Validación local: 119 pruebas unitarias/UI de voz y avatares. La integración con Piper real verifica creación, edición manipulada, restauración e historial y audio privado de cada una de las cinco voces en una base sintética separada. No acredita calidad auditiva ni una nueva capacidad de 25 alumnos.

## 0.1.70 — Voz editable con historial

Fuente, voz y velocidad inicial se eligen también al editar la ficha. Guardar añade un borrador nuevo y no modifica publicaciones ni conversaciones anteriores; revisión/publicación e inicio de chat nuevo aplican la elección al alumnado. Restaurar recupera la voz de la versión elegida creando otra revisión. Se mantienen permisos, catálogos y la prohibición de elegir voz desde el chat.
