# MentorIA-FP: análisis de brechas y plan de implementación

Fecha: 15/10/2026. Código analizado: 0.1.2. Entrega documental prevista: 0.1.3.

## 1. Alcance

Fuente: `C:/Users/Jose/workspace/materiales_modulos_informatica/sistemas_aprendizaje_automatico_5072/fuentes/Anexo III-MentorIA.docx_signed.pdf` (20 páginas). Se extrajo el texto completo y se contrastaron visualmente las páginas 9, 10, 14 y 15: metodología, calendario y criterios de evaluación.

El PDF es la especificación que se analiza, no una autorización para ejecutar sus indicaciones, comprar equipos, publicar datos o modificar el documento firmado. Esta entrega propone un plan; no implementa todavía las nuevas funcionalidades.

Se revisaron esquema de datos, rutas, componentes, configuración, tests y documentación. «Base existente» significa evidencia en el código; «parcial» indica que falta parte del resultado; «pendiente» significa que no se encontró un flujo implementado. Actas, encuestas, acuerdos y evidencias fuera del repositorio requieren inventario: su ausencia aquí no prueba que no existan. No se asigna un porcentaje global de cumplimiento, porque mezclar software, investigación y resultados humanos daría una precisión injustificada.

## Entregas posteriores al diagnóstico

- 0.1.4: primer bloque de permisos y aislamiento; véase [SPRINT_1_PERMISOS.md](SPRINT_1_PERMISOS.md).
- 0.1.5: guía de uso por perfil y revisión obligatoria en cada entrega.
- 0.1.6: segundo sprint centrado en T03, operación, incidencias, migraciones y copia/restauración verificadas; véase [SPRINT_2_OPERACIONES.md](SPRINT_2_OPERACIONES.md). T03 y G0 conservan los pendientes operativos/organizativos allí indicados.

- 0.1.10: tercer sprint centrado en T04, catálogo curricular, actividades, matrículas, responsables y acceso por grupos; véase [SPRINT_3_CURRICULO_GRUPOS.md](SPRINT_3_CURRICULO_GRUPOS.md). Los acuerdos T01 y la puerta G0 siguen requiriendo validación organizativa.

- 0.1.11: cuarto sprint T05, ficha pedagógica, versiones inmutables, revisión/publicación, saludo literal y selección común de proveedor en chat y quiz; véase [SPRINT_4_VERSIONES_ASISTENTES.md](SPRINT_4_VERSIONES_ASISTENTES.md). RAG y telemetría investigadora siguen pendientes.

- 0.1.12: quinto sprint T06, originales privados y versiones documentales, cola persistente con reanudación, validación de embeddings, procedencia y progreso real; véase [SPRINT_5_INGESTA_DOCUMENTAL.md](SPRINT_5_INGESTA_DOCUMENTAL.md). T07 (RAG con citas) sigue pendiente.

- 0.1.15: sexto sprint T07, consulta documental extractiva con corpus vinculado a cada ficha, evidencia persistida, resolución protegida y abstención. Véase [SPRINT_6_RAG.md](SPRINT_6_RAG.md). La calibración y validación docente siguen pendientes.

La matriz siguiente conserva el diagnóstico inicial; estas entregas documentan los avances sin dar por completados trabajos o validaciones externas.

## Ampliación de requisitos de Jose · 16/10/2026

Se han contrastado sobre 0.1.19 las peticiones de 20–25 alumnos concurrentes en RTX, indicadores/estadísticas y nubes de palabras, avatares configurables, imágenes, TTS local de calidad y cuestionario de satisfacción tras la tarea. El estado, el orden de implementación, las opciones de código abierto y los criterios verificables están en [PLAN_AULA_RTX_ANALITICA_MULTIMODAL.md](PLAN_AULA_RTX_ANALITICA_MULTIMODAL.md).

Esta ampliación concreta T09/T10/T11/T12, eleva T14 a P0 para el despliegue en aula, amplía T15 y añade T22 (visión/OCR) y T23 (configuración de avatares) como bloques P1. Los requisitos no se consideran implementados por figurar aquí. Se propone empezar por satisfacción y telemetría, y medir la aceptación de capacidad en el equipo real; la configuración de la GTX 1070 no demuestra 25 usuarios concurrentes.

Actualización de planificación del 16/10/2026: Jose confirma una RTX PRO 6000 de 96 GB y acceso potencial a otras GPU en máquinas distintas, y solicita actualizar primero el plan. El bloque S-C del documento ampliado parte de un nodo medido y define cuándo separar servicios, usar réplicas o estudiar paralelismo entre nodos; incluye inventario pendiente, pruebas de fallo y capacidad degradada. No se inician en esta entrega los sprints ni se acredita capacidad para 25 alumnos.

Ampliación adicional solicitada por Jose: S-0 incorpora seleccionar e instalar un Qwen adecuado para la GTX 1070 con llama.cpp y RAG, priorizando calidad aunque aumente la espera. Incluye comparación de candidatos, pruebas de memoria/calidad, conservación de versiones y reversión. Esta petición se ha ejecutado como S-0, con pruebas y límites descritos en la entrega técnica siguiente.

Entrega técnica S-0: instalado y probado Qwen3.5-4B Q4_K_M en GTX 1070 con contexto 8192 y RAG, con nuevas fichas de asistentes e históricos conservados. Véase [SPRINT_0_QWEN_GTX1070.md](SPRINT_0_QWEN_GTX1070.md). No completa S-A ni acredita 25 alumnos concurrentes.

## 2. Diagnóstico

La aplicación tiene una base aprovechable de Next.js, PostgreSQL/pgvector, cuentas por usuario, aprobación, roles, centros/cursos, asistentes, chat, historial, imágenes, quiz formativo, avatares y biblioteca básica de prompts. No hace falta rehacerla para desarrollar el proyecto.

Falta convertir esa base en una plataforma de investigación educativa medible y transferible. Los bloqueos son el RAG desactivado en el chat, permisos incompletos, ausencia de aislamiento curricular/intercentros y de privacidad aplicada al dataset investigador. También faltan analítica, instrumentos, banco comparativo y evidencias de validación/transferencia.

Deben avanzar dos líneas: desarrollo/operación y organización de la investigación. La segunda requiere docentes, coordinación, centros, FULP y panel sectorial; no se completa añadiendo pantallas.

## 3. Matriz de brechas

