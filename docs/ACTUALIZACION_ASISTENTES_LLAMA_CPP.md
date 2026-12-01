# Actualización conservadora a llama.cpp — 0.1.17

Herramienta administrativa de una sola transacción, con bloqueo global y de asistentes. No añade esquema ni modifica migraciones. Ejecutar npm run assistants:upgrade:preview antes de aplicar. Crear una copia privada con npm run backup:create y pasar su identificador a npm run assistants:upgrade -- --backup=backup-.... Se verifica el inventario/huellas de la copia antes de escribir. El informe queda en .local-inference/assistant-upgrade-applied.json, fuera de public y de Git.

Solo la cuenta administradora reservada y aprobada puede actualizar; se vuelve a comprobar en PostgreSQL. El destino llamacpp/modelo/revisión debe estar permitido en el catálogo. Se captura el perfil de embeddings actual y solo fuentes actuales completas, autorizadas y compatibles; no se envía contenido al proveedor ni se reindexa automáticamente. El proceso no renueva autorizaciones documentales ni traslada recursos entre centros.

Las versiones registradas no se modifican. Se crea un nuevo borrador desde la última ficha, con source_version_id y decisión MIGRATE. Conserva estado habilitado, propietario, publicación y permisos; un estado DISABLED se conserva. La publicación anterior sigue atendiendo al alumnado hasta validación de la nueva. Repetir con el mismo modelo/corpus no duplica versiones.

Donde faltan versiones, se conserva una copia histórica de los campos recuperables. Donde faltan vínculos en chats, se añade una copia histórica específica y se vinculan solo los chats sin versión. No se atribuye un modelo desconocido: legacy-unrecorded / modelo-no-registrado identifica el límite. Los mensajes no se modifican y esos historiales quedan de consulta; el chat y el quiz rechazan continuar sin modelo verificable y la interfaz ofrece una conversación nueva. Los chats ya versionados no cambian.

El proceso no inventa originales, centros, cursos, finalidades, aprobaciones ni evaluaciones. Las fichas sin fuentes se configuran con consulta obligatoria y se abstienen; requieren documentación verificada para producir extractos. Un documento legacy requiere aportar su original y autorización. Un perfil incompatible requiere reindexar y guardar nueva ficha. Los registros y permisos anteriores se conservan.

Pruebas: base desechable con fuentes compatibles, incompatibles, parciales y autorizaciones pendientes; permisos reales de cuenta, concurrencia, vista previa sin escrituras, versiones y mensajes intactos, históricos sin versión, publicación preservada, idempotencia y rollback de toda la operación ante ficha inválida. No se usan conversaciones reales como datos de ensayo.

## Resultado de esta instalación

Actualización aplicada a tres asistentes antiguos: copia histórica v1 y nueva ficha local v2 para cada uno. El asistente de demostración, ya coincidente, conserva sus dos versiones. Total final: ocho versiones. Se fijaron 19 historiales antes no versionados, sin cambiar sus mensajes; el histórico que ya tenía versión conservó su vínculo. La segunda vista previa informa cero cambios necesarios.

Se verificaron huellas privadas antes y después: versiones y revisiones anteriores, mensajes, documentos y fragmentos, usuarios y asignaciones intactos; se conservaron publicación, habilitación, propietario y ámbito. Copia privada preventiva verificada antes de aplicar. No se requirió una migración de esquema.

Pendientes reales de los tres asistentes: centro sin asignar y ausencia de fuentes compatibles; uno conserva un documento legacy sin original. Las nuevas fichas tienen recuperación obligatoria y se abstienen hasta completar esos datos. No se aprobaron propietarios pendientes ni se publicaron asistentes de manera automática.

Validación: 160 pruebas unitarias; 28 comprobaciones SQL/HTTP de actualización, permisos, preservación, idempotencia, concurrencia, modo consulta y rollback; compilación y tipos correctos. Ensayo con modelos reales en base sintética separada: 13 comprobaciones de ingesta, cita resoluble y abstención superadas, consulta positiva de 5451 ms y similitud 0,934. La base de prueba se eliminó. Verificados en la instalación real acceso administrativo, nuevas versiones, historial conservado de consulta, guía y changelog 0.1.17.

## Sustitución posterior solicitada por el administrador

Los pendientes de centro y fuentes descritos arriba correspondían al estado de la entrega 0.1.17. Jose solicitó después eliminar esos tres asistentes y sus ficheros y crear borradores basados en los ciclos y módulos comunicados por docentes. Esa sustitución ya se ha aplicado; consultar CATALOGO_ASISTENTES_DOCENTES.md. Los resultados anteriores se conservan como registro de aquella entrega, no como inventario actual.
