# S-C2 — Despliegue y ensayo real RTX

Entrega 0.1.44, 21/10/2026. Se conserva el laboratorio GTX 1070 y el historial de asistentes. El acceso SSH externo por 443 ya responde. El motor GPU se despliega en el servidor, mientras la aplicación y los embeddings de esta prueba siguen en Windows; no se migra la base real ni se sustituye la web existente del servidor.

## Reparación del host

La VM expone una RTX PRO 6000 Blackwell Server Edition, pero inicialmente `nvidia-smi` no podía comunicarse con el controlador. Se observó `nouveau` y no había controlador NVIDIA utilizable. Ubuntu 26.04 recomendó `nvidia-driver-595-open`. Se guardaron configuraciones de módulos y lista de paquetes en `/var/backups/mentoria-rtx-20261021/`, se instaló el controlador abierto 595.99.02 y el módulo precompilado para 7.0.0-38-generic mediante paquetes firmados de Ubuntu.

El intento de inicialización después de instalar mostró `unexpected WPR2 already up` y `RmInitAdapter failed`, tras el fallo previo de GSP con nouveau. Sin modelos ni sesiones de usuario activos se reinició la VM. El arranque limpio produjo una GPU operativa de 97 887 MiB y módulos NVIDIA, sin nouveau cargado. No se modificó el hipervisor ni se deshabilitó comprobación de host SSH. No se eliminaron los modelos remotos Gemma y Llama ya existentes.

## Despliegue privado fijado

- Docker 29.1.3 de Ubuntu y NVIDIA Container Toolkit 1.20.1-1 del repositorio oficial firmado. Configuración previa conservada; no se añadió el usuario al grupo Docker.
- `ghcr.io/ggml-org/llama.cpp@sha256:7ace076c9ffdbc18e94e4b47255c7eff853adb59089fdf5c5b7dc60a2c1ac5fc`, amd64, CUDA 13, versión observada `b11783-339f3242c`.
- Qwen3.5-4B Q4_K_M, repositorio `unsloth/Qwen3.5-4B-GGUF`, revisión `e87f176479d0855a907a41277aca2f8ee7a09523`; SHA-256 `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4`. Licencia declarada Apache 2.0 en la ficha de esa revisión. Es la misma cuantización local ya comparada; el runtime/backend es distinto y no permite atribuir diferencias solo a la GPU.
- Alias nuevo `mentoria-rtx-qwen35-4b-q4km`, 25 slots de 4096 tokens (102400 de contexto total), continuous batching y flash attention. Generación sin pensamiento habilitado. No se declara visión nativa ni projector.
- Directorio `/home/isard/mentoria-rtx`, modelos de solo lectura, contenedor sin privilegios adicionales, usuario 1000, raíz de solo lectura y logs limitados, sin registrar prompts.
- API con clave aleatoria en archivo privado y puerto publicado únicamente como `127.0.0.1:8000`. Acceso desde Windows mediante SSH con comprobación de host, clave existente y listener `127.0.0.1:18081`. Consultas sin clave devuelven 401.
- La imagen heredaba un healthcheck al puerto 8080. Se detectó el falso estado unhealthy durante el ensayo y se preparó una comprobación explícita al puerto 8000 para aplicar en drenaje después del ensayo. La corrección no cambia imagen, pesos ni parámetros del modelo. El estado HTTP de salud no acredita disponibilidad histórica ni capacidad de aula.

El inventario observó 32 hilos CPU y unos 8,5 GiB libres de disco después del despliegue. No se instalaron pesos mayores ni vLLM sobre ese espacio limitado. Este perfil demuestra un recorrido con un modelo conocido, no la selección óptima para aprovechar 96 GB. Ampliar almacenamiento/modelos requiere otra validación.

## Herramientas y límites

`inference:rtx:check` y `inference:rtx:benchmark` admiten ahora `RTX_RUNTIME=llamacpp` con imagen oficial por digest, revisión HF y huella GGUF; mantienen el perfil vLLM anterior. El inventario debe ser coherente, operativo y de las últimas 24 horas. La revisión del modelo del catálogo debe coincidir con el GGUF declarado.

El banco guarda checkpoints e informe parcial al fallar. Se conservó un primer fallo de preparación sin muestras, y se repitió en una base nueva. No se le atribuye capacidad ni se mezcla con el ensayo completado. Las métricas se separan por fase/tamaño; una respuesta RAG solo cuenta si la evidencia almacenada tiene estado grounded, documento esperado del alumno y procedimiento sintético esperado, sin la referencia del centro ajeno. Esto mejora la anterior comprobación basada solo en buscar una palabra en el transporte HTTP.

