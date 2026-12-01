# Acceso RTX — comprobación del 20/10/2026 — 0.1.36

Se ha repetido el acceso autorizado al bastión `sites.escritorios.ieselrincon.es`, puerto externo 443, desde el equipo de aplicación. No se han cambiado claves ni credenciales, ni se ha desactivado la comprobación de identidad del servidor.

| Comprobación | Resultado observado |
|---|---|
| Resolución DNS A del bastión | Correcta |
| SSH con BatchMode, ConnectTimeout=15 y puerto 443 | Connection timed out, antes de autenticación |
| Segundo SSH con IPv4 explícito y las mismas restricciones | Connection timed out, antes de autenticación |
| HEAD HTTPS de la web publicada, límite de conexión 10 s y total 15 s | curl 28: conexión agotada a los 10 s |

No es un rechazo de clave pública: en estos intentos no se alcanza la fase de autenticación. El timeout no permite distinguir entre bastión indisponible, filtrado de red, ruta interrumpida u otra causa. Tampoco prueba por sí solo que el escritorio remoto esté apagado o que su SSH interno falle.

## Trabajo remoto pendiente

No se ejecutó ningún comando dentro del servidor. No se inventarió la RTX ni se desplegaron contenedores, descargaron pesos, modificaron asistentes o ejecutaron pruebas reales de alumnos. El acceso y el despliegue siguen pendientes; la capacidad local continúa en una generación y no se consideran validadas 25 sesiones GPU. El perfil `deploy/rtx/compose.yml` sigue siendo una preparación sin imagen/pesos validados en ese servidor.

Para desbloquear: comprobar disponibilidad del bastión y ruta al puerto externo 443 desde este equipo y que el escritorio Isard está disponible. Cuando responda SSH, verificar la sesión y el inventario real antes de elegir imagen/modelo. No cambiar al puerto externo 22 ni desactivar autenticación, verificación de host o aislamiento del motor como solución al timeout.

Después del acceso: seguir `deploy/rtx/README.md`, mantener motores con clave y puerto privado, guardar y verificar copia antes de cambiar la instalación, conservar versiones y validar RAG/calidad. Ejecutar el banco en su base sintética con embeddings y generación reales, ráfagas y al menos 30 minutos de 25 sesiones, recogiendo telemetría y percentiles. El resultado de una prueba sintética anterior no acredita la capacidad de la RTX.

## Actualización local

Versión 0.1.36 con guía administrativa, planes e historial actualizados. Compilación de producción correcta y cuatro pruebas de la guía superadas, incluida su separación por roles. No se ha modificado el esquema ni la configuración del motor o de los asistentes. El ensayo RTX no se ejecutó por el bloqueo de conexión descrito arriba.

La comprobación autenticada tras reiniciar confirmó versión 0.1.36 en Estado, guía e historial actualizados, capacidad local 1 sin pausas ni reservas pendientes/huérfanas y tres motores locales disponibles que rechazan consultas de modelos sin clave. `npm run version:check` confirma manifiestos, changelog y revisión de guía sincronizados.


Actualización posterior, 21/10/2026, entrega 0.1.44: SSH ya responde. Se reparó el controlador y se desplegó/ensayó un motor privado RTX. Este documento conserva el diagnóstico del 20/10; el estado actual y límites están en [S-C2 RTX real](SPRINT_C2_RTX_REAL.md).