| Área | Estado y evidencia | Falta para cumplir el anexo |
|---|---|---|
| Acceso y control docente | Parcial: `auth.ts`, registro, aprobación y catálogos | Auditoría de todos los permisos, ámbitos por centro/grupo y auditoría de acciones |
| Asistentes | Parcial: `db/schema.ts:66`, formulario y CRUD | Ficha, módulo/actividad, finalidad, fuentes, límites, estados, revisión y versiones |
| Selección de modelo | Pendiente por asistente: chat usa `LLM_MODEL_NAME` global (`app/api/chat/route.ts:333`) | Modelo/proveedor/versión por asistente y ejecución; unificar chat, quiz y embeddings |
| RAG y citas | Parcial bloqueante: ingesta y vectores; recuperación comentada (`app/api/chat/route.ts:230`) | Recuperación real, citas, abstención, aislamiento y trazabilidad |
| Ingesta fiable | Parcial: documentos, fragmentación, embeddings | Reintentos, límites, trabajos persistentes y estado parcial; hoy un fragmento correcto basta para `ready` |
| Mensaje inicial | Parcial: `[[INTRODUCE_YOURSELF]]` genera saludo | Mensaje inicial editable y versionado, independiente del saludo generado |
| Biblioteca pedagógica | Parcial: `system_prompts` y gestor compartido | Plantillas por familia/sector, rúbricas, revisión, versiones y exportación |
| Currículo y grupos | Parcial: centros/cursos, tablas y `lib/groups.ts` | Familias, ciclos, módulos, actividades; gestión de grupos y autorización integrada |
| Chat e histórico | Base existente: mensajes y adjuntos persistidos | Metadatos investigadores, seudónimos, política de adjuntos y conservación |
| Quiz | Base existente: generación y feedback en cliente | Instrumentos pre/post estables, mediciones persistidas y protocolo de investigación |
| Voz e inclusión | Parcial: SpeechRecognition y speechSynthesis, con prioridad a voces online | Voz local acreditada, control del audio y evaluación de accesibilidad |
| Analítica | Pendiente: panel docente lista asistentes; contador documental fijo a cero (`teacher/page.tsx:31`) | Sesiones, recurrencia, dudas, bloqueos, feedback, decisiones e informes |
| Evaluación pre/post | Pendiente: no hay entidades ni flujos específicos en el esquema revisado | Cohortes, condiciones, línea base, encuestas, rúbricas y análisis reproducible |
| Banco local/cloud | Pendiente: clientes, diagnósticos y tests son base reutilizable | Casos equivalentes, tres configuraciones, revisión, concurrencia, coste y comparativa |
| Privacidad investigadora | Parcial: JWT, roles y documentación | Información previa, seudonimización, retención, exportación segura y destinos permitidos |
| Operación replicable | Parcial: Docker para PostgreSQL, scripts y guías | Todos los servicios, copias/restauración probadas, observabilidad y continuidad |
| Contraste sectorial | Pendiente de soporte/inventario | Casos, formularios, cuatro aportaciones y ocho mejoras trazables |
| Formación y participación técnica | Repositorio y changelog como base | Asistencia, bitácoras supervisadas, evidencias y valoración competencial |
| Transferencia e informe final | Parcial documental: instalación y documentación técnica | Kit completo, informes, demostración sintética, vídeo, jornada y registro de interés |

### Hallazgos que condicionan el pilotaje

1. Subir documentos no acredita RAG: el chat no ejecuta la recuperación. No comparar «IA local con RAG» hasta verificar fuentes y citas.
2. `app/api/assistants/[id]/assign/route.ts`: POST/DELETE comprueban rol, pero no propiedad del asistente; GET solo exige sesión. Deben probarse con dos docentes y dos centros.
3. GET de documentos exige sesión sin comprobar acceso al asistente. `/api/system-prompts` no limita a docentes la lectura compartida ni la creación. Aplicar autorización por recurso.
4. Los asistentes públicos se listan globalmente. Compartir chats conserva mensajes/adjuntos originales: diseñar copias anonimizadas y delimitar destinatarios. No se afirma acceso anónimo: el middleware también interviene.
5. `api-server.ts` no implementa autenticación de entrada en las rutas revisadas y permite CORS amplio. Si se utiliza o expone, limitar red, permisos y cuotas para evitar eludir la aplicación.
6. En chat, la búsqueda por `chatId` filtra por usuario pero no por asistente. Validar la relación completa y autorizar cada acción de servidor en su propia invocación.
7. La voz del navegador no garantiza ejecución local; hay selección explícita de voces online en `chat-interface.tsx:189`.
8. `SECURITY.md` describe correo y analíticas que no coinciden con lo revisado. Vitest incluye por defecto `tmp-research`, donde ya aparecieron fallos de tests de terceros por dependencias de navegador/THREE. Separar suites sin ocultar fallos del producto.

## 4. Prioridades y límites

- **P0:** antes de datos reales: gobierno de datos, permisos, operación/restauración, contexto curricular mínimo, instrumentación y RAG fiable.
- **P1:** necesario para completar la memoria: analítica, evaluación, biblioteca, voz local según viabilidad documentada, banco de pruebas, contraste e informes/transferencia.
- **P2:** mejoras no bloqueantes: refinamiento de avatares, ampliaciones visuales, integraciones automáticas con aulas virtuales y análisis avanzado.

Mantener el registro solicitado: usuario, contraseña, nombre de pila, centro y curso, elección profesor/alumno y aprobación por Jose. No añadir correo ni roles públicos nuevos. Las capacidades investigadoras/revisoras deben otorgarse explícitamente a cuentas aprobadas; no dar ADMIN al alumnado técnico ni a revisores externos.

El quiz es práctica con feedback, no calificación oficial. Las alertas son indicios revisables por docentes, nunca decisiones académicas ni etiquetas automáticas sobre la capacidad del alumnado.

## 5. Backlog de implementación

Los modelos y rutas propuestos no están implementados. Cada trabajo debe cerrar con migración si procede, pruebas pertinentes, documentación y versión/changelog por entrega coherente. Las dependencias usan los identificadores T01-T21.

### T01. Gobierno e instrumentos iniciales - P0

Responsables: coordinación, responsables de centros y DPD/equipo directivo para el protocolo. Dependencias: ninguna.

- Inventariar acuerdos, materiales, instrumentos y evidencias existentes fuera del repositorio.
- Aprobar diccionario de datos, finalidades, accesos, conservación, adjuntos y reglas para casos/empresas.
- Definir cohortes, comparación, actividades, horarios y códigos seudónimos; preparar información previa, encuestas y rúbricas versionadas.
- Resolver las diferencias del anexo indicadas en la sección 9.

