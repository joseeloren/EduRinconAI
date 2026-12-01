# Primer sprint: entrega de permisos y aislamiento (0.1.4)

Fecha: 15/10/2026. Esta entrega inicia el sprint y prioriza T02 y el contexto mínimo de T04; no declara completados todos los trabajos del sprint ni autoriza un pilotaje con datos reales.

## Reglas implementadas

| Recurso/acción | Administrador | Profesor | Alumno |
|---|---|---|---|
| Crear asistente | Puede elegir centro o dejarlo sin clasificar | Solo en su centro, propietario tomado de sesión | Denegado |
| Gestionar asistente/documentos/asignaciones | Global | Propietario y mismo centro | Denegado |
| Chat con asistente | Global | Propietario y mismo centro | Mismo centro y asistente público o asignado |
| Historial/quiz/conversación privada | Solo conversaciones propias | Solo propias y con acceso vigente al asistente | Solo propias y con acceso vigente al asistente |
| Publicar conversaciones originales | Denegado | Denegado | Denegado |
| Biblioteca compartida | Global | Propios/compartidos dentro de su centro | Denegado |
| Directorio de alumnos para asignación | Aprobados del centro del asistente | Aprobados del centro propio/del asistente propio | Denegado |
| Debug global de documentos | Permitido | Denegado | Denegado |

Las decisiones se aplican en el servidor. Las acciones de crear, actualizar y eliminar asistentes usan el mismo servicio que las APIs y vuelven a comprobar permisos en cada invocación. Ocultar botones no es una autorización.

`centreId` de asistentes y prompts se conserva en el recurso; no depende de dónde esté su propietario en el futuro. El docente que cambia de centro pierde acceso al recurso anterior. Los cambios de centro y aprobación se vuelven a leer al validar las sesiones. Una asignación antigua nunca permite acceder a otro centro.

Los recursos sin centro fallan de forma cerrada: solo administración puede gestionarlos. En Asistentes, el administrador puede asignar centro a un asistente sin clasificar. No se permite mover un asistente ya clasificado entre centros: requiere crear una copia revisada. Las cuentas antiguas sin centro deben completarse desde Usuarios. Un recurso antiguo sin centro no se hace visible automáticamente al asignar más tarde un centro a su propietario.

Los asistentes públicos son públicos **dentro de su centro**, no globalmente. Los resúmenes de asistentes para alumnos no incluyen las instrucciones privadas. Los documentos originales se gestionan exclusivamente por propietario/administración; el acceso futuro a citas del RAG necesita su propia API de referencias autorizadas.

Los enlaces antiguos de conversaciones no permiten leer mensajes de otras personas aunque `is_public` continúe almacenado por compatibilidad. El propietario conserva una vista privada de solo lectura si mantiene acceso al asistente. El botón de publicación de originales se ha retirado.

El proxy opcional de inferencia escucha por defecto en loopback, exige `API_PROXY_TOKEN` privado de al menos 32 caracteres para inferencia/modelos y rechaza orígenes de navegador salvo configuración explícita. `/health` no ejecuta inferencia. El token del proxy no es una contraseña de usuario ni debe exponerse al frontend. Si la aplicación utiliza este proxy como proveedor, su credencial de servidor debe coincidir con el token; no es necesario activar el proxy para usar el proveedor local directamente.

## Migración y despliegue

1. Con PostgreSQL disponible, ejecutar `npm run db:migrate:isolation` antes de arrancar el código nuevo.
2. La migración añade centro e índices en asistentes/prompts y clasifica los recursos cuyo propietario ya tiene centro en el momento de la primera ejecución.
3. Un marcador transaccional impide que repetir la migración vuelva a clasificar recursos siguiendo movimientos posteriores del propietario.
4. Los recursos no clasificables se conservan sin centro. No se borran usuarios, conversaciones, documentos ni asignaciones.
5. Compilar y reiniciar con `npm run build` y `npm start` (puerto 3301).

La migración se ha aplicado en la instalación local. El estado académico/grupos completo se sigue desarrollando en T04; esta entrega añade el límite persistente de centro y la propiedad, no matrículas, módulos ni actividades.

## Pruebas reproducibles

- `npm test`: 93 pruebas unitarias del producto. Vitest limita su suite a `lib` y `app`; los tests del código externo bajo `tmp-research` no se ejecutan como si fueran tests de la aplicación.
- `npx tsc --noEmit`: comprobación de tipos.
- `npm run build`: compilación de producción.
- `npm run test:security:integration`: 64 comprobaciones HTTP/SQL sobre una base de datos temporal con dos centros, varios docentes/alumnos, un administrador, una cuenta pendiente y recursos sin clasificar.
- `npm run version:check`: coherencia de manifiestos e historial.

La prueba integrada requiere PostgreSQL local con pgvector y permiso para crear una base de pruebas, y una compilación de Next existente. Utiliza una contraseña aleatoria en memoria y datos sintéticos. Crea su propia base `mentor_security_<fecha>_<pid>`, un servidor en puerto libre y los elimina al finalizar incluso si falla una aserción. No borra ni reutiliza la base configurada como destino de los fixtures. No llama al LLM: las denegaciones de chat/quiz se comprueban antes de inferencia.

Cobertura de integración: autenticación/aprobación; filtrado de asistentes y alumnos; ocultación del prompt; rechazo de asignaciones, documentos y edición por terceros; prompts compartidos; suplantación del centro; lectura de históricos ajenos en páginas; enlaces antiguos; publicación de originales; relación chat-asistente; debug; sesiones tras cambio de centro/revocación; migración repetida; acceso administrativo e historial de versiones.

CI prepara PostgreSQL/pgvector y ejecuta versiones, tests, tipos, build y la suite integrada. El funcionamiento en CI remoto depende de que se ejecute el workflow tras publicar los cambios; esta entrega verifica la ejecución local, no afirma una ejecución remota.

## Pendiente del primer sprint

- T01: inventario de evidencias, responsables nominales, protocolo e instrumentos aprobados por coordinación y responsables de datos. No pueden darse por aprobados mediante código.
- T02/T16: auditoría persistente de acciones/exportaciones, protección operativa contra intentos repetidos, cuotas completas y revisión del ciclo de vida de datos. Esta entrega limita tamaño de documentos/avatares y valida configuraciones, pero no implanta un sistema completo de control de abuso.
- T03: copia/restauración real documentada, supervisión del proceso, HTTPS para centros y objetivos de continuidad. Crear una base sintética para tests no equivale a restaurar una copia de producción.
- T04/T05/T09: matrículas/grupos/módulos/actividades, configuración versionada y diseño de telemetría.
- T06/T07: corpus sintético de recuperación, RAG activo, citas y estados de ingesta fiable. El RAG sigue sin activarse en esta entrega.
- T12: instrumentos iniciales antes de ampliar uso con alumnado.
- Los modelos 3D estáticos y los avatares subidos bajo `public/models` siguen siendo recursos de presentación públicos; no se deben usar como almacenamiento de información privada. Trasladar uploads a almacenamiento privado queda pendiente, aunque su gestión por API exige rol docente/administrativo.

La puerta G0 del plan no queda cerrada con esta entrega: además del aislamiento probado, requiere protocolo aprobado y restauración verificada antes de utilizar datos reales en el piloto.
