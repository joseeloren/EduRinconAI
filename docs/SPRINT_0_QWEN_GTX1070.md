# S-0: Qwen local para GTX 1070

Entrega técnica de la versión 0.1.24. Fecha: 16/10/2026. Instalación y comprobaciones funcionales completadas; no acredita validación pedagógica ni 25 alumnos concurrentes.

## Resultado

Perfil elegido: **Qwen3.5-4B Q4_K_M**, llama.cpp b11683/Vulkan en GTX 1070 de 8 GB, Windows y 16 GB de RAM. Contexto 8192, una generación por motor, 99 capas solicitadas para descargar a GPU (todas las disponibles), seis hilos y Flash Attention desactivada. Pensamiento desactivado en este perfil de selección estructurada. Se utiliza --load-mode none: la carga sin mmap redujo la presión observada sobre memoria del sistema. El indicador noMmap del manifiesto se traduce a esa opción del ejecutable fijado; --no-mmap no es una opción nativa de b11683.

Los GGUF se descargaron con revisión y SHA-256 fijados y se verificaron antes de cargar/activar. Qwen3.5-9B también quedó descargado y probado; no se anuncia como servicio. Cabe en VRAM, pero dejó un margen de compromiso de memoria virtual estrecho en este equipo antes de añadir web, embeddings e histórico. Se priorizó un perfil que mantiene esos servicios y las pruebas de RAG con margen. No se concluye que 4B sea universalmente superior a 9B ni que la diferencia sea solo velocidad.

El modelo 4B tiene alias mentoria-qwen35-4b-q4km, huella 00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4 y revisión del repositorio e87f176479d0855a907a41277aca2f8ee7a09523. Nomic permanece en CPU, con 768 dimensiones y el mismo perfil/prefijos; no se ha reindexado el corpus por cambiar el LLM. Los pesos base son de Qwen y los GGUF de Unsloth, una conversión de terceros; no se presenta esa conversión como publicación oficial de Qwen.

## Comparación y corrección del selector

| Ensayo sintético | Contexto | Resultado del criterio inicial | VRAM máxima observada |
|---|---:|---:|---:|
| Qwen2.5-Coder 1.5B, selector anterior | 4096 | 13/14 | No registrada en ese ensayo |
| Qwen3.5-4B, selector anterior, mmap | 8192 | 13/14 | 3757 MiB |
| Qwen3.5-9B, selector anterior, mmap | 8192 | 11/14 | 5865 MiB |
| Qwen3.5-9B, instrucción de unicidad, sin mmap | 8192 | 13/14 | Consultar informe privado |
| Qwen3.5-4B, esquema limitado a IDs recuperados, sin mmap | 8192 | 14/14 | 3579 MiB |

La columna de resultados mezcla revisiones del protocolo, indicadas expresamente: no es una comparación aislada de pesos. El criterio positivo exige la primera frase de solución esperada y literal; una selección descriptiva de 4B contenía el dato correcto en administración, pero no cumplía esa preferencia. En 9B se detectaron dos citas con el mismo identificador; los filtros las rechazaban. Aclarar la instrucción no bastó siempre. Un mapa fijo de cuatro IDs permitía que el modelo confundiera apartados con fuentes ausentes.

El selector final usa un objeto con una propiedad por **ID realmente recuperado**, cuyo valor es un único extracto o null. El esquema de generación impide duplicar identificadores e introducir los de fuentes inexistentes. La verificación sigue rechazando textos no literales, fuentes fuera del manifiesto, hashes incompatibles, retirada o pérdida de autorización. Se conservan umbral 0,65, topK 4, límites de cita 20–1000 caracteres y evidencia extractive-v1. La lectura del formato anterior de selecciones permanece para compatibilidad; las evidencias almacenadas no cambian de estructura. No se debilitaron las comprobaciones de cita ni se modificaron los materiales para hacer pasar los ensayos.

La muestra final comprende once casos (uno por ciclo de referencia), ausencia de respaldo, instrucción adversaria y salida general en español. Los controles automáticos de esa salida general solo comprueban formato básico; no acreditan corrección conceptual. La respuesta sobre RAID aún requiere matices, y no se declara calidad académica validada. Las selecciones positivas del ensayo final tardaron 1415–2737 ms, mediana 1641 ms; excluyen búsqueda vectorial/autenticación. El muestreo de memoria cada segundo incluyó escritorio y procesos presentes; no mide exclusivamente pesos ni garantiza capturar picos más breves.

## Versiones, datos y motores anteriores

Se añadieron nuevas fichas a 240 asistentes mediante --model-only. Se verificó por huellas que las 551 versiones previas, revisiones, chats/mensajes, originales, vectores, ámbitos, publicación y aprobación permanecen intactos. Las fichas cambian proveedor/modelo/revisión; conservan modo de consulta y corpus en lugar de capturar fuentes nuevas. No se publica ni reactiva automáticamente.

