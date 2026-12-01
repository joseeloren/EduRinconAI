# S-C3 · Carga mixta en Isard · 0.1.47

## Resultado y alcance

El 22/10/2026 se completaron 30 minutos con 25 alumnos sintéticos independientes, repartidos entre dos centros, en una base temporal y dos procesos web. Hubo **4881 ciclos sostenidos**, cero errores de texto o voz, 4881 OCR verificados y 4881 respuestas con evidencia del documento propio y sin el marcador del otro centro. Cada ciclo descarga todos sus fragmentos WAV y verifica el formato. Las cuentas y la base de ensayo no se mezclan con producción.

| Medida sostenida | Resultado |
|---|---:|
| Duración observada | 30.185 min |
| Ciclos mínimos/máximos por alumno | 192/199 |
| P95 texto completo con RAG/OCR | 1.554 s |
| P95 primer WAV desde pedir voz | 9.449 s |
| P95 ciclo completo | 10.545 s |
| P99 ciclo completo | 11.774 s |
| Máximo primer WAV | 10.504 s |
| Máximo ciclo | 12.017 s |
| Fragmentos WAV descargados | 4881 |

Qwen3.5 4B Q4_K_M en la RTX PRO 6000 de 96 GB, nomic 768, OCR Tesseract español/inglés y Piper español en CPU. Cada alumno encadena una captura clara PNG de 1800×900, RAG y voz sin pausas de lectura/escucha. Se emplean los límites de producción: 2048 tokens máximos, 24000 caracteres y 300 segundos de espera/ejecución del chat; las respuestas efectivas son cortas y el corpus se repite.

El tráfico de carga es local dentro de Isard. No mide WiFi, Internet, bastión hacia alumnos, 25 navegadores, descargas de avatares ni reproducción/escucha. No valida visión nativa, PDF simultáneo, imágenes difíciles, contextos extensos, respuestas de 2048 tokens, otros modelos ni SLO de un aula real. El informe mantiene certifiesCapacity=false. El sostenido usa una candidata basada en 0.1.46 con el código de esta entrega; se compara ese código con la imagen final y se repite una ráfaga mixta al publicar 0.1.47.

## Defectos encontrados y corrección

La ráfaga inicial de 25 imágenes rechazó 21 por OCR_BUSY. Una segunda ráfaga sin imágenes respondió los 25 RAG, pero rechazó 15 audios por VOICE_QUEUE_FULL. Se sustituyen el lector único con rechazo inmediato y la cola anterior de voz por admisión compartida y acotada entre procesos, cuatro trabajadores por servicio en Isard, 32 admitidos y 120 segundos máximos de espera incluida la reserva SQL. Sin configuración adicional se conserva un trabajador, con 32 admitidos y 120 segundos.

Una primera corrección por sondeo pasó la ráfaga pero mostró adelantamientos y esperas próximas a 80 segundos en el sostenido. Se detuvo y conserva como parcial, no aceptado. La corrección final espera con bloqueos PostgreSQL por turno de trabajador; no compite por sondeos. No promete un orden global de terminación entre los cuatro trabajadores. La voz mantiene una solicitud por usuario. Cancelación o retirada de permisos detiene la espera/proceso antes de liberar su cupo; las reservas SQL tardías se devuelven. No se cambia de modelo ni fuente de voz automáticamente.

## Recursos y comprobaciones

Series de equipo completo, incluyendo calentamiento y drenaje: CPU media 26.9 %, pico 34.2 %; RAM disponible mínima 105.8 GiB; VRAM máxima 12.9 GiB; temperatura GPU máxima 48 °C. Máximos observados: 4 OCR, 4 Piper, 16/25 admitidos OCR/voz y 62 conexiones SQL. Son contadores del host compartido, no consumo aislado ni estimación para otros modelos. Todas las series cubren el sostenido; se observó un máximo de 1 solicitud de chat de producción concurrente. Las medidas incluyen esa actividad del equipo compartido.

Pruebas del código: 405 comprobaciones unitarias/UI en 69 archivos, tipos TypeScript y 106 comprobaciones HTTP/SQL de inferencia en Linux. Incluyen permisos entre centros, cancelación, límites, reservas tardías y orden de tres voces llegadas a dos procesos que esperan el mismo trabajador. La cancelación del chat real tras el sostenido pasó sin mensajes tardíos. La guía y figura agregada están restringidas por perfil; los informes brutos y perfiles privados no se publican.