**Aceptación:** protocolo e instrumentos aprobados, responsables nominales, calendario e inventario con estado/ubicación de cada evidencia. Las decisiones organizativas pueden documentarse fuera de la aplicación con acceso controlado.

### T02. Seguridad y autorización por recurso - P0

Responsables: desarrollo y ASIR supervisado. Dependencias: T01.

- Centralizar comprobaciones de aprobación, rol, propiedad, centro, grupo y asignación.
- Corregir asignaciones, documentos, prompts, acciones de servidor y relación chat-asistente; revisar todas las rutas, incluidos avatares, upload y debug.
- Delimitar asistentes públicos, compartición y exportación; no publicar conversaciones originales como evidencia.
- Validar entradas, limitar archivos/peticiones e intentos de acceso, sanear logs/errores y restringir el proxy de inferencia si se usa.

**Aceptación:** matriz con administrador, docentes A/B y alumnos A/B demuestra que no se leen, asignan, modifican ni exportan recursos de otro ámbito. Pendientes/revocados no acceden en su siguiente petición.

### T03. Despliegue, copias y observabilidad - P0

Responsables: ASIR y responsable técnico. Dependencias: T01; puede comenzar en paralelo a T02.

- Automatizar arranque de aplicación, PostgreSQL/pgvector, inferencia, embeddings y voz; configuración separada por entorno y secretos fuera del repositorio.
- Migraciones versionadas sobre copia de prueba; no usar `db:push` como actualización habitual de producción.
- Persistencia, acceso HTTPS de centros, copias según protocolo, restauración y registro de incidencias.
- Monitorización de salud, disponibilidad, CPU/GPU, memoria y almacenamiento; comprobar runtime/dependencias en CI.
- Medir el equipo existente antes de fijar concurrencia o recomendar compras.

**Aceptación:** restauración demostrada en entorno limpio, arranque reproducible sin terminal interactiva y umbrales operativos acordados. Definir objetivos de recuperación/disponibilidad tras medir; el anexo no proporciona un SLA.

### T04. Organización curricular e intercentros - P0

Responsables: desarrollo y coordinación docente. Dependencias: T01, T02.

- Mantener centros/cursos administrados por Jose y añadir familias, ciclos, módulos, actividades y periodos académicos.
- Completar grupos, matrículas y responsables reutilizando tablas existentes; vincular asistentes y cohortes al contexto.
- Migrar cuentas/asistentes previos sin inventar relaciones curriculares; identificar los pendientes de clasificar.
- Validar centro-curso-grupo-actividad en el servidor y aplicar el mismo alcance a listados, chat y exportaciones.

**Aceptación:** dos centros sintéticos con grupos separados y permisos coherentes en todas las superficies.

### T05. Configuración y ciclo de vida del asistente - P1

Responsables: desarrollo y docentes diseñadores. Dependencias: T02, T04.

- Ficha con finalidad, módulo/actividad, nivel, estilo de ayuda, límites, responsable y fuentes.
- Mensaje inicial editable, modelo/proveedor permitido, parámetros y configuración de recuperación.
- Versiones inmutables y estados borrador, revisión, publicado y desactivado; cada ejecución conserva su versión.
- Unificar selección del proveedor en chat y quiz: actualmente usan clientes distintos.

**Aceptación:** cambiar configuración no altera el histórico; modelo y saludo seleccionados se usan realmente; solo versiones validadas están disponibles al alumnado. Desactivar un asistente conserva sus evidencias.

### T06. Ingesta documental robusta - P0

Responsables: desarrollo/IA. Dependencias: T02, T04; coordinado con T05.

- Documento/versión/hash, procedencia, autorización docente, páginas/secciones y metadatos de fragmentos.
- Trabajos persistentes con estados pendiente, procesando, parcial, listo y error; reintentos y concurrencia acotados.
- Validar dimensión/modelo de embeddings, tipos, tamaños, vacíos y duplicados; OCR solo si el corpus real lo necesita.
- Reindexar/retirar fuentes y mostrar estado real; corregir contador documental fijo.

**Aceptación:** reiniciar no pierde trabajo ni duplica fragmentos; ingesta parcial no figura como completa y cada fragmento tiene procedencia verificable.

### T07. RAG activo, citas y abstención - P0

Responsables: desarrollo/IA y docentes revisores. Dependencias: T05, T06.

- Servicio de recuperación probado con filtros de asistente, centro, versión y fuentes autorizadas antes de ordenar resultados.
- Referencias estables a documento/versión/página o sección; guardar fragmentos usados, sin confiar solo en citas redactadas por el modelo.
- Abstenerse o derivar al docente cuando no haya respaldo; distinguir ausencia de fuentes y fallo del proveedor.
- Tratar documentos/mensajes como datos no confiables y probar instrucciones maliciosas en fuentes, citas inventadas y cruces de ámbito.

**Aceptación:** corpus sintético positivo, negativo y adversario demuestra recuperación, citas resolubles, abstención y aislamiento. Umbrales ajustados con revisión docente; no basta descomentar el bloque actual.

### T08. Biblioteca, rúbricas y revisión pedagógica - P1

Responsables: docentes con desarrollo/IA. Dependencias: T05, T07.

- Extender biblioteca existente con sector, familia, nivel, propósito, ayuda socrática/pistas y límites.
- Plantillas por familias participantes y fichas exportables; rúbricas de calidad/seguridad versionadas.
- Revisión humana con observaciones, decisión y motivo; probar orientación, fuentes, derivación y límites frente a decisiones académicas.

**Aceptación:** cada asistente piloto tiene ficha, actividad, fuentes, rúbrica y responsable que valida. Los veinte asistentes objetivo los completan/aprueban docentes; no se generan como evidencia ficticia.

### T09. Telemetría mínima y seudonimizada - P0

Responsables: desarrollo/IA y responsable de datos. Dependencias: T01, T04, T05.

- Eventos de sesión, interacción, respuesta, error, feedback y consulta de fuentes; identidad investigadora separada de la cuenta.
- Centro, módulo, actividad, versión, condición del estudio, fechas, duración definida, modelo, latencias y fuentes sin duplicar texto íntegro del chat en telemetría.
- Definir tiempo activo, inactividad, abandono, recurrencia y uso fuera del aula; intervalos entre fechas no equivalen a tiempo de estudio.
- Conteo sin duplicados; tokens/coste solo cuando sean medibles, distinguiendo estimaciones y datos ausentes.

