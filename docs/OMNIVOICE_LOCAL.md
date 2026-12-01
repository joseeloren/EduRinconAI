# OmniVoice adicional: instalación y validación

Estado: motor instalado y probado en Isard, con servicio privado independiente y arranque automático habilitado. No sustituye Piper ni cambia las voces de asistentes existentes. No se ha certificado calidad percibida ni concurrencia de 25 usuarios con OmniVoice.

## Componentes

- Motor oficial: https://github.com/k2-fsa/OmniVoice (código Apache-2.0).
- Pesos: https://huggingface.co/k2-fsa/OmniVoice (CC-BY-NC, atribución y uso no comercial).
- Revisión, tamaños y SHA-256 fijados en `data/omni-voices.json`: 11 archivos, 3.267.467.171 bytes. El instalador verifica cada archivo y conserva tarjetas/licencias. Si la salida IPv6 del servidor no funciona, admite OMNIVOICE_DOWNLOAD_IPV4=1 o OMNIVOICE_DOWNLOAD_CURL=1 (curl por IPv4), sin cambiar DNS ni TLS del sistema.
- Python aislado; OmniVoice 0.2.1, Transformers 5.3.0, Torch/torchaudio 2.8.0. Entorno CUDA 12.8 probado en la RTX PRO 6000 Blackwell.
- Se integra directamente el motor utilizado por VoiceStudio, no se instala su aplicación completa.

## Procedimiento reproducible en Isard

1. Comprobar `df -h`, RAM, `nvidia-smi`, cargas actuales y espacio para modelo, entorno, imagen y recuperación. No podar imágenes ni borrar modelos anteriores para hacer sitio.
2. Crear directorio privado del modelo y fichero de entorno con permisos restrictivos. El usuario del contenedor (node, UID 1000 en la imagen base) debe poder leer los archivos verificados. Definir `OMNIVOICE_MODEL_DIR` y ejecutar `npm run tts:omni:install`. El instalador descarga únicamente archivos oficiales fijados y reanuda partes privadas; no se descarga durante la síntesis.
3. Construir `scripts/tts/Dockerfile.omnivoice` usando una imagen base retenida y registrar su digest y `installed-packages.txt`. El entorno `/opt/omnivoice` es independiente de Piper.
4. En un archivo privado, generar `OMNIVOICE_API_KEY` aleatoria de al menos 32 caracteres. Definir `OMNIVOICE_IMAGE`, `OMNIVOICE_ENV_FILE` y `OMNIVOICE_MODELS` para `scripts/tts/compose.omnivoice.yml`. No publicar el puerto 8091: escucha solo en 127.0.0.1, con autenticación. Compose propone reinicio automático, una GPU y un límite por proceso del 8 % de su memoria; debe validarse con Qwen activo. No es una reserva de VRAM.
5. Ejecutar pruebas de transporte y evaluación real antes de activar selección. Configurar privadamente la aplicación con `OMNIVOICE_ENABLED=1`, `OMNIVOICE_URL=http://127.0.0.1:8091` y la misma clave. Recrear la aplicación conservando las imágenes anteriores. Incorporar el compose al servicio de arranque existente y comprobar reinicio; en esta instalación se utiliza la unidad separada mentoria-omnivoice.service, habilitada y comprobada mediante reinicio del servicio, sin reiniciar toda la máquina.
6. Verificar creación de asistentes con las cuatro voces, lectura autorizada y denegación de acceso ajeno; comprobar Piper, cancelación, memoria y tiempos con Qwen. La salud HTTP solo prueba servicio y archivos. Evaluar pronunciación y naturalidad con oyentes antes de uso en clase. No hay prueba de 25 usuarios de OmniVoice todavía.

## Pruebas locales

`npm run tts:omni:test` comprueba transporte autenticado, cola y cancelación con un trabajador sintético. Los tests Vitest de `lib/tts` comprueban catálogo, permisos, versión fijada, configuración inmutable y ausencia de sustitución automática de voz.

