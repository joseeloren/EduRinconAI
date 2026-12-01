# Inferencia local de pruebas — GTX 1070

Perfil activo actualizado: **Qwen3.5-4B Q4_K_M** con llama.cpp b11683/Vulkan, contexto 8192, una generación por motor y --load-mode none. Nomic sigue en CPU (768 dimensiones); Qwen Coder 1.5B se conserva en CPU para versiones anteriores. La instalación completa, comparaciones, pruebas y recuperación están en [SPRINT_0_QWEN_GTX1070.md](SPRINT_0_QWEN_GTX1070.md). Este perfil no acredita 25 alumnos simultáneos ni activa visión, OCR o TTS local.

Usa npm start para supervisar web, trabajador y los tres motores locales; no lo combines con inference:start. Los nuevos chats usan la ficha disponible al iniciarlos; continuar un chat anterior conserva su modelo y corpus. Actualizar pesos no requiere reindexar si se mantiene el perfil Nomic.

## Registro histórico de la primera instalación (0.1.16)

La información siguiente describe la primera provisión y sus medidas puntuales; el perfil activo es el indicado arriba. install.ps1 es un inicializador y evita sobrescribir una instalación con modelos versionados. Para cambios exclusivos de pesos utiliza la operación --model-only documentada en el informe actual.

Configuración de esta instalación: Windows, GTX 1070 de 8 GB, Xeon E5-2650 v4, 16 GB RAM. vLLM no admite esta GPU; se usa llama.cpp b11683 con backend Vulkan, binario oficial y SHA-256 publicado en GitHub. Los pesos cuantizados Qwen2.5-Coder 1.5B y Nomic se copiaron de la caché local de modelos y se verificaron contra sus digest de origen. No se necesita ejecutar Ollama para servirlos. No se instaló el paquete CUDA de 660 MB ni se terminó de descargar Qwen 3B: se prefirieron los pesos existentes para una prueba utilizable.

## Arranque y archivos

- npm start arranca y supervisa los modelos, la web y el trabajador si LOCAL_INFERENCE_ENABLED=1. Detener el coordinador detiene sus hijos. No registra servicios ni tareas de Windows.
- npm run inference:start arranca solo los modelos; no lo ejecutes a la vez que el coordinador si este ya los supervisa.
- npm run inference:smoke ensaya ingesta y RAG real en una base temporal, con textos exclusivamente sintéticos y sin publicar datos. Elimina la base y el servidor de pruebas al finalizar.
- scripts/inference/install.ps1 prepara el ejecutable fijado y copias de pesos locales. Admite rutas GGUF explícitas para no depender de una caché Ollama. No descarga pesos automáticamente ni instala controladores.
- .local-inference/ está ignorado por Git y fuera de public. manifest.json identifica archivos y SHA-256; api-key contiene la clave privada. No copies esa clave a documentación o incidencias. env.before-llamacpp conserva la configuración anterior de esta instalación.

Puertos loopback: chat 8081 y embeddings 8082. API compatible con OpenAI; clave privada mediante archivo, sin valor en argumentos de proceso. Qwen usa GPU, una conversación en paralelo, contexto de 8192 tokens y Flash Attention desactivada. Nomic usa CPU, una petición y contexto 2048. El rechazo por exceso de contexto se muestra como fallo, sin truncamiento silencioso ni respaldo ficticio. No se asegura capacidad multiusuario ni aceleración CUDA: se verifica Vulkan con la GPU real.

## Integración

El catálogo incluye llamacpp / mentoria-qwen-coder-1.5b con revisión SHA-256 de los pesos. Las fichas existentes conservan el proveedor anterior para no reasignar conversaciones; su disponibilidad depende de aquel proveedor hasta guardar y revisar una ficha nueva. La variable global LLM_API_BASE_URL apunta a 8081 y EMBEDDING_API_BASE_URL a 8082. Los contenedores deben usar host.docker.internal para alcanzar estos servicios nativos; este despliegue utiliza la web nativa.

LLM_EMBEDDING_PREFIX_MODE=nomic-v1.5 añade search_document: al indexar y search_query: al buscar. Ambos prefijos forman parte de la huella de perfil. El modo none mantiene la identidad anterior para instalaciones sin prefijos. Un cambio exige reindexar, guardar otra ficha y abrir otra conversación. No se modifica la política extractive-v1 ni se rebaja su umbral para hacer pasar una prueba.

Los materiales de demostración se identifican como sintéticos. Este recorrido no acredita relevancia del corpus real, veracidad del documento ni validación pedagógica. Qwen Coder 1.5B es solo texto y de capacidad limitada; las citas no literales se rechazan aunque procedan de este modelo local.

Fuentes técnicas: https://github.com/ggml-org/llama.cpp/releases/tag/b11683 ; https://github.com/ggml-org/llama.cpp/tree/master/tools/server ; https://huggingface.co/nomic-ai/nomic-embed-text-v1.5 .

## Verificación de esta instalación

157 pruebas unitarias superadas. Recorrido real en base temporal: 13 comprobaciones, ingesta lista, respuesta documental con cita resuelta y abstención ante pregunta sin respaldo. Consulta positiva: 7150 ms; similitud 0.934. Se observaron aproximadamente 2120 MiB de VRAM ocupados durante la comprobación directa, con la GTX 1070 identificada como Vulkan0; la respuesta directa de 23 tokens tardó 2164 ms. Son medidas puntuales con una sola petición y texto sintético, no un compromiso de rendimiento. Las rutas de modelos rechazan peticiones sin clave. El panel Estado consulta los destinos de chat y embeddings por separado, sin ejecutar inferencia.

Detén los servicios antes de volver a ejecutar el instalador o sustituir pesos. Los registros locales de las comprobaciones no contienen conversaciones reales; evita habilitar registros verbosos al utilizar documentación privada.

Instalación activada en 0.1.16: verificados acceso de administrador, historial, guía y Estado con ambos servicios anunciados. Se comprobó que detener el hijo de embeddings cierra web y modelos, y que reiniciar el coordinador recupera los servicios. Demostración privada creada como borrador, con una fuente ficticia y sin publicar para alumnado. La pregunta natural «¿Qué código se utiliza para iniciar la práctica de redes?» produjo un extracto verificado con el código sintético LIMA-731. Gestión del ejemplo: /es/teacher/assistants/f6f78262-dc6c-4b7f-a8a9-ee6041a516ff . No se cambiaron las versiones de asistentes existentes.
