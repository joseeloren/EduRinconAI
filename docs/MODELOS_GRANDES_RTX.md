# Modelos grandes para pruebas en Isard

Entrega 0.1.56. Se añaden dos motores de texto al catálogo sin cambiar los asistentes ni sus versiones anteriores. El único tutor de hardware conserva su modelo hasta que su responsable guarde otra ficha y abra un chat nuevo.

| Modelo | Pesos Q4_K_M | Contexto del motor | Uso |
| --- | --- | --- | --- |
| Qwen3.5 35B-A3B | 22.016.023.168 bytes | 16.384 tokens | MoE, prueba individual |
| Qwen3.5 27B | 16.740.812.704 bytes | 16.384 tokens | Denso, prueba individual |

El manifiesto `data/rtx-large-models.json` fija repositorio, revisión, tamaño y SHA-256. Las revisiones GGUF declaran Apache 2.0. Fuentes originales: [Qwen 35B-A3B](https://huggingface.co/Qwen/Qwen3.5-35B-A3B) y [Qwen 27B](https://huggingface.co/Qwen/Qwen3.5-27B). Cuantizaciones: [35B-A3B fijado](https://huggingface.co/unsloth/Qwen3.5-35B-A3B-GGUF/tree/bc014a17be43adabd7066b7a86075ff935c6a4e2) y [27B fijado](https://huggingface.co/unsloth/Qwen3.5-27B-GGUF/tree/3221f178a6b842d04f1fb42f1c413534adcc0a6a).

Se reutiliza llama.cpp/CUDA por el digest instalado `sha256:7ace076c9ffdbc18e94e4b47255c7eff853adb59089fdf5c5b7dc60a2c1ac5fc`. No se actualizan silenciosamente imagen ni pesos. El overlay `deploy/rtx/compose.large-models.yml` utiliza loopback 8085/8086, clave privada, usuario sin privilegios, raíz de solo lectura y registros acotados. `restart: always` y la unidad de producción incluyen ambos motores en el arranque. No se publican puertos de inferencia.

`configure-large-models.py` comprueba pesos y alias antes de añadir las rutas; la vista previa no cambia el entorno. `--apply` guarda una copia privada de app.env y conserva todas las rutas existentes. La web debe recrearse para leer el catálogo. Ambos modelos grandes comparten el grupo de admisión `rtx-large-tests`, capacidad uno. Los motores 4B e histórico siguen disponibles. La GPU es compartida: estas pruebas pueden afectar sus latencias.

Uso: Configuración y versiones → seleccionar el modelo grande → guardar → Probar chat → conversación nueva. Las conversaciones anteriores mantienen su modelo y fuentes. No cambia el corpus, el perfil de embeddings, la publicación ni los permisos. No se necesita reindexar o migrar el esquema. El tutor mantiene 40 mensajes/10.000 caracteres aunque el runtime disponga de más contexto. OCR y Piper son servicios separados; no se instala proyector visual ni se activa pensamiento extendido.

El ensayo `scripts/inference/test-large-models.mjs` restaura una copia privada en una base `mentor_large_<timestamp>`, prepara allí un tutor sintético y crea sus versiones a través de la API autenticada. Ejecuta nueve turnos por modelo con RAG, memoria del servidor, cambio de tema, petición de solución y riesgo eléctrico. Elimina únicamente esa base al terminar. Los informes son privados; no se modifican versiones o chats de producción. No acredita 25 alumnos, superioridad general de un modelo ni calidad pedagógica independiente.

Validación en Isard: imagen de aplicación `e8a0ca0a9881`, compilación y tipos correctos; 20 pruebas unitarias de catálogo/configuración/tutor y 81 comprobaciones HTTP con 18 turnos entre ambos modelos, embeddings y RAG reales. La base de ensayo se eliminó. Tras cargar ambos motores y conservar los anteriores, la GPU usaba 51.969 MiB de 97.887 MiB y el disco tenía 29 GiB disponibles; son observaciones puntuales, no máximos garantizados. El ensayo no acredita concurrencia de aula con estos modelos.

La primera verificación detuvo la instalación porque el manifiesto transcrito tenía una cifra duplicada en cada SHA-256. Se corrigieron contra los metadatos de las revisiones fijadas y se repitió la verificación completa antes de arrancar o registrar las rutas. No se cargaron pesos sin verificar. Los diagnósticos y los informes de las conversaciones sintéticas quedan en el directorio privado `evidence-large-models-0156/` y en `backups/` del servidor.

Desplegado: web y ambos motores saludables, unidad de inicio habilitada y pausas de admisión/ingesta restauradas a false. Las huellas de la ficha actual, dos versiones y cantidad de un asistente coinciden antes y después. La API de modelos rechaza acceso sin clave (401) y el login público respondió 200. La comprobación del navegador en el dominio principal mostró ambas opciones nuevas y la guía 0.1.56; captura privada `.local-inference/large-models/guia-modelos-isard.png`. No se realizó un reinicio completo de la máquina.