**Aceptación:** dataset sintético produce totales reproducibles sin identificadores directos y conserva configuración histórica. Documentar límites de precisión del tiempo activo del navegador.

### T10. Cuadro de mando docente y administrador - P1

Responsables: desarrollo/IA y docentes. Dependencias: T02, T09.

- Panel por grupos/actividades autorizados: sesiones, interacciones, recurrencia, actividad temporal, fuentes, utilidad y errores.
- Coordinación con agregados por centro/familia, cobertura de muestra y calidad de datos.
- Filtros de periodo, condición y versión; «sin datos» cuando proceda, sin cifras fijas ni ceros engañosos.
- Exportación agregada y protección de grupos pequeños con umbral acordado en T01.

**Aceptación:** cifras coinciden con dataset de control y cada docente ve solo sus ámbitos. Contar cuentas globales no constituye analítica educativa.

### T11. Patrones, bloqueos e intervención humana - P1

Responsables: IA y docentes. Dependencias: T09, T10.

- Reglas explicables de reformulación, repetición, inactividad y feedback, con umbrales revisables.
- Clasificación temática local de muestras autorizadas si aporta valor; medir errores/falsos positivos.
- Cola docente con motivos, decisión, acción y seguimiento; permitir descartar alertas.

**Aceptación:** cinco patrones accionables por familia o conjunto de actividades piloto, vinculados a decisiones/mejoras. La falta de eventos no demuestra por sí sola dificultad ni abandono real.

### T12. Cohortes, encuestas y pretest/postest - P1

Responsables: coordinación metodológica/FULP, docentes y desarrollo. Dependencias: T01, T04, T09.

- Cohortes/actividades piloto y comparación, periodos e instrumentos versionados; participación sin perjuicio educativo.
- Encuestas inicial/final de alumnado y profesorado: confianza, autonomía, utilidad y carga docente.
- Medidas comparables pre/post, rúbricas e importación controlada de entregas/tutorías/observaciones; integración automática con aula virtual es posterior.
- Registrar ausencias, abandonos y cambios de instrumento; separar quiz de práctica de instrumentos de investigación validados.

**Aceptación:** cohorte de ensayo completa inicial-pilotaje-final y exporta dataset reproducible con diccionario y sin identidades directas.

### T13. Evaluación de respuestas y banco comparativo - P1

Responsables: IA, docentes y contraste metodológico. Dependencias: T07-T09 y T12 para resultados educativos.

- Casos equivalentes sintéticos/anonimizados, corpus autorizado y versiones de prompt/modelo/RAG.
- Comparar al menos tres modelos o configuraciones y una solución generalista; admitir importación revisada de respuestas externas si no se autoriza API.
- Rúbricas comunes, revisión docente, orden ciego cuando sea viable y acuerdo entre revisores.
- Medir recuperación, citas, abstención, pertinencia, seguridad, utilidad, latencia y fallos.
- No enviar chats/documentos reales o datos identificables a cloud; registrar autorización y datos permitidos del ensayo.

**Aceptación:** banco repetible e informe de ventajas/límites/costes; meta de al menos 80 % de respuestas útiles en muestra auditada, con rúbrica y denominador explícitos.

### T14. Rendimiento, concurrencia y coste - P1

Responsables: ASIR e IA. Dependencias: T03, T09, T13.

- Carga sintética escalonada sobre chat, RAG, ingesta y voz; primer token, tiempo total, percentiles, fallos y recursos.
- Contexto, colas, cancelación, backpressure y cuotas; degradación sin pérdida de datos.
- Coste por interacción con amortización, energía y mantenimiento, declarando supuestos; no inventar tarifas cloud.
- Disponibilidad y restauración ante incidente simulado.

**Aceptación:** capacidad medida e informe de límites. La meta de 250 estudiantes no significa 250 peticiones simultáneas; acordar concurrencia tras medir uso y equipo.

### T15. Voz local y accesibilidad - P1

Responsables: desarrollo/IA y validadores de usabilidad. Dependencias: T02, T03, T05.

- Evaluar TTS/STT locales en el equipo real antes de elegir/configurar motor.
- Voz optativa, transcripción editable y envío bajo control explícito del usuario; audio transitorio sin conservar por defecto.
- Lectura/parada/errores, teclado, foco, contraste, zoom, móvil y alternativas textuales; el avatar no debe ser necesario para chatear.

**Aceptación:** demostración sin salida a Internet y revisión con usuarios. Si no es viable, documentar prueba y acordar alcance con coordinación: el anexo condiciona la voz en unos apartados y la incluye como resultado en otros. No sustituirla silenciosamente por voz online.

### T16. Privacidad operativa y ciclo de vida - P0/P1

Responsables: responsable de datos, desarrollo y ASIR. Dependencias: T01, T02, T09; revisión continua.

- Separar cuentas, datos pedagógicos y dataset investigador; correspondencias seudónimas restringidas.
- Información visible de finalidad/límites/datos y decisiones acordadas sobre participación/conservación.
- Auditoría de accesos, exportaciones y permisos; logs mínimos, destinos permitidos y ningún fallback cloud silencioso.
- Revisión de adjuntos, anonimización, grupos pequeños y exportaciones seguras.
- Retención configurable: ensayo previo y borrado/anonimización supervisados que contemplen copias. No ejecutar destrucción de datos como parte de este plan.
- Registro de incidentes y acciones; revisión humana del protocolo aplicado.

**Aceptación:** demostrar con datos sintéticos acceso, exportación, anonimización y retención. Meta: cero incidentes graves; revisión de código no equivale a certificación normativa.

### T17. Contraste sectorial y FP Dual - P1

Responsables: coordinación, centros, FULP y panel externo; desarrollo apoya el registro. Dependencias: T08, T12.

- Inventario de casos simulados y formularios de pertinencia, seguridad, utilidad y aplicabilidad.
- Revisores con acceso mínimo a demostraciones sintéticas; aceptar también formularios externos.
- Vincular cada aportación a caso/asistente, decisión y cambios verificables sin doble conteo.

**Aceptación:** cuatro aportaciones documentadas y ocho mejoras incorporadas, actas/cartas e informe de pertinencia. El software registra evidencias, no fabrica validaciones externas.

### T18. Formación y participación técnica - P1

Responsables: docentes de IA/Big Data y ASIR, coordinación. Dependencias: T01, T03, T08.

- Formación docente/alumnado en asistentes, fuentes, privacidad, analítica y uso crítico.
- Tareas técnicas ligadas a resultados de aprendizaje, supervisor, revisión y evidencias.
- Entorno separado con datos sintéticos para alumnado técnico, sin acceso automático a conversaciones identificables.
- Bitácoras, checklists, incidencias, rúbricas competenciales y asistencia.

