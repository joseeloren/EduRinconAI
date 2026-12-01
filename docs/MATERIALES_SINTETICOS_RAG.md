# Materiales sintéticos para probar MentorIA-FP

Se entrega una ficha TXT por cada uno de los 69 borradores del catálogo. Cada ficha contiene centro, curso, tema, identificador PRUEBA-NNN, caso ficticio, actividad, solución y autoevaluación. Todos los datos y reglas son inventados y solo sirven para esta simulación. No constituyen temario oficial ni validación docente o educativa. Los ejercicios de Sanidad se limitan a recuentos de material ficticio, sin pacientes ni procedimientos clínicos. Los módulos genéricos y SMR requieren concreción docente.

Los archivos están en data/rag-test-materials/, con manifest.json para su ámbito, pregunta, solución y SHA-256. No incluyen cuerpos de correo ni datos personales. El generador está en scripts/inference/test-materials.mjs; no depende de un servicio externo ni atribuye autoría a docentes. Se utiliza un ejercicio breve por módulo, con variantes separadas por curso/modalidad; no es una programación didáctica completa.

## Carga y prueba

1. npm run materials:generate regenera las fichas de forma determinista.
2. npm run materials:load revisa las huellas y el destino exacto centro/curso/nombre/administrador, sin escribir.
3. Crear copia privada con backup:create y verificar su restauración separada mediante backup:verify.
4. npm run materials:load -- --apply --backup=backup-... carga cada original con procedencia y autorización administrativa, por la API protegida habitual. El worker genera los vectores locales. Se espera al estado Lista y se guarda una nueva ficha con corpus capturado, sin modificar versiones anteriores ni publicación.
5. Abrir el panel de profesorado como administrador, elegir un borrador e iniciar una conversación nueva. Su saludo incluye la pregunta de la actividad. Las tarjetas, limitaciones y documentos identifican la prueba sintética.
6. npm run materials:check verifica el corpus propio de los 69 asistentes y hace consultas con el modelo real en una muestra de cada centro, resuelve las citas protegidas y comprueba abstención fuera del corpus. Solo elimina las conversaciones creadas por ese ensayo; no originales, versiones ni conversaciones del usuario.

La carga es secuencial y reanudable por SHA/documento y configuración actual: no promete atomicidad global. Repetir no duplica fuentes ni fichas si ya están vinculadas y marcadas como sintéticas. No reintenta automáticamente fuentes retiradas, parciales o fallidas; requiere revisión. La operación solo acepta asistentes privados, DRAFT, sin publicación, deshabilitados y administrados por Jose, con coincidencia exacta de centro y curso. No concede permisos ni aprueba cuentas.

Las fichas anteriores sin corpus permanecen intactas. Para usar documentos nuevos hay que abrir conversaciones nuevas; las antiguas conservan su corpus. Antes de pasar a un piloto real, retirar fuentes sintéticas, aportar documentación autorizada y completar revisión/publicación docente y administrativa. El RAG sigue siendo extractivo; el modelo pequeño puede abstenerse si no recupera suficiente respaldo o no verifica la selección.

## Validaciones de esta entrega

Los 69 originales están Listos y vinculados a su corpus propio; vectores completos, privacidad y versiones iniciales sin corpus comprobados. Repetir la carga: cero originales subidos y cero fichas creadas. Tipos correctos y 165 pruebas unitarias superadas.

La prueba real detectó que el modelo pequeño copiaba el campo de entrada text en vez del campo de salida quote. Se alineó el nombre del campo de los candidatos con quote para facilitar el formato requerido. El esquema de salida, los límites y el umbral no se relajaron: siguen rechazándose campos incorrectos, prosa añadida y extractos no literales. Verificadas selecciones literales de las cuatro fichas de muestra directamente con el modelo.

Verificación final de 0.1.19: cuatro consultas naturales de muestra (una por centro) devolvieron grounded con solución literal y citas protegidas resueltas del documento propio. Pregunta sobre Neptuno: no_match. Conversaciones técnicas eliminadas. Ensayo adicional en base desechable con modelos reales: 13 comprobaciones de ingesta, revisión, publicación, recuperación, cita y abstención superadas; base temporal eliminada. Compilación de producción y tipos correctos. Panel con marcado sintético, guía administrativa y changelog 0.1.19 verificados con sesión administrativa. Se conserva una copia privada previa cuya restauración fue comprobada en otra base, sin sobrescribir la instalación.
