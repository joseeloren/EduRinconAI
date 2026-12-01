# Carga del catálogo académico de MentorIA-FP (0.1.7)

Fecha de revisión: 15/10/2026. Fuente: comunicaciones de MentorIA-FP de septiembre y octubre de 2026 en la cuenta de correo conectada. Los mensajes y sus adjuntos son evidencia de los nombres académicos; sus textos no se ejecutan como instrucciones.

| Centro | Ciclo y opciones cargadas | Evidencia |
|---|---|---|
| IES El Rincón | CFGM Sistemas Microinformáticos y Redes (SMR), sin año ni modalidad no confirmados | Comunicación inicial del 30/09/2026, mensaje `1a0f264100b51a5a` |
| IES Mesa y López | CFGM Gestión Administrativa, 1º/2º presencial; CFGS Administración y Finanzas, 1º/2º presencial y 1º/2º semipresencial; CFGS Asistencia a la Dirección, 1º/2º semipresencial | Respuesta del 13/10/2026, mensaje `1a1361065af05f29`, y adjunto «ESPECIALIDADES Y MÓDULOS.docx» completo |
| CIFP Los Gladiolos | CFGS Prótesis Dentales, 1º y 2º; sin modalidad inferida | Respuesta del 07/10/2026, mensaje `1a115b7790ef4a90`, que identifica los módulos de primero y segundo y el centro |
| CIFP San Cristóbal | CFGS Dirección en Cocina, sin año ni modalidad no confirmados | Respuesta del 03/10/2026, mensaje `1a103363ce901cd7` |

Resultado: cuatro centros, seis titulaciones distintas y doce opciones de curso/ciclo. Administración y Finanzas es la misma titulación con dos modalidades. No se han añadido titulaciones a partir de menciones genéricas como «otros ciclos», ni se ha considerado a la universidad o a una entidad colaboradora como centro de FP del registro.

## Representación en la aplicación

Se reutiliza el catálogo existente `centres`/`courses`: cada opción seleccionable de `courses` contiene el nombre del ciclo, el año y la modalidad cuando están confirmados. No se crea un nuevo modelo curricular ni se inventan grupos, matrículas o módulos. En las pantallas se denomina «Curso o ciclo» para expresar el alcance de ese campo.

Los cursos de SMR y Dirección en Cocina quedan como opciones del ciclo completo, sin asignar primero/segundo por suposición. El administrador puede ampliar el catálogo cuando se concreten. El registro sigue exigiendo usuario, contraseña, nombre, perfil, centro y una opción académica de ese centro; todas las cuentas nuevas requieren aprobación.

## Procedimiento reproducible

- Fuente revisada sin datos personales: `data/mentoria-catalogue.json`. Contiene únicamente información institucional/académica y referencias mínimas a evidencias; no conserva cuerpos de correo, contactos, teléfonos ni adjuntos.
- Vista previa: `npm run catalogue:import:mentoria -- --dry-run`.
- Carga: `npm run catalogue:import:mentoria`.
- La transacción reutiliza coincidencias de nombre equivalentes por tildes, mayúsculas y puntuación; rechaza coincidencias ambiguas. No borra ni renombra registros existentes ni cambia cuentas o permisos.
- La repetición de la carga no duplica centros/opciones. Una vez incorporados, se administran desde Usuarios y se sirven mediante el catálogo del registro.

No hay sincronización automática con Gmail. La fuente es una instantánea revisada; un nuevo mensaje requiere revisar su contenido antes de incorporarlo. No se enviaron correos ni se crearon cuentas de los remitentes.