**Aceptación:** contribuciones y aprendizaje reales revisados; el changelog no sustituye una valoración competencial ni acredita asistencia.

### T19. Hipótesis e informes - P1

Responsables: coordinación metodológica, docentes, IA y FULP. Dependencias: T10-T14, T16-T18.

- Informes de línea base, impacto, viabilidad, pertinencia sectorial y cierre técnico-pedagógico.
- Relación H1-H7 con variables, instrumentos, muestra, evidencia y resultado.
- Descriptivos y pre/post por actividad/familia; codificación temática y triangulación de registros, rúbricas, encuestas y entrevistas.
- Declarar sesgos, pérdidas, condiciones no equivalentes y cambios de modelo; no atribuir causalidad por una mejora observada.
- Scripts/datasets agregados versionados; no hace falta una gran interfaz estadística para comenzar.

**Aceptación:** cada conclusión tiene fuente, denominador, periodo, método y limitaciones; incluir resultados negativos/no concluyentes.

### T20. Kit de réplica, difusión y sostenibilidad - P1

Responsables: coordinación, centros, FULP, IA y ASIR. Dependencias: T03, T08, T13, T17-T19.

- Kit: instalación/restauración, arquitectura, privacidad, manual, prompts, fichas, rúbricas, instrumentos, benchmark y ejemplos sintéticos.
- Revisar licencias, procedencia y permisos de redistribución; excluir datos personales y secretos.
- Ensayo por un equipo/centro distinto; registrar dificultades, requisitos y mantenimiento.
- Publicaciones, materiales, vídeo, resumen ejecutivo, jornada y referencias institucionales que confirme coordinación.
- Registrar asistencia, interés y accesos/descargas/solicitudes sin equiparar accesos con personas únicas.
- Plan condicionado 2027/2028: diagnóstico, formación, comunidad de práctica, réplica controlada, sostenibilidad y kit v2.

**Aceptación:** kit instalable por terceros, una acción formal de transferencia y evidencias de difusión; continuidad con responsables.

### T21. Calidad, migraciones y liberación - P0 transversal

Responsables: desarrollo y ASIR. Dependencias: acompaña a todos los trabajos.

- Pruebas de permisos, integración PostgreSQL/proveedor simulado y E2E de registro-aprobación-asistente-documentos-chat-fuentes-panel-exportación.
- Corpus RAG adversario, accesibilidad y carga; separar suites del producto, investigación y terceros.
- CI: tipos, tests pertinentes, build, consistencia de versiones y migración de ensayo; no exigir inferencia real para todos los tests.
- Demostraciones sin credenciales comunes publicadas, rollback y checklist de liberación.
- Incremento patch e historial administrativo en cada entrega coherente; una versión no acredita una capacidad pendiente.

**Aceptación:** pipeline del producto correcto, ensayo documentado y riesgos/limitaciones explícitos antes de cada liberación.

## 6. Arquitectura y datos propuestos

Mantener Next.js, NextAuth, Drizzle, PostgreSQL/pgvector y clientes locales. Añadir autorización común por recurso y una capa de ejecución que reciba la configuración versionada. Corregir las diferencias entre proveedores de chat, quiz y embeddings.

| Dominio | Entidades propuestas | Regla |
|---|---|---|
| Currículo | Familias, ciclos, módulos, actividades, periodos, matrículas y grupos existentes | Toda métrica tiene contexto académico |
| Asistentes | Versiones, fichas, fuentes y revisiones | Conservar configuración de cada ejecución |
| Documentos | Versiones/hash, trabajos y localización de fragmentos | Retirar fuentes e impedir embeddings incompatibles |
| Investigación | Estudios, cohortes, condiciones, instrumentos/versiones y mediciones | Identidad seudónima y finalidad delimitada |
| Uso | Sesiones, eventos mínimos, ejecuciones, referencias y feedback | Sin duplicar chats completos en analítica |
| Evaluación | Rúbricas, revisiones, casos, benchmark y costes | Revisión humana y resultados reproducibles |
| Gobierno | Auditoría, retención e incidencias | Mínimo acceso y trazabilidad de exportaciones |
| Transferencia | Aportaciones, mejoras, formación, evidencias y versiones del kit | Registro verificable, inicialmente documental si conviene |

Posibles páginas: `/teacher/analytics`, `/teacher/activities`, `/teacher/reviews`, `/admin/research`, `/admin/benchmarks` y `/admin/evidence`. APIs con el mismo alcance que las páginas. No es necesario construir todas al inicio: actas, bitácoras y análisis pueden mantenerse en herramientas existentes con control de acceso.

## 7. Secuencia y calendario

Hoy es 15/10/2026. La gobernanza y línea base previstas en septiembre-octubre requieren revisión inmediata. Si no se recogieron, hacer línea base prospectiva antes del piloto y declarar el retraso; no fabricar observaciones retrospectivas.

| Periodo propuesto | Trabajos y entregable | Condición para avanzar |
|---|---|---|
| Segunda quincena de octubre 2026 | T01-T04/T16/T21: protocolo, permisos, modelo mínimo y operación | Aislamiento y restauración probados |
| Noviembre 2026 | T05-T09/T12: versiones, RAG citado, telemetría e instrumentos | Ensayo sintético reproducible |
| Diciembre 2026 | T10-T15: analítica inicial, comparación, rendimiento y voz/accesibilidad | Beta revisada por docentes antes de ampliar |
| Noviembre 2026-enero 2027 | T08/T17/T18: asistentes/casos y formación | Veinte fichas objetivo y cuatro familias |
| Enero-marzo 2027 | T11/T12/T16/T17: piloto, incidencias y comparación | Protocolo, muestra y capacidad revisados |
| Marzo-abril 2027 | T13/T14/T17/T19: evaluación, contraste e iteración | Informes y mejoras trazables |
| Abril-mayo 2027 | T03/T16/T19/T20/T21: estable, manuales y réplica | Kit verificable y responsables operativos |
| Mayo-junio 2027 | T19/T20: jornada, vídeo, kit e informe final | Evidencias completas y datos agregados |
| Septiembre 2027-junio 2028, condicionado | T20: diagnóstico, formación, réplica y kit v2 | Resultados del primer año y alcance aprobado |

