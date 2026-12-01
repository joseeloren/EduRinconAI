# Catálogo de borradores por centro y módulo

La carga de esta entrega sustituye, por petición expresa de Jose, los tres asistentes antiguos sin centro (Dr. Triaje, Test y Test Curso IA). Elimina únicamente sus IDs enumerados en data/mentoria-assistant-catalogue.json y sus conversaciones, mensajes, versiones, revisiones, documentos y fragmentos asociados. Se conserva el laboratorio sintético. Los archivos de otros proyectos del ordenador no se eliminan.

Fuentes revisadas: respuestas del 3 y 7 de octubre de 2026 y adjunto ESPECIALIDADES Y MÓDULOS.docx del correo del 13 de octubre. El correo del 30 de septiembre identifica SMR, pero no módulos. Solo se guardan nombres académicos y referencias mínimas; no contactos, firmas, horarios ni cuerpos de correo. Se respetan los nombres genéricos de optativas/proyectos y las diferencias entre modalidades; se han normalizado puntos finales y capitalización inicial.

Se han creado 68 módulos en su curso y 69 asistentes: 65 de Administración en IES Mesa y López, dos de Prótesis Dentales en CIFP Los Gladiolos, uno de Cocina en CIFP San Cristóbal y un apoyo general SMR en IES El Rincón. Cada ficha tiene centro y curso exactos; módulo en nombre, finalidad y notas de fuente. No se ha inventado una actividad para obtener un vínculo curricular que aún requiere periodo y diseño docente. No hay cambios de esquema ni migraciones nuevas.

Las fichas v1 son privadas, DRAFT, sin publicación, deshabilitadas para alumnado y propiedad del administrador. No se crean ni aprueban docentes. El profesorado no puede administrar borradores de otra cuenta: debe crear su ficha propia revisada. Modelo llama.cpp con revisión instalada y RAG obligatorio, corpus vacío. Los listados de módulos no son documentación didáctica y no se presentan como evidencia de contenidos o resultados educativos. Sin corpus la consulta se abstiene. Para preparar el piloto, cargar materiales autorizados, completar ficha, guardar versión nueva, probar y seguir revisión/publicación.

## Operación

- Vista previa: npm run assistants:seed:mentoria.
- Crear copia privada: npm run backup:create; verificar restauración separada mediante npm run backup:verify -- backup-....
- Aplicación: npm run assistants:seed:mentoria -- --apply --backup=backup-....
- Se comprueban administrador reservado aprobado, modelo permitido, centros y cursos inequívocos, duplicados y estado de los tres IDs antiguos. Un asistente antiguo habilitado, con centro/publicación o originales versionados bloquea la baja. Una colisión de nombre con otro propietario bloquea la carga.
- Operación atómica con bloqueo de concurrencia. El borrado excepcional de versiones/revisiones pausa exclusivamente sus dos triggers de inmutabilidad dentro de la misma transacción y los reactiva antes de confirmar. Los bloqueos de tabla impiden escrituras concurrentes mientras están pausados; ante fallo, PostgreSQL revierte datos y estado de triggers. La retención documental versionada no se desactiva. La herramienta no es una API ni se expone al profesorado.
- Repetir no duplica ni sobrescribe fichas existentes del administrador. No crea centros o cursos por coincidencias aproximadas. Informes privados en .local-inference/mentoria-seed-*.json; no incluyen conversaciones ni originales.

## Verificación

22 comprobaciones SQL sobre base nueva desechable: cuenta pendiente, catálogo incompleto, preview sin escrituras, cambios en recurso antiguo, duplicados, fallo provocado después del borrado con recuperación de datos y triggers, concurrencia, idempotencia, baja limitada con cascadas, conservación ajena, 68 módulos, 69 fichas con ámbito correcto, propietario, privacidad, modelo local y corpus vacío, inmutabilidad posterior. Suite unitaria: 160 pruebas superadas. Copia de la instalación restaurada en destino nuevo: 32 tablas y 5 avatares, sin sobrescribir la base de aplicación.

Verificación final de la instalación 0.1.18: vista previa sin escrituras pendientes (69 coinciden), acceso administrativo correcto, 69 tarjetas y fichas de los 12 cursos disponibles; tres IDs antiguos devuelven recurso no disponible. Guía y changelog visibles y actualizados. Consulta técnica de una ficha nueva: estado no_sources, sin inferencia ni respuesta inventada; conversación de prueba eliminada al terminar. Laboratorio sintético conservado con sus dos versiones y su documento. Ambos triggers de evidencia activos. Tipos y compilación de producción correctos.

## Materiales de prueba incorporados después de la creación

Por encargo posterior de Jose, cada borrador incorpora ahora una ficha sintética de prueba y nuevas versiones que conservan las anteriores. El corpus vacío descrito arriba es el estado inicial de 0.1.18. Consultar MATERIALES_SINTETICOS_RAG.md para el funcionamiento actual y los límites.
