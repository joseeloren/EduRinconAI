# Tres demostraciones temáticas · 0.1.50

Se crean por encargo tres asistentes nuevos y privados, propiedad de josefranciscolorenzo y bajo el centro ya existente Laboratorio local MentorIA-FP · datos sintéticos. Se mantienen en Borrador, sin publicación ni asignación al alumnado, sin curso/actividad real y excluidos de indicadores educativos. Cada uno conserva v1 inicial y v2 con ocho fuentes listas vinculadas; los asistentes anteriores no se editan.

| Asistente | Casos propios |
|---|---|
| Contabilidad básica · PGC 2007 · DEMO | Caja/banco, compra al contado y a crédito, pago, venta a crédito, cobro, patrimonio neto y saldo bancario |
| Triaje Manchester · simulación educativa · DEMO | Finalidad, categorías generales, ordenación de tarjetas ya etiquetadas, prioridad y llegada, registro, revisión, inventario y límites |
| Hardware básico · DEMO | Componentes, RAM/SSD, módulos RAM, espacio libre, periféricos, compatibilidad de etiquetas ficticias, inventario y bits/bytes |

Los 24 documentos TXT y sus huellas están en data/thematic-demos; el manifiesto contiene preguntas y respuestas esperadas, límites y referencias. scripts/inference/generate-thematic-demos.mjs reproduce esas fichas de autoría propia. No se importan páginas ni manuales completos. La ingesta se realiza por la API autenticada, con procedencia/autorización y el procesador real de embeddings. La fuente se vincula al guardar otra versión; nunca se edita una ficha histórica.

## Referencias conceptuales consultadas el 22/10/2026

Contabilidad: [Real Decreto 1514/2007, PGC, texto consolidado del BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19884). Los códigos de cuentas son referencias al PGC; empresas, importes y ejercicios son inventados. Los asientos omiten IVA y ajustes solo por simplificación didáctica, sin afirmar exenciones ni sustituir normativa o asesoramiento.

Manchester: [MTS, uso y formación](https://www.triagenet.net/classroom/course/section.php?id=3500&lang=en) y [OMS, categorías generales de sistemas de triaje, 2024](https://www.ncbi.nlm.nih.gov/books/NBK609544/table/annex1.tab1/). No se reproducen diagramas ni discriminadores MTS. Los ejercicios ordenan tarjetas cuya etiqueta aporta el docente, sin pacientes ni síntomas. No hay asignación de colores clínicos, tiempos objetivo ni acreditación. La referencia a categorías no constituye herramienta autorizada ni aval de MTS/OMS.

Hardware: [IBM, componentes físicos y funciones](https://www.ibm.com/think/topics/hardware). Capacidades, inventarios y etiquetas de compatibilidad son propios e inventados. No son recomendaciones de compra ni acreditan compatibilidad o reparaciones reales.

## Validación y operación

Cuatro pruebas de integridad, longitud y soluciones: 24 fuentes de un fragmento, SHA-256, cinco asientos equilibrados y cálculos independientes. Nueve comprobaciones de guía adicionales. RAG real de producción: las 24 preguntas de las fichas recuperan el documento esperado y un extracto literal de su solución; tres reformulaciones responden con respaldo y tres preguntas de otro tema se abstienen. Total 30 comprobaciones correctas. Es literalidad/recuperación de material sintético, no validación pedagógica, clínica ni fiscal.

La consulta sigue siendo extractiva: usar preguntas completas del saludo o de las fichas. No se modifica la arquitectura de conversación ni se promete resolución de referencias como «¿qué ejercicio?» sin contexto. Para uso docente real, preparar una copia con ámbito curricular, procedencias y revisión/publicación habituales.

Antes de la carga se creó backup-1792655022808-17ac971c75fb; restauración separada verificada de 53 tablas y cinco archivos en 9522 ms, destino de ensayo eliminado. No hay migraciones nuevas. El informe privado .local-inference/thematic-demos/applied.json contiene identificadores, fuentes, versiones y resultados, sin contraseñas ni cookies. La guía administrativa tiene la sección demostraciones-tematicas con pasos y límites. La entrega incrementa una sola vez la versión a 0.1.50.

## Publicación final

0.1.50 compilada y activada en Isard. Ambos dominios HTTPS verifican los tres borradores, ocho documentos listos por asistente con las huellas originales, v1/v2 conservadas, isPublic=0, isEnabled=false, ausencia de publicación y analyticsExcluded=true. Guía 0.1.50 disponible. La admisión e ingesta anteriores se restauraron tras el cambio; no se alteran límites del motor.

Recuentos finales: 243 asistentes, 797 versiones, 20 migraciones y 53 tablas. Son tres asistentes y seis versiones adicionales; sin edición ni borrado de los anteriores. Las comprobaciones de versión pasaron tanto localmente como en el contenedor. Los recuentos remotos están en /home/isard/mentoria-production/evidence-demos-0150/counts.json. Los informes de las 30 consultas y de comprobación HTTPS se conservan en .local-inference/thematic-demos localmente. La copia auxiliar de estos informes por SCP no se completó: tras corregir el propietario del directorio, las dos conexiones siguientes al bastión agotaron el plazo. Esto ocurrió después de verificar los tres borradores y la versión 0.1.50 por ambos dominios HTTPS. No se incluyen contraseñas, cookies ni perfiles de acceso en las evidencias.