`inference:rtx:quality` ejecuta cinco casos sintéticos, en extracción, generación con contexto y control sin corpus, guardando solicitudes/respuestas y vectores privados. Resultado inicial: 15 respuestas sin truncamiento observado; extracción con 3/3 coincidencias literales y 2/2 abstenciones esperadas, incluida inyección documental. No son puntuaciones de utilidad ni revisión ciega/docente.

El banco completo usa dos procesos de Next, PostgreSQL sintético separado, 50 cuentas ficticias y dos centros. Ráfagas 1/5/10/20/25/30/50 y rondas de 25 durante al menos 30 minutos. Embeddings nomic de 768 dimensiones en CPU local y generación real en RTX remota. Hasta 256 tokens de salida, 12000 caracteres de entrada, preguntas/corpus cortos repetidos y cachés calientes. Las cifras no extrapolan a contextos largos, salidas de 2048 tokens, otros modelos, voz, OCR o visión. La primera salida útil es la respuesta completa; no se mide primer token ni renderizado de navegador.

La telemetría GPU cubre preparación/carga, los slots se muestrean cada 250 ms y CPU/RAM/red se añadieron durante el ensayo: sus marcas de tiempo indican cobertura parcial del host y no deben presentarse como cobertura completa de los 30 minutos. No se calculan costes ni consumo del equipo completo a partir de potencia GPU.

## Integración de aplicación

Un modelo puede declarar `apiKeyEnv` propio, junto a su `baseURL`, conservando claves/destinos anteriores del mismo proveedor. Los nombres de variables y direcciones siguen excluidos de las opciones enviadas al cliente. Si falta la clave específica no se envía la del proveedor histórico por error.

El catálogo preparado añade el alias RTX bajo llama.cpp para mantener el mismo transporte JSON de la selección RAG. No se reasignan ni se publican fichas automáticamente. El docente debe guardar una versión nueva, revisar/publicar y comenzar conversación nueva para usar el motor. Las conversaciones existentes conservan sus versiones. Tras completar el ensayo y comprobar la instalación se habilita el límite global 25; cada ruta local conserva su límite 1 y la ruta RTX tiene máximo 25. Los demás valores previos se conservan. Esta cota técnica no promete el mismo p95 con cualquier tarea ni reasigna a RTX asistentes antiguos.

`RTX_SSH_TUNNEL_PROFILE` permite al coordinador levantar un supervisor del túnel con perfil privado de cinco campos. No admite contraseña ni opciones arbitrarias; usa BatchMode, host conocido y ambos extremos en loopback. Reconecta el transporte con espera acotada y nunca reenvía inferencias. Se comprobó una caída/reconexión en un puerto separado sin perturbar el ensayo. La pérdida de transporte no provoca selección de otro modelo ni reintento de una tarea.

`--smoke` del banco hace solo ráfagas 1/5, marca ese alcance y no sustituye al sostenido. `--cancel-probe` observa primero actividad GPU real, cancela mediante la API del alumno y comprueba estado, slots y ausencia de respuesta tardía; su resultado debe revisarse aparte. Los ensayos sintéticos nunca cambian el control de inferencia de producción.

## Pendientes

Aceptar objetivos de servicio con docentes y ampliar corpus/tareas; validar contexto largo, otros modelos, carga mixta sostenida de OCR/voz/visión, agotamiento de VRAM y reinicio/pérdida de GPU. Revisión humana/ciega de utilidad y protocolo de datos siguen pendientes. No se entrega balanceo entre nodos, failover ni aceptación general de 25 alumnos en cualquier configuración. Los resultados se guardan privados y el gráfico de la guía es administrativo.

## Fuentes técnicas

