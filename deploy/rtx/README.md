# RTX PRO 6000 de 96 GB y producción en Isard

Estado 0.1.46: la aplicación, PostgreSQL, embeddings, OCR y voz están desplegados en Isard. Ambos dominios HTTPS abren el login. Ver [despliegue de producción](../../docs/DESPLIEGUE_ISARD_PRODUCCION.md) para operación, pruebas, conservación de datos y límites. La configuración activa se basa en compose.production.yml, Dockerfile.app, Caddyfile.production y mentoria-production.service. Las secciones siguientes conservan el historial de preparación; la página temporal ya fue sustituida por la aplicación.

## Publicación HTTPS pendiente de traslado (0.1.45)

El dominio web real es `a4642b4f-1d72-4a94-bc7a.6e2792ab74af.sites.escritorios.ieselrincon.es` (punto antes del último bloque; el identificador SSH conserva los guiones). El 21/10 se verificó el certificado existente de Let's Encrypt, válido hasta el 17/01/2027, sin desactivar la validación TLS. Caddy conserva la gestión automática y el almacén de certificados.

El proxy previo apuntaba a Ollama en 11434 y devolvía 403. Se conserva su configuración en `/var/backups/mentoria-https-20261021/Caddyfile.before`. La configuración temporal `Caddyfile.pending` se validó antes de instalarla en `/etc/caddy/Caddyfile` y recargar Caddy. Muestra una página de preparación con HTTP 503, sin caché, también para rutas API. No equivale a la aplicación desplegada: web, BD, embeddings, OCR y voz siguen pendientes del traslado tras ampliar disco (8,5 GB libres de 100 GB). Caddy ya está habilitado al arranque; el escritorio debe permanecer encendido en IsardVDI.

Al completar el traslado, sustituir el respond temporal por el proxy al puerto de la aplicación después de comprobar datos, permisos y dependencias. Nunca apuntar el sitio público a una API de inferencia ni copiar claves privadas al repositorio. Conservar los certificados y validar la configuración antes de recargar. El antiguo Caddyfile no es un destino de reversión apropiado para la aplicación, porque publicaría nuevamente el proxy a Ollama.

Estado actualizado 21/10/2026: **motor RTX privado desplegado y perfil de texto/RAG medido durante 30 minutos con 25 usuarios sintéticos**. SSH y GPU operativos tras instalar el controlador abierto y reiniciar. Se utiliza llama.cpp/CUDA 13 con Qwen3.5 4B, conservando el laboratorio GTX y modelos remotos previos. La aplicación/BD y embeddings siguen en Windows; no se migra la web al dominio del servidor. No es aceptación de cualquier modelo/contexto ni de voz/OCR a 25. Detalle y evidencias: [S-C2 RTX real](../../docs/SPRINT_C2_RTX_REAL.md). El timeout del 20/10 se conserva como registro histórico.


## Perfil llama.cpp desplegado (S-C2)

La plantilla es compose.llamacpp.yml. Copiarla a un directorio privado independiente (en esta instalación /home/isard/mentoria-rtx/compose.yml), junto con models/Qwen3.5-4B-Q4_K_M.gguf, api-key (0600) y deploy.env. Las rutas relativas de volumen se resuelven respecto al archivo compose: no ejecutar la plantilla en su carpeta del repositorio con archivos privados en otro lugar. Usuario del contenedor 1000, igual al propietario de los archivos de esta instalación; verificarlo en otro host. LLAMACPP_IMAGE debe contener el digest oficial registrado en S-C2. Verificar SHA-256 antes de arrancar.

Desde ese directorio privado: docker compose --env-file deploy.env -f compose.yml up -d --wait. El healthcheck explícito apunta a 8000, porque el heredado de la imagen apuntaba a 8080. No se modifica Caddy ni se publica el API en el dominio web. /v1/models, /props y /slots requieren la clave; /health solo comprueba respuesta momentánea. Acceso de aplicación por túnel SSH, con host conocido y puertos locales ligados a 127.0.0.1.

El perfil privado de ensayo usa RTX_RUNTIME=llamacpp, LLAMACPP_IMAGE por digest, RTX_MODEL_REVISION (commit HF), RTX_WEIGHTS_SHA256 (GGUF) y alias/revisión idénticos al catálogo. La ruta lleva maxConcurrency=25 y admissionGroup=rtx-node-1. El catálogo de aplicación permite apiKeyEnv específico por modelo sin alterar la clave de los modelos anteriores. Las fichas no se reasignan automáticamente.

El coordinador npm start admite RTX_SSH_TUNNEL_PROFILE con JSON privado host/user/port/localPort/remotePort. Reconecta el transporte sin reenviar solicitudes de IA ni cambiar de modelo. No incluye contraseñas ni acepta opciones SSH arbitrarias. Usa claves existentes y StrictHostKeyChecking=yes; no puede registrar una identidad nueva automáticamente.

Calidad: npm run inference:rtx:quality -- <perfil.env> --run. Banco: npm run inference:rtx:benchmark -- <perfil.env> --run. --smoke limita a 1/5 usuarios y no prueba 30 minutos; --cancel-probe comprueba cancelación real mediante la API del alumno y slots del backend llama.cpp. No mezclar con otro ensayo que use esa GPU.

Inventario Linux: python3 scripts/inference/inventory-rtx.py <nuevo archivo privado.json>. Telemetría Linux CPU/RAM/red: monitor-rtx.py <archivo.ndjson nuevo> <marcador de parada>; la existencia del marcador termina la medida. monitor-client.mjs hace lo mismo para CPU/RAM de aplicación con destinos bajo .local-inference. Muestrear nvidia-smi y slots, conservando solo contadores, no prompts. El gráfico se genera con plot-rtx.py desde un informe completo y CSV GPU; el script rechaza un sostenido incompleto. No incluir perfiles .env ni claves en la copia de informes.

## Perfil mixto medido (0.1.47)

4881 ciclos completos de 25 alumnos ficticios durante 30 minutos, con RAG, una captura OCR y descarga Piper. Corregidos rechazos y adelantamientos; sin errores en el sostenido. Ver [S-C3](../../docs/SPRINT_C3_CARGA_MIXTA_ISARD.md) para evidencia y límites. La carga es de backend local, sin acreditar red/aula, visión nativa, PDF simultáneo ni escucha.

El compose de producción configura cuatro OCR y cuatro Piper, 32 admitidos por servicio y 120000 ms de espera. Ajustar OCR_CONCURRENCY, OCR_QUEUE_LIMIT, OCR_QUEUE_WAIT_MS, TTS_CONCURRENCY, TTS_QUEUE_LIMIT y TTS_QUEUE_WAIT_MS en deploy.env; environment prevalece sobre app.env. Recrear app, verificar Estado operativo y usar el mismo perfil en todas las instancias de una base. Los límites de ejecución OCR/Piper y uno de voz por usuario se conservan. El catálogo histórico sigue a una generación; usar una versión nueva con ruta RTX para grupos de 25. No cambiar cupos durante un ensayo.
