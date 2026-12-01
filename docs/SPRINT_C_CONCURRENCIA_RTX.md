# S-C — Concurrencia y operación en RTX

Entrega técnica 0.1.27. La aceptación real en RTX sigue pendiente: el 19/10/2026 Jose indica que el servidor aún no es accesible y pide dejarlo pendiente hasta que lo esté.

## Implementado

- Migración 0011: configuración operativa, reservas y auditoría en PostgreSQL. Una cola compartida entre procesos, una solicitud por cuenta, límite global y por motor físico, espera y ejecución acotadas, tamaño de historial y salida limitados. Chat y cuestionarios comparten cuota.
- Posición y cancelación en ES/EN. Rechazo de ID duplicado sin reejecución ni duplicación de mensajes. No se reintenta ni cambia el modelo automáticamente. Historial anterior y versiones de asistentes conservados.
- Comprobación de aprobación y ámbito docente/centro/asistente/conversación al admitir, mantener la reserva y guardar el resultado. La respuesta se recoge completa antes de guardarla y entregarla; no hay streaming progresivo al navegador. Los mensajes de usuario admitidos se conservan si falla la generación.
- Lease, heartbeat y fencing de escritura. Una reserva abandonada en ejecución pasa a ORPHANED y **sigue ocupando capacidad**. Administración puede recuperarla solo en drenaje, sin ejecuciones activas y tras confirmar que el backend ha terminado. La aplicación nunca reenvía automáticamente un trabajo huérfano.
- Estado administrativo con recuentos, proveedor/modelo/revisión observados y controles de drenaje, pausa de ingesta y recuperación. La cola registra referencias y tiempos, no prompts. Tokens cuando el proveedor los declara; no se inventan valores ausentes. Metadata y auditoría sin política automática de borrado en este sprint.
- Ingesta detenida entre fragmentos, checkpoints persistentes y reanudación sin consumir un intento por pausa. El drenaje del chat y la pausa de ingesta son independientes.
- Perfil Docker RTX sin activar, inventario privado y validación estática de imagen por digest/pesos por commit. Banco real preparado con base sintética y dos procesos; procedimiento en [deploy/rtx/README.md](../deploy/rtx/README.md).

## Límites y operación

Predeterminados: capacidad global 1; cola 50; espera y ejecución 300 s; salida 2048 tokens; historial enviado 24000 caracteres. La duración de ejecución se toma al comenzar a atender, sin incluir la espera. Los límites de caracteres no sustituyen al tokenizer ni garantizan que quepa el contexto total del modelo.

El catálogo añade `maxConcurrency` por ruta, predeterminado 1, y `admissionGroup` para agrupar direcciones/alias sobre una misma GPU. La dirección canónica se agrupa automáticamente; alias con diferentes hosts deben ser agrupados por el operador. El menor límite activo de esa ruta y el global se aplican simultáneamente. Se atiende FIFO entre rutas elegibles: una ruta llena no bloquea a otro motor disponible. La ingesta puede pausarse para reservar recursos.

No se ha instalado vLLM en la GTX 1070. Se conservan llama.cpp/Qwen3.5-4B, embeddings y el modelo histórico. No hay selección final de modelo RTX, balanceo/failover, promesa de rendimiento ni despliegue multinodo. La cancelación se propaga a la conexión de inferencia; la terminación efectiva del kernel y la liberación de memoria deben comprobarse en RTX.

## Validación

`npm test`, `npm run test:inference:integration`, `npm run test:security:integration -- --rag`, `npm run test:operations:integration`, tipos, build, guía y consistencia de versión. Los ensayos usan bases temporales; no generan encuestas, mensajes o publicaciones reales.

Resultados: 220 pruebas unitarias, 42 comprobaciones de admisión, 321 de permisos/RAG, 49 de satisfacción y 27 de copia/restauración, todas superadas. También se comprobó que el banco RTX rechaza el inventario GTX y que el perfil rechaza una imagen sin digest. La copia privada previa se restauró en un destino nuevo antes de aplicar la migración.

El ensayo funcional de admisión usa dos servidores de aplicación y un proveedor **simulado**: matriz 1/5/10/20/25/30/50, cuotas, cancelación, sobrecarga, plazos, error de proveedor, revocación de permisos, acceso cruzado a estado/fuentes, RAG de dos centros, cuestionarios, drenaje, caída de proceso, recuperación y pausa/reanudación de ingesta. El informe privado está en `.local-inference/sprint-c-load-report.json`. No mide GPU ni acredita 25 alumnos en RTX.

## Pendiente cuando haya acceso

1. Inventario remoto y conectividad privada; fijar runtime/CUDA, modelo, pesos/revisión, licencia y límites de contexto reales.
2. Revisar calidad y abstención del RAG con docentes. Ejecutar el banco de carga real y registrar recursos del host, percentiles, cola, errores y tokens. Ensayo sostenido de 25 alumnos y ráfagas por encima del límite; pactar objetivos de servicio.
3. Medir cancelación dentro del motor, agotamiento de VRAM, pérdida de red y reinicio de GPU. Comprobar que las huérfanas impiden sobreasignación y que no aparecen respuestas tardías ni duplicadas.
4. Elegir un solo nodo si cumple; evaluar separación de servicios o réplicas solo si las medidas lo justifican. Balanceador, detección de salud, conmutación, pérdida de nodo y capacidad degradada requieren una entrega adicional y su ensayo.

S-C queda con **controles técnicos entregados y aceptación de capacidad pendiente**, no cerrado como capacidad de aula validada.
