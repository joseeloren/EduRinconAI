# Sprint 2: operación y restauración — 0.1.6

Fecha: 15/10/2026. Prioridad siguiente tras el aislamiento de la entrega inicial: T03 y su validación transversal T21. La entrega desarrolla operación comprobable; no declara cerrados todo T03 ni la puerta G0.

## Implementado

- Panel Estado para el administrador: PostgreSQL/pgvector y migración, catálogo de modelos sin inferencia, almacenamiento, memoria y tiempo de proceso, copia y restauración con estados independientes. Sin datos se muestra explícitamente.
- Incidencias técnicas persistentes, autor tomado de sesión, descripción e impacto y resolución fechada que no se sobrescribe después del cierre. Acceso exclusivo administrativo por API y página.
- Migración 0003 y secuencia versionada 0000–0003 con transacción, bloqueo y huellas. Instalación vacía y adopción del esquema existente verificadas.
- Copia consistente de PostgreSQL mediante instantánea, con recuentos de tablas, vectores y adjuntos; copia de avatares y manifiesto con SHA-256. Directorio privado excluido de Git e imagen Docker.
- Restauración de prueba únicamente en destinos nuevos creados por la invocación, comprobación de recuentos/pgvector/avatares, rechazo de corrupción y rutas externas, y limpieza tras éxito y fallo. Nunca se sobrescribe la base operativa.
- Dockerfile y perfiles app/inference, arranque con migraciones, comprobación HTTP de vida, reinicio y persistencia. El perfil de IA no provisiona modelos ni configura GPU o voz local.
- Guía administrativa ampliada y manual técnico de operaciones. Versión, changelog y revisión de la guía sincronizados.

## Evidencia local

- 108 pruebas unitarias del producto.
- 14 comprobaciones operativas PostgreSQL/Docker: copia/restauración real de fixtures, mensajes, adjuntos, vectores, cuentas y avatares; corrupción, rutas, fallos y limpieza.
- 93 comprobaciones HTTP/SQL de aislamiento, incluyendo página/API de operaciones, incidencias, persistencia y resolución.
- Copia privada de la instalación local del 15/10/2026: restauración separada verificada de 21 tablas y 5 avatares en 16.018 ms. Se conserva el original y la copia privada; los destinos temporales del ensayo se eliminan. El tiempo observado es de ese ensayo y equipo, no un RTO comprometido.
- Tipos, compilación de producción nativa y Linux/Docker y coherencia de versiones comprobados. Imagen 0.1.6 construida y ensayo de contenedor superado con base sintética: migraciones, vida HTTP, versión/guía, API protegida, usuario sin privilegios root, uploads escribibles y editor 3D en montaje de solo lectura. Los recursos del ensayo se eliminan.
- La inspección visual en el navegador no se completó: su política bloqueó la pestaña de error que quedó durante el reinicio. El acceso autenticado por HTTP al panel, guía e historial sí se verificó.

La documentación operativa detallada está en [OPERACIONES_Y_COPIAS.md](OPERACIONES_Y_COPIAS.md). Los volcados y datos personales no se adjuntan como evidencia pública.

## Límites y siguiente trabajo

La puerta G0 sigue pendiente del protocolo T01 y de validación operativa: responsables nominales, programación/retención y copia externa protegida, HTTPS de acceso a centros, objetivos de continuidad acordados y ensayos periódicos. Una restauración local satisfactoria no sustituye esos acuerdos.

No se afirma una ejecución de CI remoto, monitorización histórica, GPU, capacidad de inferencia ni voz offline. El estado del proveedor puede indicar error cuando el servicio configurado no está disponible; no se sustituye por otro proveedor automáticamente. La comprobación de vida HTTP no acredita la salud de dependencias.

La recuperación real no se automatiza como una sobrescritura desde la web; requiere un destino nuevo y validación técnica antes de cambiar la conexión. Pausa escrituras/cambios de esquema para una copia completa coherente con los archivos, y conserva configuración privada/modelos por separado.

Continúan pendientes del primer bloque T02/T16 auditoría completa de acciones/exportaciones, límites de intentos y ciclo de datos. Tras acordar el protocolo, los siguientes desarrollos del plan son contexto curricular T04, configuración versionada T05 e ingesta/RAG T06/T07; las fuentes no se activan como parte de este sprint.

La instalación de dependencias informa de avisos de seguridad heredados (incluida la versión actual de Next.js). Su revisión y actualización siguen pendientes antes de exponer el servicio a redes externas; el perfil Docker de esta entrega publica los servicios en loopback y no acredita una revisión completa de dependencias.
