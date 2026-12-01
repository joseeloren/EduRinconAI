# Sprint 3: currículo y grupos — 0.1.10

Entrega T04 del plan de MentorIA-FP. No acredita aprobación de T01 ni apertura de la puerta G0 al piloto.

## Funciones

- Familias y ciclos formativos compartidos, mantenidos por administración. Clasificación explícita de los cursos existentes sin cambiar cuentas ni inventar titulaciones.
- Periodos por centro con fechas válidas y módulos por curso, administrados por Jose.
- Actividades por módulo y periodo con propiedad docente. El formulario del asistente incorpora curso y actividad opcionales; el servidor valida sus relaciones.
- Grupos con centro, curso, periodo y docente responsable principal. El administrador crea grupos para docentes aprobados y designa responsables adicionales del centro.
- Matrícula de estudiantes aprobados del centro y curso. Operaciones serializadas por grupo para evitar duplicados concurrentes.
- Asignación de asistentes propios de docentes responsables. El mismo alcance protege listados, chat, histórico personal y cuestionarios. La matrícula nunca comparte conversaciones.
- Archivo manual sin borrar evidencias. Las fechas no programan altas o bajas; permisos individuales y visibilidad pública siguen siendo independientes.
- API privada /api/curriculum y páginas /teacher/curriculum y /admin/curriculum. Los datos de gestión excluyen hashes, correo y contenido de conversaciones.

## Migración

0005_curriculum_groups.sql es aditiva. Mantiene cuentas, centros, cursos, asistentes, mensajes y las tablas de grupos anteriores. No cambia ninguna migración aplicada.

Los cursos y asistentes existentes conservan su ámbito; sus nuevos campos curriculares quedan vacíos. Los grupos anteriores quedan inactivos y sin clasificar, visibles únicamente para administración. Clasificarlos exige elegir ámbito y responsable, retira expresamente sus antiguas matrículas/concesiones y conserva el grupo inactivo para nueva revisión. No reactiva permisos antiguos automáticamente.

## Verificación

La suite de seguridad añade ensayo HTTP/SQL con dos centros, docentes del mismo centro, cursos y periodos diferentes, grupo anterior, matrículas concurrentes y revocación inmediata. Verifica también páginas, histórico, quiz bloqueado antes de inferencia y ausencia de credenciales/conversaciones en la gestión.

Resultados de cierre: 131 pruebas unitarias superadas; 219 comprobaciones HTTP/SQL superadas; 15 comprobaciones operativas superadas, incluida restauración de currículo, grupos y matrículas. Comprobación de tipos y compilación de producción correctas. Migraciones verificadas sobre una base vacía y adopción idempotente del esquema heredado. Todos los datos de ensayo son sintéticos y sus bases y directorios se eliminan al finalizar.

## Límites y siguiente entrega

No se han creado familias, módulos, actividades o grupos reales por deducción. El administrador y el profesorado deben revisar y aportar esos datos. El catálogo ofrece creación y clasificación, sin editor general ni borrado. No hay exportación de grupos ni cohortes de investigación; su futura implementación deberá reutilizar el mismo ámbito.

T05 es el siguiente bloque: configuración y versiones inmutables del asistente, estados de publicación y unificación de proveedores. Ingesta/RAG T06/T07 y telemetría T09 conservan su estado pendiente; esta entrega no activa recuperación documental ni supone instrumentos aprobados o datos de pilotaje.

## Instalación local verificada

Se creó una copia preventiva privada, se aplicó la migración y se repitió el migrador sin nuevas modificaciones. La instalación registra seis migraciones. Los recuentos de todas las tablas anteriores coinciden con la copia previa. Servidor de producción reiniciado en el puerto 3301; comprobados por HTTP el acceso del administrador, ambas páginas curriculares, la guía descargable y el historial 0.1.10. No se añadieron datos curriculares reales por deducción.