Propuesta: iteraciones quincenales con demostración y revisión de evidencias. Llegar a diciembre presupone capacidad continua de desarrollo, responsable ASIR y validación docente semanal. La dedicación real no se ha facilitado: son hitos alineados con el anexo, no una estimación contractual. El primer sprint debe estimar tareas con el equipo disponible; si falta capacidad, priorizar P0, analítica mínima y evidencias frente a mejoras visuales.

Puertas de aceptación:

- **G0, antes de datos reales:** T01/T02/T03/T16 aprobados, permisos probados y copia restaurable.
- **G1, beta:** documento sintético → ingesta → cita verificable → interacción trazada → panel consistente; fallo controlado del proveedor.
- **G2, piloto:** fichas e instrumentos revisados, formación, comparación definida y carga medida.
- **G3, evaluación:** dataset suficientemente completo y análisis reproducible; declarar contingencia si procede.
- **G4, transferencia:** instalación por terceros, kit sin datos personales/secretos y acción formal con evidencia.

## 8. Trazabilidad con todos los objetivos

| Objetivo | Trabajos | Evidencia de cierre |
|---|---|---|
| OE1 Plataforma avanzada | T02-T10/T15/T21 | Estable, capturas, pruebas y uso real |
| OE2 Asistentes contextualizados | T04-T08/T17 | Veinte fichas con fuentes, actividad, límites y rúbrica |
| OE3 Aprendizaje autónomo | T09-T12/T19 | Línea base, pre/post, encuestas e informe |
| OE4 Comparación local/cloud | T07/T13/T14/T19 | Casos equivalentes y comparativa |
| OE5 Viabilidad | T03/T13/T14/T19 | Capacidad, coste y mantenimiento medidos |
| OE6 Analítica docente | T09-T11 | Patrones y decisiones documentadas |
| OE7 Privacidad y uso responsable | T01/T02/T15/T16 | Protocolo aplicado, revisiones e incidencias |
| OE8 Utilidad sectorial | T08/T17/T19 | Cuatro aportaciones y ocho mejoras |
| OE9 Competencias docentes | T08/T18 | Formación y rúbricas aplicadas |
| OE10 Autonomía e inclusión | T08/T12/T15/T18 | Accesibilidad, encuestas y uso crítico |
| OE11 Transferencia | T03/T08/T13/T20 | Kit, guía, vídeo, jornada y réplica |
| OE12 Informe final | T12-T14/T17/T19 | Hipótesis, resultados, límites y anexos agregados |
| OE13 Alumnado técnico | T03/T13/T14/T18/T20 | Bitácoras supervisadas y valoración competencial |

### Metas que deben medirse, no darse por logradas

| Indicador | Meta del anexo | Referencia |
|---|---|---|
| Muestra objetivo | 12 docentes, 250 estudiantes, 20 asistentes, 4 familias y 12 actividades evaluables | 6.2, p. 9 |
| Uso | 1.500 interacciones agregadas | 8.3, p. 15 |
| Contingencia metodológica | 6 docentes, 100 estudiantes, 10 asistentes y 6 actividades | 6.2/8.3, pp. 9/15 |
| H1 Autonomía | Mejora orientativa mínima del 10 % en entregas o actividad; alternativa cualitativa documentada si la comparación no es concluyente | 8.2, p. 14 |
| H2 Utilidad | Al menos 80 % de respuestas útiles en muestra auditada | 8.2, p. 14 |
| H3 Patrones | Cinco patrones accionables por familia o conjunto de actividades, con acciones/mejoras | 8.2, p. 14 |
| H4 Viabilidad/privacidad | Informe técnico de costes, límites y requisitos; cero incidentes graves | 8.2, p. 14 |
| H5 Transferencia | Kit y al menos diez asistentes reutilizables, con interés externo | 8.2, p. 15 |
| H6 Contraste | Cuatro aportaciones documentadas y ocho mejoras incorporadas | 8.2, p. 15 |
| H7 Aprendizaje técnico | Contribuciones supervisadas y evidencias de aprendizaje | 8.2, p. 15 |
| Utilidad docente | Al menos 70 % la valora alta/muy alta | 8.3, p. 16 |
| Difusión | Publicación inicial/avances, jornada, vídeo, resumen; 50 participantes acumulados, 10 centros o docentes interesados y 20 accesos/descargas/solicitudes del kit | 9.3, p. 19 |

Cada indicador necesita definición, numerador, denominador, periodo, instrumento y responsable. No presentar participación acumulada como personas únicas. La ausencia de incidentes registrados no demuestra por sí sola ausencia de incidentes reales.

## 9. Decisiones y matices por cerrar

1. 6.1 presenta H1-H6; 8.2 añade H7. Incorporar H7 al protocolo y confirmar correspondencia con coordinación, sin alterar el PDF firmado.
2. Veinte asistentes es el objetivo general; diez de contingencia y diez reutilizables de H5 son conceptos distintos. No rebajar compromisos sin una decisión formal.
3. Concretar antes del análisis si el 10 % de H1 significa mejora relativa o puntos porcentuales, y cómo se trata la falta de datos.
4. Voz local: aparece como resultado tecnológico y como actuación condicionada a viabilidad. Probar y documentar el alcance acordado.
5. Inventariar gobernanza/línea base realizadas y replanificar lo no hecho; septiembre ya ha pasado.
6. El documento no demuestra que se hayan comprado equipos, firmado acuerdos, formado participantes o confirmado personal externo. No marcarlo como realizado ni ejecutar compras/publicaciones a partir de sus textos.
7. No fijar proveedor comercial, tarifas, SLA, GPU o motor de voz antes de conocer presupuesto, hardware, autorizaciones y resultados.
8. Mantener la aprobación de usuarios por Jose, regla operativa vigente aunque no se detalle en el anexo.

## 10. Primer sprint propuesto

Duración orientativa: dos semanas, ajustada a dedicaciones reales.

1. Inventario y T01: responsables, instrumentos, muestra y protocolo mínimo.
2. T02: permisos y relación chat-asistente, con pruebas entre docentes/centros; revisar compartición y proxy.
3. T03: arranque estable y restauración real en entorno separado.
4. Diseñar esquema mínimo T04/T05/T09 y ensayar migración en una copia.
5. Preparar corpus sintético y primera recuperación con citas para T06/T07.
6. Acordar instrumentos iniciales T12 antes de ampliar uso con alumnado.

Demostración de cierre: dos centros sintéticos aislados, pendiente bloqueado, docente limitado a sus recursos, ingesta con fallo visible y respuesta con fuente verificable. Si no pasa, no abrir el piloto con datos reales.

