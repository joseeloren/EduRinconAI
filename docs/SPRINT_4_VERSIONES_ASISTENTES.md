# Sprint 4: configuración y versiones de asistentes — 0.1.11

Implementa T05 sobre los permisos y el contexto curricular de T02/T04. No acredita G0 ni aprobación organizativa de T01.

## Funciones

Ficha con finalidad, nivel, estilo de ayuda, límites, notas sobre fuentes, actividad/módulo, responsable, mensaje inicial literal, proveedor/modelo permitido, revisión declarada y temperatura. La recuperación permanece explícitamente desactivada; las notas no habilitan RAG.

Cada guardado crea una instantánea inmutable. Un borrador nuevo conserva la publicación anterior hasta la nueva validación. El propietario envía a revisión; solo administración publica o solicita cambios con motivo. Publicar exige contexto y ficha completos y un responsable aprobado del centro. Desactivar retira acceso sin borrar evidencias. Restaurar una configuración crea otro borrador con procedencia y motivo.

Las conversaciones nuevas fijan su versión; cada ejecución de chat, saludo o quiz registra esa referencia y su estado, sin copiar el contenido a un dataset paralelo. Chat y quiz utilizan el mismo resolvedor de proveedor/modelo. El saludo se sirve literalmente sin inferencia. Una temperatura cero se respeta. Las versiones de modelos son las declaradas por operación; no se acredita una identidad de pesos si no hay digest/revisión verificado.

## Migración y datos anteriores

0006_assistant_versions.sql añade versiones, decisiones y ejecuciones, campos de publicación y vínculo opcional en chats. Los triggers de PostgreSQL impiden actualizar o borrar versiones y decisiones. No se edita ninguna migración previa.

Los asistentes anteriores quedan como borradores sin publicación automática. Conservan configuración, propiedad, documentos y asignaciones; deben completar ficha, guardar y someterse a revisión. Las conversaciones antiguas conservan mensajes y versión desconocida; su próxima ejecución fija una versión disponible entonces. No se atribuye esa versión a inferencias históricas desconocidas.

Desactivar no borra conversaciones. La eliminación explícita de una conversación propia conserva su comportamiento anterior y elimina sus registros técnicos de ejecución junto con ella; las versiones y decisiones del asistente permanecen.

## Proveedores permitidos

Sin configuración adicional, la lista contiene LLM_MODEL_NAME y utiliza LLM_API_BASE_URL / LLM_API_KEY. LLM_ALLOWED_MODELS admite una lista separada por comas de IDs instalados. No descarga modelos ni acredita calidad o disponibilidad.

ASSISTANT_PROVIDERS_JSON permite un array de objetos con id, label, baseURL, apiKeyEnv y models. Cada modelo tiene id, label y revision (opcional, nula si no se declara). Ejemplo sintético de estructura:

~~~json
[{"id":"local","label":"Servidor local","baseURL":"http://localhost:11434/v1","apiKeyEnv":"LLM_API_KEY","models":[{"id":"modelo-instalado","label":"Modelo validado","revision":"digest-o-revision-verificada"}]}]
~~~

Las claves residen en las variables referenciadas por apiKeyEnv, nunca en las fichas ni en el catálogo web. Los docentes no escriben endpoints ni claves. No hay cambio automático de proveedor si se retira una opción o falla una ejecución. Una nueva revisión declarada debe publicarse como configuración nueva; la operación debe conservar los modelos históricos que necesiten seguir ejecutándose y no reasignar un alias a un destino con otra política de datos sin revisión.

## Verificación

Pruebas unitarias de configuración, catálogo, privacidad y permisos. Ensayo HTTP/SQL con proveedor OpenAI compatible simulado en loopback: aprobación, versiones, concurrencia editorial, saludo literal sin inferencia, modelos distintos, temperatura cero, continuidad de conversaciones, quiz, errores y desactivación. Copia/restauración de configuración y evidencias con inmutabilidad conservada. Resultados: 135 pruebas unitarias superadas; 278 comprobaciones HTTP/SQL superadas, con dos proveedores compatibles simulados y dos modelos; 17 comprobaciones operativas superadas. Comprobación de tipos, compilación de producción y coherencia de versión/guía correctas. Los ensayos utilizan bases y archivos sintéticos aislados y los eliminan al finalizar.

## Límites y continuación

La publicación administrativa es una validación explícita, no una evaluación independiente de rúbricas T08. No se activan RAG T06/T07, embeddings por asistente, telemetría investigadora T09, cohortes ni analíticas educativas. No se han publicado asistentes reales automáticamente ni se han inventado revisiones anteriores.

## Instalación local

Copia preventiva privada creada antes de la migración. Migración aplicada y repetida de forma idempotente; siete entradas verificadas en el registro. Los recuentos de todas las tablas previas coinciden con la copia anterior. Servidor de producción reiniciado en el puerto 3301. Verificados por HTTP acceso del administrador, creación y gestión de asistentes, historial de versiones, catálogo permitido, guía y changelog 0.1.11. No se publicaron asistentes anteriores ni se ejecutó inferencia con conversaciones reales durante las comprobaciones.