El motor actual sirve en loopback 8081, Nomic en 8082 y Qwen Coder 1.5B histórico en CPU en 8083. Los tres exigen clave privada; el supervisor los comprueba antes de iniciar la web. El catálogo puede fijar baseURL por modelo, oculto a las respuestas públicas del catálogo; una revisión no permitida falla sin sustituirla por otra. Se conserva el peso anterior y una copia privada de entorno/manifiesto e informes en .local-inference/config-history. El inicializador original se niega a sobrescribir una instalación con modelos versionados.

El ensayo de conversación histórica usó un chat temporal de un asistente sintético, fijado a su versión anterior. Respondió con mentoria-qwen-coder-1.5b, resolvió sus citas y mantuvo la ficha actual separada; 24750 ms. Se eliminó solo ese chat temporal. Los históricos cuyo modelo nunca se registró mantienen su limitación de lectura; no se inventa una revisión de pesos.

## Evidencias y límites

- 186 pruebas unitarias y tipos/compilación correctos.
- 25 comprobaciones integradas del cambio conservador, con rollback, concurrencia e idempotencia, y conservación de consulta libre mediante --model-only.
- Batería integrada completa previa: 369 comprobaciones sintéticas; tras los cambios del selector, 319 comprobaciones específicas de permisos/RAG también correctas. El simulador se actualizó para el contrato de entrada sources[].quote; un primer ensayo con el campo obsoleto text falló. Otro ensayo inicial se agotó esperando un estado de ingesta; su repetición completa terminó correctamente.
- RAG real: 13 comprobaciones en una base nueva desechable, vector de 768 dimensiones, respuesta con cita protegida y abstención. Consulta positiva 7415 ms; la base se eliminó.
- 69 + 170 fuentes existentes verificadas como listas, con vectores completos, corpus propio, privacidad y versiones previas; consultas positivas en cuatro centros y once ciclos, con dos preguntas sin respaldo que se abstuvieron. No se afirma haber consultado individualmente los 239 ejemplos.
- Copia privada reciente anterior al cambio: restauración verificada en un destino separado, 32 tablas y 5 avatares. No se restauró sobre la base de la aplicación ni hubo cambios de esquema.

S-0 es una provisión funcional de pruebas. No certifica carga de aula, exactitud general, visión/OCR, TTS local o evaluación docente. Los asistentes siguen compartiendo motor y mantienen su corpus aislado. El perfil sirve texto: no se ha instalado un proyector visual.

## Repetición y operación

1. Desde la raíz del proyecto, node scripts/inference/download-qwen.mjs qwen35-4b --parallel=64 descarga y reanuda partes privadas. El parámetro ajusta conexiones de descarga, no alumnos ni ranuras de generación. No se reemplaza una revisión registrada diferente en el mismo archivo.
2. Con el coordinador detenido, node --import tsx scripts/inference/benchmark-qwen.mjs --file=.local-inference/models/Qwen3.5-4B-Q4_K_M.gguf --label=qwen35-4b-8k-loadnone-map-v4 --context=8192 --no-mmap ensaya en loopback 8084. El wrapper traduce esa opción a --load-mode none. Informes privados con pesos, configuración, tiempos y citas exclusivamente sintéticas.
3. Crear copia con npm run backup:create y verificar con npm run backup:verify -- <id>.
4. node scripts/inference/activate-qwen.mjs qwen35-4b --benchmark=qwen35-4b-8k-loadnone-map-v4 presenta vista previa con pesos e informe válidos. Aplicar con --apply --backup=<id>, servicios detenidos. Guarda la configuración anterior antes del cambio.
5. Capturar huellas con node scripts/inference/check-qwen-upgrade.mjs --capture; npm run assistants:upgrade -- --model-only --backup=<id>; verificar con el mismo comprobador --verify. No sobrescribir una captura existente. La migración inicial sin --model-only conserva su comportamiento distinto de capturar fuentes y exigir RAG.
6. npm start inicia los tres motores, web y trabajador. No iniciar inference:start a la vez. npm run inference:smoke usa una base nueva desechable; materials:check y references:check verifican los ejemplos y eliminan sus propios chats temporales. node scripts/inference/check-historical-qwen.mjs comprueba la versión anterior registrada.

Para volver a un despliegue previo, detener el coordinador y revisar las copias privadas de entorno/manifiesto. Los pesos anteriores no se borran. Restaurar configuración no revierte fichas: crear un borrador desde la versión anterior y seguir revisión/publicación. Las fichas que apunten a un motor retirado fallarán hasta disponer de él o seleccionar expresamente una ficha disponible; no hay reasignación silenciosa. No restaurar la base existente como ensayo de reversión.

Fuentes: [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B), [Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B), [Unsloth 4B GGUF](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF), [Unsloth 9B GGUF](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF) y [llama.cpp b11683](https://github.com/ggml-org/llama.cpp/releases/tag/b11683). Revisiones y huellas de descarga en data/inference-candidates.json.