Para síntesis real, usar un entorno con las dependencias indicadas, modelo verificado, `OMNIVOICE_DEVICE=cpu` (solo ensayo local) y el servicio privado. Con su URL/clave en el entorno, ejecutar `npm run tts:omni:evaluate`. Guarda cuatro WAV originales y un informe en `.local-inference/omnivoice/evaluation`, fuera de rutas públicas. Comprueba PCM mono de 24 kHz, duración, señal, tamaño y huellas; no mide inteligibilidad ni calidad percibida. No usa conversaciones reales.

El primer ensayo detectó instrucciones de voz no admitidas por la versión 0.2.1; se sustituyeron por atributos oficiales (`female`/`male`, `young adult`, `moderate pitch`). La firma utiliza `language`, no el argumento de CLI `language_id`. La carga real del modelo en CPU se verificó. Tras corregir los atributos, el ensayo CPU agotó el plazo de 120 segundos; no produjo una muestra válida y no acredita síntesis operativa. En RTX se completaron cuatro muestras válidas de unos 5,6 s: primera petición 3,97 s y siguientes 0,31 s, con aproximadamente 2874 MiB de VRAM del trabajador y los motores Qwen conservados. El informe incluye cero oyentes: no certifica inteligibilidad ni calidad percibida.

Se corrigió también PDEATHSIG: en Linux depende del hilo creador, y terminaba el trabajador al cerrarse el hilo HTTP. Ahora un vigilante comprueba la identidad del proceso padre; parada/cancelación siguen terminando y recogiendo el trabajador. Las cuatro peticiones consecutivas reales comprueban su reutilización.

El disco presentado por Isard pasó a 500 GB. growpart y resize2fs ampliaron /dev/vda2 sin borrar datos; Ubuntu muestra 492 GiB de sistema de archivos y unos 234 GiB libres durante la instalación. No se borraron imágenes ni modelos anteriores.

## Comportamiento y límites

Cuatro perfiles de atributos sintéticos ES/EN, femenino/masculino, con semilla fija. No identifican personas y pueden variar de timbre entre fragmentos. La biblioteca privada permite además referencias de la propia voz, grabadas o subidas con transcripción exacta y autorización; véase VOCES_PERSONALES.md. La generación por instrucciones en español es experimental. Desde 0.1.70 la voz se elige al crear o editar: el cambio se guarda en otra versión, restaurar recupera la voz histórica y cada chat conserva su versión. Elegir un perfil nuevo exige catálogo válido y, para OmniVoice, servicio disponible; conservarlo permite editar otros campos sin depender del motor. Restaurar una voz histórica no requiere encender el motor, aunque su audio lo necesitará. Las respuestas guardadas del propio chat pasan por la cola y autorización existentes; el navegador no envía texto libre ni decide voz/fuente al sintetizar.

Un trabajador residente, hasta ocho solicitudes admitidas, plazo de 120 segundos incluyendo espera/carga. Cancelar o agotar plazo termina y recoge el trabajador antes de liberar el turno. La siguiente solicitud carga de nuevo el modelo. No se guardan audios de chats ni se envían a terceros; los WAV de evaluación son sintéticos y privados. El fallo conserva texto y muestra error, sin pasar a Piper automáticamente.

## Retirada y recuperación

Desactivar `OMNIVOICE_ENABLED`, recrear aplicación y detener únicamente el servicio OmniVoice. Conservar modelo, clave privada, imágenes y versiones. No convertir ni borrar asistentes históricos: los OmniVoice conservan texto/configuración, sin audio mientras el servicio esté retirado. Piper y Navegador siguen disponibles para sus asistentes. La integración inicial no requería migración SQL; la biblioteca de referencias personales de 0.1.72 añade la migración0020, que se conserva aunque se retire el motor.

Validación de integración: 138 comprobaciones en una base sintética, dos procesos web y motores Piper/OmniVoice reales. La base se eliminó al finalizar. LLM/embeddings simulados: no certifica capacidad del aula con Qwen. Se verificaron las cuatro voces por API, propiedad del chat, entradas estrictas, edición/restauración sin cambiar voz y las regresiones de cola, cancelación y revocación de Piper. También pasaron 134 tests de voz/avatares/cola, 9 de guía, 4 de transporte y TypeScript.

0.1.70 modifica la política de edición anterior: fuente, voz y velocidad inicial editables por el responsable autorizado, con nuevas versiones e historial conservado. Sin migración SQL ni reescritura de asistentes o chats existentes.