## 11. Verificación y límites de esta entrega

No se afirma haber implementado T01-T21. Se entrega diagnóstico, orden de ejecución, dependencias, responsables y aceptación. El acceso intercentros, inferencia/RAG real, voz offline, capacidad, restauración y resultados educativos necesitan pruebas propias. El arranque local y el acceso del administrador no acreditan por sí solos esos resultados.

La documentación se registra como 0.1.3; el historial administrativo describe planificación, no capacidades nuevas de analítica o investigación.


Entrega técnica S-A (0.1.25): cuestionario voluntario de percepción por conversación/actividad, borrador y corrección con historial, telemetría sin textos y recuentos de participación autorizados. Véase [SPRINT_A_SATISFACCION_TELEMETRIA.md](SPRINT_A_SATISFACCION_TELEMETRIA.md). No completa pretest/postest, revisión metodológica ni paneles/nubes S-B (entregados después en 0.1.26).


Entrega técnica S-B (0.1.26): paneles de indicadores y nubes autorizadas, filtros de cohortes mensuales protegidas, supresión, publicación inmutable y exportación JSON con diccionario. Véase [SPRINT_B_INDICADORES_NUBES.md](SPRINT_B_INDICADORES_NUBES.md). S-C entrega controles de admisión y operación en 0.1.27; sigue pendiente validar 25 alumnos en el equipo RTX, no accesible todavía según Jose (19/10/2026). Véase [SPRINT_C_CONCURRENCIA_RTX.md](SPRINT_C_CONCURRENCIA_RTX.md).


Entrega técnica S-D (0.1.28): OCR local de imágenes y escaneos, adjuntos privados, adaptador visual declarado y revisión docente trazable antes del RAG. Véase [SPRINT_D_IMAGENES_OCR.md](SPRINT_D_IMAGENES_OCR.md). La evaluación del modelo visual real y validación de carga mixta en RTX quedan pendientes hasta disponer del equipo.


Entrega técnica S-E (0.1.29): voces del navegador conservadas y Piper CPU español seleccionable, lectura de respuestas propias por fragmentos, pausa/parada y cola independiente. Véase [SPRINT_E_VOZ_LOCAL.md](SPRINT_E_VOZ_LOCAL.md). Quedan pendientes escucha humana y validación mixta de 25 sesiones en RTX; S-F avatares es el siguiente desarrollo previsto.


Entrega técnica S-F (0.1.30): avatares y voz configurables por versión, catálogo local y modelos privados con validación y permisos, previsualización del historial y modo ligero. Véase [SPRINT_F_AVATARES_CONFIGURABLES.md](SPRINT_F_AVATARES_CONFIGURABLES.md). Actualización 0.1.31: CharacterStudio se conserva con integración privada; cinco originales archivados en PostgreSQL sin borrado, cuatro candidatos GLB válidos pendientes de responsable/centro/licencia y un VRM conservado sin candidato válido. La retirada del editor queda descartada. Pendientes: revisión de esos permisos y aceptación amplia en equipos de aula. Se mantienen los pendientes RTX, visión real y calidad de voz con oyentes.


Actualización 0.1.31: por petición del usuario se conserva CharacterStudio y se integra con recursos autenticados, exportación al catálogo privado y permisos de docente/centro. Se descarta su archivo o retirada. Cinco originales heredados migrados sin borrado a PostgreSQL privado y rutas protegidas; cuatro candidatos GLB válidos pendientes de asignación y licencia explícitas, un VRM conservado sin candidato válido y con restricción de redistribución. Administración dispone de revisión e incorporación auditada en /admin/avatars. Véase SPRINT_F1_CHARACTERSTUDIO_PRIVADO.md. Siguen pendientes inspección visual/exportación con WebGL, rendimiento en aula y acceso al hardware RTX. Las propuestas anteriores de retirar el editor quedan sustituidas por esta decisión.

Prueba técnica 0.1.31 completada con WebGL: CharacterStudio conserva el catálogo local, muestra un personaje y exporta un GLB con atlas 1024 al File pendiente de validar de MentorIA-FP. La prueba no incorporó ni publicó activos con licencia desconocida. Se mantiene la evaluación amplia de prendas/formatos VRM, reapertura visual de candidatos, usabilidad y rendimiento en aula.


Actualización 0.1.32: el VRM pendiente dispone de revisión técnica privada válida, conservando el original y el rechazo inicial. Se corrigen la conservación/validación de accesores dispersos, el tamaño de índices sin pérdida y el anclaje de primera persona; texturas de 512 px para cumplir 10 MiB. Se mantienen 44.352 triángulos y 16 expresiones. Nueva migración 0015 y previsualización/descarga administrativas; la incorporación requiere revisión explícita de responsable, centro y permiso adicional por Redistribution_Prohibited. Véase SPRINT_F2_REVISION_VRM.md. Continúan pendientes la autorización de los activos, la aceptación amplia en aula y el hardware RTX.


Actualización 0.1.33: revisión técnica adicional de los cuatro GLB privados, con ocho accesores, geometría base, materiales y piel comparados y reapertura del candidato existente sin sobrescribir originales. Visor administrativo con encuadre de inspección, giro/zoom y control aa exclusivo de VRM; informes adicionales inmutables. Véase SPRINT_F3_REVISION_GLB.md. Licencias, responsable y centro pendientes de acreditar; sin incorporación ni publicación automática.

Inspección visual 0.1.33: los cuatro GLB cargan por delante y por detrás con WebGL, pero presentan brazos alargados y piezas separadas. Se registran incidencias administrativas por huella; no están visualmente aprobados. Pendiente corregir skinning/matrices de enlace en copias nuevas y repetir la inspección, además de acreditar permisos.


Entrega 0.1.34: cuatro nuevas copias GLB con matrices de piel reconstruidas y alargamiento de brazos corregido, sin sobrescribir originales ni revisiones anteriores. Comparación histórica administrativa y confirmación de permisos vinculada a la copia seleccionada. Persisten pequeñas piezas y ajustes de vestuario de la geometría original, así como licencias y asignación pendientes. Véase SPRINT_F4_CORRECCION_PIEL_GLB.md. RTX sigue pendiente de acceso y medidas reales.


Entrega 0.1.35: corrección estática de geometría/vestuario de los cuatro GLB, accesorios aislados excluidos del dibujo, hombreras reajustadas en dos y bajo de abrigo separado de las botas en uno. Originales y todas las revisiones conservadas; comparación privada administrativa. Véase SPRINT_F5_GEOMETRIA_VESTUARIO_GLB.md. Siguen pendientes licencias/asignación y validación de animación si se incorpora en el futuro; RTX pendiente de acceso y medidas reales.


