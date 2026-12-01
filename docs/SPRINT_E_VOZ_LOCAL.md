# S-E — Voz local seleccionable

Entrega técnica **0.1.29**. Se conservan las voces del navegador y se añade Piper CPU con Davefx en español. No se modifican fichas, versiones anteriores, publicaciones o corpus de asistentes. No se instala Qwen3-TTS en la GTX 1070 ni se cambia la inferencia de Qwen/RAG.

## Elección y condiciones

| Fuente | Decisión | Alcance y límites |
| --- | --- | --- |
| Navegador, existente | Conservar, fuente inicial | Selección de sus voces y velocidad. Voces, permisos, disponibilidad y posibles conexiones externas dependen del navegador. |
| Piper 1.4.2, CPU | Instalar en entorno aislado | Davefx es-ES, mono PCM 16 bits, 22.050 Hz; dos hilos ONNX, volumen 0,85. No ocupa VRAM del LLM. Sintetiza un fragmento por proceso; tiene coste de arranque y puede dejar pausas. |
| Qwen3-TTS 0.6B/1.7B | Comparación documental; candidato para ensayo RTX | La documentación ofrece español y voces controlables, con un entorno PyTorch y presupuesto de memoria propios. No se ha instalado ni medido aquí. Evitar competir con el LLM en los 8 GB de la GTX 1070. No atribuir sus cifras promocionales a esta aplicación. |