## Repetición y operación

Ejecutar npm run inference:rtx:benchmark -- <perfil-privado.env> --run --mixed-25 --cancel-probe. Requiere inventario reciente y motores reales; crea/elimina únicamente su base sintética. --baseline solo ejecuta la ráfaga diagnóstica de 25; --voice-25 aísla RAG/voz y --smoke no acredita 30 minutos. No ejecutar otros bancos en la GPU durante la medición. Conservar informes JSON, series SQL/CPU/GPU y zona horaria de nvidia-smi; no incluir .env, claves, cookies ni volcados en las evidencias públicas.

Configurar OCR_CONCURRENCY/TTS_CONCURRENCY=4, OCR_QUEUE_LIMIT/TTS_QUEUE_LIMIT=32 y OCR_QUEUE_WAIT_MS/TTS_QUEUE_WAIT_MS=120000 en deploy.env de Isard; environment del compose prevalece sobre app.env. Recrear app y comprobar Estado operativo. Todas las instancias de una misma base deben compartir perfil. Los alias históricos siguen a una generación y sus versiones no se reasignan: crear, revisar y publicar una versión nueva si se quiere la ruta RTX de 25 plazas.

Evidencias privadas remotas: /home/isard/mentoria-production/evidence-mixed (diagnósticos y parcial) y evidence-mixed-fair (sostenido final y monitores). Evidencias agregadas locales: .local-inference/mixed/validation.json. Validación reproducible: node scripts/inference/validate-mixed.mjs <directorio-privado> con soak-final.json, baseline-25.json, voice-baseline-25.json, queues-final.ndjson, resources-final.ndjson, gpu-final.csv y gpu-offset.txt. Produce validation.json sin publicar los originales. Gráfica administrativa: data/guide-images/rtx-mixta.jpg, reproducible con scripts/inference/plot-mixed.py a partir de ese agregado. No hay migraciones SQL nuevas ni cambios retroactivos de asistentes, documentos o versiones.

Pendientes: escucha humana, SLO y aceptación docente en aula, red y navegadores de alumnos, OCR difícil/ingesta de PDF concurrente, visión nativa, contexto largo y otros modelos, fallos de hardware y multinodo.

## Verificación final de publicación

La imagen Linux 0.1.47 compiló correctamente. Coinciden las cinco huellas del código efectivo del sostenido y de la imagen final (cola multimedia, OCR, Piper, estado operativo y banco de carga). La ráfaga posterior de 25 alumnos pasó 25/25 ciclos completos con imagen/OCR, RAG y WAV en esa imagen. Las 125 comprobaciones HTTP de indicadores, privacidad y guía pasaron, incluida la denegación docente de la nueva figura. Las 18 pruebas finales de guía/colas/estado y TypeScript pasaron; la ejecución inicial de Vitest en el aislamiento Windows falló antes de cargar pruebas por permisos de caché y se repitió fuera de ese aislamiento.

El primer lanzador de la integración de guía intentó crear .env.local dentro de la raíz inmutable de la imagen y terminó antes de crear la base. Se corrigió el montaje del banco para proporcionar su configuración privada en modo lectura; no se amplían los permisos de la imagen ni se incluyen secretos en ella.

Antes de activar se creó backup-1792627813508-c428d4437cc6 y se verificó su restauración en otra base: 53 tablas, cinco archivos, 9811 ms, destino de ensayo eliminado. Se pausó admisión/ingesta y se comprobó ausencia de chat/OCR/voz activos. Se conservan la imagen y fuente anteriores, la configuración privada y las copias. No hubo migración SQL nueva.

Tras activar 0.1.47, ambos dominios HTTPS pasaron login administrativo real, guía y changelog, protección anónima, catálogo sin claves y estado operativo. La guía administrativa contiene nueve figuras y la docente cinco; el perfil confirmado es 4/32/120 para OCR y Piper. Se restauró la configuración anterior de admisión: capacidad 25, pausas false. Los recuentos mantienen 240 asistentes, 791 versiones, 20 migraciones y 53 tablas. No quedan bases sintéticas RTX, de admisión ni de indicadores. Contenedor healthy con reinicio always y Docker/Caddy/unidad de producción habilitados; no se repitió el reinicio completo de la VM, ya probado en 0.1.46.