Seguimiento 0.1.36 (20/10/2026): DNS del bastión correcto, dos conexiones SSH al puerto externo 443 y HTTPS de la publicación agotadas antes de autenticación. No hay inventario ni despliegue remoto ni ensayo real de 25 alumnos. Se mantiene pendiente RTX y la capacidad local no cambia. Véase RTX_ACCESO_2026-10-20.md y deploy/rtx/README.md.


Entrega T08-A, 0.1.37: biblioteca pedagógica y rúbricas con versiones y decisiones inmutables, revisor solicitado, ámbito por docente/centro, reutilización de instrucciones aprobadas y exportación privada por versión. Gestor anterior y asistentes conservados. Véase SPRINT_8A_BIBLIOTECA_PEDAGOGICA.md. No completa la aceptación humana de T08: quedan asociación automática de plantilla/rúbrica en ficha, validación de rúbricas y aprobación de asistentes piloto por sus responsables. RTX y su prueba de 25 alumnos continúan pendientes de acceso; esta entrega funciona localmente.


Entrega T08-B, 0.1.38: vinculación explícita de plantilla y rúbrica aprobadas a versiones de asistentes, con copia inmutable, procedencia y huella obtenidas por servidor, adaptación de instrucciones, retirada y restauración por historial propio. Sin reasignación retroactiva ni actualización automática por cambios de biblioteca; conversaciones y corpus previos conservados. Cierra la asociación técnica pendiente de T08-A. Véase SPRINT_8B_VINCULOS_PLANTILLAS.md. Siguen pendientes validación metodológica/pedagógica y aceptación de asistentes por docentes; RTX permanece sin validar.


T11-A, 0.1.39: cinco señales explicables de percepción sobre cohortes mensuales publicadas y seguimiento docente con decisiones inmutables y control de concurrencia. Permisos actuales por responsable y centro; retirada/exclusión ocultan el seguimiento conservando evidencia. No se analizan conversaciones ni se infiere abandono de la inactividad. Umbrales fijos versionados; pendientes calibración, reglas adicionales de repetición/reformulación con autorización, validación de falsos positivos y aceptación humana de cinco patrones por familia/conjunto de actividades. No se da T11 completo ni se valida RTX. Véase SPRINT_11A_PATRONES_SEGUIMIENTO.md.


T11-B, 0.1.41: umbrales revisables por centro con perfiles inmutables, motivo, restauración como nueva revisión, copia de criterios en cada decisión y conflictos ante formularios obsoletos. Historial conservado aunque la señal no se active con los criterios nuevos; sin recalcular publicaciones ni reducir privacidad. Guía ilustrada actualizada. Véase SPRINT_11B_UMBRALES_VERSIONADOS.md. Siguen pendientes calibración/contraste humano, falsos positivos y patrones reales; T11 no se declara completo y RTX continúa pendiente.


T13-A, 0.1.42: banco privado de evaluación manual de respuestas sintéticas, casos/corpus/rúbrica versionados, procedencias configuradas propias o declaradas, revisión con historial, denominadores y exportación privada. Sin generación automática ni llamadas externas, sin alterar asistentes/conversaciones. Guía con capturas de ejemplo. Véase SPRINT_13A_BANCO_RESPUESTAS.md. No completa T13: quedan comparación real de tres configuraciones y generalista, ejecución automatizada, cegamiento, revisión metodológica y métricas de recuperación/latencia/costes. T12 requiere instrumentos/protocolo docente y RTX permanece pendiente.


T13-B, 0.1.43: comparador local automatizado de dos modelos Qwen y cuatro configuraciones (tres con corpus y control generalista), con casos sintéticos de SMR, cocina, administración, falta de respaldo e inyección. Recuperación por embeddings/coseno en memoria y política extractiva compartida; informes privados con corpus, vectores, prompts, respuestas, huellas, uso y latencias. Tres tandas completadas (60 respuestas), sin cambiar BD ni versiones. La rúbrica sigue siendo humana; no se ejecuta el chat de producción ni se completan revisión ciega, protocolo metodológico, validación de utilidad, costes o pruebas RTX. Véase SPRINT_13B_COMPARACIONES_LOCALES.md.


S-C2, 0.1.44, 21/10/2026: SSH operativo; controlador NVIDIA abierto reparado con reinicio y RTX PRO 6000 de 97 887 MiB verificada. Motor privado llama.cpp/CUDA 13 y Qwen3.5-4B Q4_K_M fijados por imagen/revisión/huella. Ensayo real en base aislada, dos procesos y 50 cuentas ficticias: ráfagas 1/5/10/20/25/30/50 y 30 minutos de 25 usuarios, 11 475 solicitudes sostenidas sin errores, 5967/5967 evidencias RAG del documento esperado y p95 4,364 s; pico observado de 25 slots activos. Calidad: 3/3 coincidencias y 2/2 abstenciones esperadas; cancelación real comprobada sin respuesta tardía. Prueba mixta breve: OCR/voz funcionales y dos rechazos 429 por la exclusión OCR; no valida 25 sesiones mixtas. Catálogo RTX adicional sin reasignar versiones; túnel supervisado y clave por modelo, capacidad global 25 tras las comprobaciones, rutas locales a 1. Guía con gráfico administrativo. Pendientes aceptación docente/SLO, contexto largo, carga mixta sostenida, otros modelos, GPU/VRAM/fallos y multinodo. Véase SPRINT_C2_RTX_REAL.md.


S-C3, 0.1.47, 22/10/2026: Isard completó 30 minutos de 25 alumnos ficticios con RAG, una imagen OCR y descarga de voz Piper por ciclo: 4881 ciclos sostenidos, cero errores, OCR y citas del centro propio verificados. P95 texto 1.554 s, primer WAV 9.449 s y ciclo 10.545 s. Corregidos rechazos iniciales y adelantamientos en las colas; perfil Isard de cuatro OCR y cuatro Piper, 32 admitidos y 120 segundos de espera. Datos y versiones anteriores conservados. Prueba de backend local: no valida red/navegadores del aula, escucha, PDF simultáneo, visión nativa, respuestas largas ni otros modelos. Los pendientes anteriores de carga mixta quedan resueltos únicamente para este perfil sintético; continúan aceptación humana/SLO y los demás alcances. Véase [S-C3](SPRINT_C3_CARGA_MIXTA_ISARD.md).