Fuentes primarias: [Piper](https://github.com/OHF-Voice/piper1-gpl), [API Python](https://github.com/OHF-Voice/piper1-gpl/blob/v1.4.2/docs/API_PYTHON.md), [GPL-3.0](https://github.com/OHF-Voice/piper1-gpl/blob/v1.4.2/COPYING), [ficha de Davefx](https://huggingface.co/rhasspy/piper-voices/blob/c10ece1aade47bb51c153c893d14e5bf8e5b7117/es/es_ES/davefx/medium/MODEL_CARD), [condiciones del catálogo](https://huggingface.co/rhasspy/piper-voices/blob/c10ece1aade47bb51c153c893d14e5bf8e5b7117/README.md), [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS).

Piper es GPL-3.0. El catálogo de voces declara MIT; la ficha de Davefx declara el dataset CC0 y un ajuste desde Lessac. Se conservan el texto GPL, README del catálogo y la ficha exacta, sin extrapolar permisos a otros pesos. Las dependencias incluyen sus licencias en el entorno instalado. Para redistribuir una imagen hay que conservar avisos y atender las obligaciones del software incluido; no se cambia la licencia del proyecto ni se oculta la procedencia de la voz.

## Instalación y uso

`npm run tts:setup` crea `.local-inference/tts/venv`, instala las dependencias fijadas en `scripts/tts/requirements.txt` y descarga voz/configuración/ficha de la revisión `c10ece1aade47bb51c153c893d14e5bf8e5b7117` comprobando SHA-256. Necesita Internet en la preparación; la síntesis no descarga recursos ni usa servicios externos. El Dockerfile instala su entorno Linux independiente y conserva los activos fuera de rutas públicas. No se copia el entorno privado del anfitrión.

En el chat: Fuente de voz → Navegador o Piper local → velocidad → altavoz de una respuesta. Leer nuevas respuestas mantiene la opción automática; abrir un historial no lo reproduce. Pausar/Reanudar conserva posición y Parar cancela peticiones y reproducción. Cambiar fuente, chat o iniciar generación también para. Las preferencias guardadas localmente contienen solo fuente, voz, velocidad y lectura automática, sin texto. El avatar recibe habla únicamente durante reproducción, y reposo en pausa/parada.

La voz instalada es española incluso en interfaz inglesa; no traduce. El navegador puede bloquear reproducción automática y requerir pulsar el altavoz. No hay cambio de fuente automático cuando falla la voz. El micrófono sigue utilizando reconocimiento del navegador: esta entrega no incorpora STT local ni clonación de voces.

## Autorización, audio y recursos

- `/api/voice` es la entrada autenticada; no hay otro puerto TTS público. Solo acepta chat propio, SHA-256 de una respuesta guardada, índice y velocidad. No acepta texto libre, rutas, URLs o nombres arbitrarios de modelos. Resuelve la huella entre las últimas cien respuestas del chat; la limitación evita cargar historiales completos. No entrega conversaciones ajenas al administrador.
- Se comprueban aprobación, rol, centro y acceso a la conversación antes, durante y después de generar. Un cambio cancela la entrega; lo ya descargado en el navegador puede terminar y no puede retirarse retroactivamente. La cancelación HTTP mata el proceso y espera su cierre antes de liberar cupo. En Windows se termina su árbol; Python también vigila pérdida de la tubería del padre sin lecturas CRT bloqueantes.
- PostgreSQL coordina por bloqueo de sesión todas las instancias de aplicación contra esa base. Pool de voz separado del chat: un trabajo global, diez admitidos entre trabajo y espera y uno por usuario. Sondeos de 250 ms, sin garantía FIFO; espera máxima 30 s y proceso máximo 60 s. Perder PostgreSQL cancela el proceso cuando lo detecta el sondeo. No es una solución de alta disponibilidad de PostgreSQL o de nodos independientes con bases distintas.
- Prosa hasta 24.000 caracteres, fragmentos de hasta 360, hasta un fragmento de adelanto en el cliente. Se omiten bloques/código en línea, imágenes, URLs y marcas de citas. Las referencias siguen accesibles por texto. La verbalización de fórmulas o siglas no constituye una interpretación matemática certificada.
- WAV hasta 8 MiB por fragmento, en memoria con `private, no-store` y `nosniff`. No se guardan grabaciones de conversaciones, no hay tabla de audio, descargas públicas o caché compartida. Los object URLs se revocan al terminar/parar. Pausar puede dejar completar el fragmento ya solicitado; Parar aborta también el adelanto.
- La admisión de chat y la de voz son independientes. Pausar la primera no pausa Piper. `TTS_ENABLED=0` y reinicio permiten deshabilitar Piper; Navegador sigue disponible. `TTS_DATA_DIR`/`TTS_PYTHON` son configuración técnica de confianza. Estado operativo solo comprueba presencia de archivos; no ejecuta una síntesis ni certifica calidad.

## Verificación técnica

`npm test`: 246 pruebas en 39 archivos, incluidas normalización, límites, pausa/reanudación, dos fuentes, cancelación al cambiar chat/fuente, desmontaje, reproducción tardía y ausencia de fallback o persistencia del texto en preferencias. Los controles del cliente usan dobles de navegador/audio en jsdom; no certifican reproducción en todos los navegadores o dispositivos de sonido.

`npm run test:voice:integration`: **66 comprobaciones superadas**, base PostgreSQL desechable, dos instancias Next, LLM/embeddings simulados y **Piper real**. Comprueba permisos entre centros/roles, payloads y origen, WAV privado, exclusión por usuario, cola acotada, caducidad, cancelación, revocación en espera y ejecución y reintento desde otra instancia. El banco de chat conserva la matriz funcional 1/5/10/20/25/30/50; esta matriz no significa cincuenta síntesis paralelas ni acredita GPU.

Tipos y build de producción se comprueban. Humo Docker superado: síntesis Piper real como usuario no root y en un segundo contenedor sin red, además de OCR/Poppler y protección de diagnósticos. Las pruebas sintéticas no tocan usuarios, mensajes o versiones de producción; no se requiere migración SQL para esta entrega.

### Muestras de español y evaluación humana pendiente

`npm run tts:evaluate` produce tres WAV sintéticos privados y un informe en `.local-inference/tts/evaluation`: nombres de módulos; números, importes, porcentajes y fecha; siglas SMR/ASIR/DAM/DAW, IP/DNS/RAM/SQL/HTTP y una fórmula verbalizada. Comprueba cabecera y audio no silencioso, sin atribuir inteligibilidad al RMS. Medición de la configuración final en Xeon E5-2650 v4 (CPU, sin carga de LLM durante la prueba): 8,86–9,56 s de síntesis para 8,14–10,80 s de audio; RTF 0,82–1,17. Incluye arranque por fragmento; son tres observaciones, no percentiles ni un SLA. Con carga pueden empeorar. Los WAV tienen contenido de prueba; constituyen la excepción explícita de conservación para evaluación, nunca una grabación de alumnado.

**Oyentes n=0**; no se certifica naturalidad ni claridad por los resultados técnicos. Protocolo pendiente: al menos cinco oyentes, escucha ciega aleatorizada de las tres muestras con navegador y Piper al mismo volumen; puntuar 1–5 inteligibilidad, naturalidad, pronunciación de nombres/siglas/números y molestias (5 = ninguna). Registrar n, fuente/voz real, navegador/dispositivo, medianas, errores transcritos y muestras excluidas. Criterio propuesto: mediana ≥4 en inteligibilidad y ausencia de errores que cambien importes o instrucciones; si no se cumple, ajustar voz/normalización y repetir antes de certificar calidad. Qwen3-TTS se incorporaría a esta comparación solo después de instalarlo y medirlo en hardware disponible.

## Pendientes de aceptación

1. Realizar y registrar la escucha humana; no hay valoración de oyentes inventada.
2. Cuando esté disponible la RTX PRO 6000 de 96 GB, ejecutar el banco real con `--voice` y, después, `--images --voice`. Una de cada cuatro sesiones sintetiza todos los fragmentos; informa primera salida de audio, duración, errores y tiempos de texto por separado. El banco no reproduce audio del navegador. Mantiene `certifiesCapacity:false` hasta revisión de objetivos y telemetría externa. No se ha ejecutado porque el servidor sigue inaccesible.
3. Ajustar motor/cupos/servicio persistente si el arranque por fragmento o la cola CPU no cumplen los objetivos de aula. La configuración inicial admite diez solicitudes, por lo que ráfagas superiores pueden devolver 429; no promete veinticinco voces simultáneas.

S-F (avatares configurables y sus versiones) sigue como siguiente desarrollo; esta entrega solo mantiene la señal habla/reposo del avatar actual.


Verificación de la instalación principal: web 0.1.29 disponible, acceso del administrador y páginas de guía/changelog comprobados, catálogo Navegador/Piper y lectura de una respuesta propia existente superados sin crear mensajes ni conservar audio. Los tres motores anteriores siguen protegidos y se han verificado los 240 asistentes, versiones, mensajes, corpus, vectores, permisos y publicaciones conservados. Sin bloqueos de audio retenidos tras los ensayos.