- [NVIDIA: módulos abiertos y Blackwell](https://developer.nvidia.com/blog/nvidia-transitions-fully-towards-open-source-gpu-kernel-modules/).
- [Ubuntu: instalación de controladores](https://ubuntu.com/server/docs/how-to/graphics/install-nvidia-drivers/).
- [NVIDIA Container Toolkit: instalación y Docker](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html).
- [llama.cpp: imágenes oficiales](https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md) y [API del servidor](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md).
- [Modelo y revisión utilizados](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/tree/e87f176479d0855a907a41277aca2f8ee7a09523).

## Resultados registrados

Ensayo completo: .local-inference/rtx-benchmark-1792590586489-4780.json. Duración sostenida 1 800 091 ms; 11 475 solicitudes, cero errores; 5967/5967 respuestas RAG verificadas, p50 3371 ms, p95 4364 ms, p95 cola 2033,419 ms y p95 ejecución 2996,706 ms. Con ráfagas: 11 616 solicitudes, 6042 respuestas RAG, cero errores y p95 4381 ms. Ráfaga de 25: p95 4043 ms; de 50: 7821 ms. La telemetría GPU tiene 2038 muestras, cubre el sostenido completo y observa 7889 MiB de pico, utilización máxima 92 % y temperatura máxima 49 °C. Muestreo de slots: pico 25, sin errores.

Recursos parciales (equipo completo, no proceso): servidor 1017 muestras, CPU media 2,14 % y máximo 3,75 %, memoria disponible mínima 109 193,94 MiB; Windows 917 muestras, CPU media 22,26 % y máximo 55,95 %, memoria disponible mínima 2161,34 MiB. Sus marcas de tiempo empiezan durante el sostenido; no representan el período entero ni aíslan consumo de aplicación. No se calculan costes/energía a partir de estos datos.

Cancelación real: informe rtx-benchmark-1792592764084-37468.json. Se observó actividad antes de cancelar; DELETE 200, respuesta 499, estado CANCELLED, cero slots activos y cero mensajes de asistente tras espera de estabilidad. Carga breve 1/5: seis respuestas, sin errores. Prueba mixta inicial rtx-benchmark-1792592861440-37580.json: cuatro respuestas 200 y dos rechazos 429 en seis consultas, dos síntesis Piper 200; no acredita 25 mixtas. Se detectó y corrigió en nuevas solicitudes el registro genérico MODEL_ERROR de errores del lector, conservando ImageError.code (OCR_BUSY); el test de exclusión verifica tanto respuesta como auditoría.

Copia previa a aplicar el catálogo: backup-1792592648400-c543de66e5cb (0.1.43), restauración correcta de 53 tablas y cinco avatares en destino separado (74 375 ms), eliminado al terminar. Configuración privada previa de aplicación conservada localmente; la copia de informes excluye perfiles y claves.

Regresión final: 401 pruebas unitarias/UI en 68 archivos, correctas. TypeScript previo correcto; el build final vuelve a validarlo. El gráfico administrativo fue revisado visualmente; no expone alumnos reales ni se entrega a docentes por la API de imágenes.

## Comprobación de entrega

El healthcheck corregido quedó healthy después de recrear el contenedor drenado; imagen, pesos, slots y contexto se conservan. Compilación 0.1.44 y tipos correctos, con los avisos previos de Next/next-intl, Browserslist e importación de versión en analítica. Prueba posterior con clave de proveedor deliberadamente distinta y clave específica del modelo: rtx-benchmark-1792593453589-39656.json, seis respuestas correctas, cuatro RAG verificadas y cancelación real correcta. Verifica que el catálogo por modelo usa su clave, sin depender de la clave histórica.

Integración: 124 comprobaciones de indicadores, banco, guía e imágenes por roles y 81 de admisión/OCR/visión, incluidas causa OCR_BUSY en respuesta y auditoría. Bases sintéticas eliminadas. Las pruebas de admisión de esta suite usan proveedor simulado y no se suman como pruebas GPU; el OCR/PDF es real. El sostenido GPU se acredita solo por su informe independiente.

Instalación actual: 20 migraciones, 53 tablas, 240 asistentes y 791 versiones; cero casos/respuestas/revisiones sintéticas en el banco real. Historial anterior de mensajes, fuentes, vectores, aprobaciones y publicación verificado sin cambios. Capacidad global 25, rutas locales 1, pausas restauradas; los demás controles previos conservados. Modelos anteriores y catálogo legado intactos; el alias RTX es adicional. No se crean ni publican fichas por cambiar el catálogo.

Guía 0.1.44 y ocho figuras administrativas verificadas por SHA-256, HTML/Markdown autónomos e inspección visual en navegador; docentes reciben cinco figuras y no el gráfico ni instrucciones operativas RTX. La captura de la guía publicada está guardada como evidencia privada. No se han añadido secretos a la guía ni al historial.

Una apertura nueva de SSH venció al conectar después del sostenido. La sesión de control y el motor por el túnel existente siguieron operativos (HTTP 200); el siguiente SSH IPv4 conectó. No se atribuye causa al incidente ni se desactivó seguridad. Esto es distinto del fallo de controlador inicial y no generó errores en el sostenido.

Archivo privado de evidencias: backups/rtx-validation-0.1.44-20261021.zip, 18 archivos más manifiesto, todos verificados leyendo el ZIP y sus SHA-256. SHA-256 del ZIP: c4a4c3160d3164e6735057d9f1156fd0ce0ae9b5e230539df567f1776e1d7390. Incluye informes completos/parciales, contadores, calidad, imagen/inventario, gráfico y captura publicada; excluye perfiles, claves, configuraciones privadas y pesos. El gráfico fuente sigue en data/guide-images, protegido por la API de guía administrativa.
