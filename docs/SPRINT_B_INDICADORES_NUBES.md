# S-B: indicadores educativos, paneles y nubes

Entrega técnica 0.1.26, 18/10/2026. Amplía S-A sin modificar las versiones, documentos, mensajes o modelos de los asistentes. El cuestionario sigue siendo un instrumento de percepción pendiente de revisión metodológica.

## Alcance implementado

- Paneles `/teacher/analytics` y `/admin/analytics`, enlace Indicadores en navegación y acceso desde la ficha del asistente. API `/api/analytics` y administración `/api/analytics/control`, con rol/aprobación/centro/propiedad comprobados en servidor. El administrador consulta entre centros; el docente solo conserva acceso a recursos propios en su centro actual. No se abre acceso a conversaciones o respuestas individuales.
- Participantes únicos por cohorte, conversaciones activas/nuevas, tareas iniciadas y finalizadas declaradas, finalización de sesiones, recurrencia dentro de la cohorte, mensajes de alumno/respuestas por separado, errores, aperturas de fuentes, tiempo observado, estados RAG y percentiles de duración completa de ejecución. No se cuentan salud HTTP, sondeos de motores, saludos o quiz.
- Distribución 1–5, no valoración, media y mediana por ítem e instrumento, logro declarado y participación vigente/elegible. No se transforma null en cero ni se suma una corrección como otro participante. La última revisión anterior al cierre define el estado; una respuesta de un mes anterior puede seguir vigente en una conversación activa.
- Filtros de meses, centro, ciclo/curso, módulo, actividad, grupo principal, asistente, versión e instrumento. Gráficos con tabla accesible y nube con frecuencia/origen en tabla. Exportación JSON con filtros aplicados, política, versiones, diccionario y límites. No se exportan identificadores de alumnos, mensajes o comentarios.
- Marca explícita de exclusión en usuarios/asistentes, administrada por cuenta ADMIN. La migración marca material sintético ya identificado por sus limitaciones/procedencia; la carga de nuevos materiales sintéticos mantiene la marca. Las pruebas se ejecutan en bases independientes que se eliminan.

## Publicación y protección frente a diferencias

La política `monthly-cohorts-v1` publica una sola instantánea inmutable de cada mes UTC cerrado, por decisión del administrador tras revisar exclusiones y vocabulario. No hay actualización de cifras en directo, rangos diarios, agrupación arbitraria ni totales que incluyan celdas suprimidas. Un reintento/concurrencia reutiliza la misma publicación. La retirada del mes completo la oculta en paneles/exportación y es irreversible; no permite recalcular o republicar ese mes.

Una cohorte fija combina mes, propietario/asistente, centro/ciclo/curso/módulo/actividad/periodo, primer grupo UUID ordenado de la sesión (o ninguno), versión e instrumento. El grupo principal evita duplicar sesiones con múltiples grupos; no equivale a cualquier matrícula actual. Solo se publican celdas con al menos cinco participantes distintos. Los filtros seleccionan esas celdas completas y nunca reconstruyen un resto oculto. Cada celda conserva sus cifras frente a filtros amplios/intersecciones; no se ofrece una suma global de participantes, pues pueden participar en varias cohortes.

La participación y cada ítem de satisfacción tienen supresión complementaria: si una categoría no vacía contiene menos de cinco participantes distintos, se suprime todo el bloque/ítem, incluyendo media/mediana. Una persona que repite una puntuación en varios intentos no alcanza por sí sola el mínimo. Las latencias requieren cinco participantes con duraciones registradas. «Sin datos suficientes» no significa cero. No es privacidad diferencial ni una garantía frente a toda información externa o composición entre conjuntos de datos.

## Nube autorizada y revisada

Se añade una casilla opcional de autorización del uso del comentario, desmarcada inicialmente. Las escalas y el identificador del instrumento de percepción no cambian; es metadato opcional de uso del comentario. Las respuestas antiguas sin autorización explícita no contribuyen. Se toma el consentimiento de la revisión vigente al corte mensual. Un borrador no contribuye.

La administración selecciona términos de un catálogo genérico cerrado español/inglés; no se muestran comentarios o nombres como candidatos y no se admite vocabulario arbitrario. Normalización Unicode, minúsculas/tildes, stopwords, retirada de URLs/correos/identificadores numéricos y bloqueo de tokens de nombres/usuarios conocidos preceden al recuento. Cada palabra debe aparecer en cinco participantes distintos de la misma cohorte. Repetirla o usar varias conversaciones no aumenta su presencia por persona. Los identificadores y comentarios no se guardan en la instantánea: solo dimensiones académicas, cifras y términos protegidos.

Los controles reducen exposición; no garantizan anonimato perfecto. Una palabra genérica puede tener significado contextual o coincidir con un nombre desconocido. Revisar finalidad, términos y uso con coordinación. Para revocar una publicación problemática se retira el mes; no se edita un aporte individual permitiendo comparar antes/después.

## Definiciones y límites operativos

El mes usa UTC, no la fecha civil de Canarias. Una conversación es activa si empezó o tiene eventos en ese mes; los eventos se recortan al mes. Nuevas e iniciadas no son lo mismo que activas. Finalización cuenta solo si se declaró en ese mes. La recurrencia es más de una conversación dentro de esa cohorte/mes, no retención entre meses. p50/p95 usan interpolación lineal sobre duraciones completas de ejecuciones CHAT, también errores medidos; no miden primer token ni disponibilidad histórica.

La observación del navegador y la telemetría siguen siendo aproximadas/de mejor esfuerzo. No se infiere tiempo de estudio, aprendizaje o dificultad. La publicación considera aprobación, centro/curso y marcas de prueba vigentes al publicar, sin reconstruir toda la matrícula histórica. Cambios posteriores no reconstruyen cifras congeladas. Un asistente marcado excluido se oculta completo en consultas; una exclusión posterior de una cuenta requiere retirar los meses publicados afectados si procede.

Límites iniciales: 20000 sesiones y 500000 eventos por publicación; hasta 12 meses por consulta/exportación; selector administrativo de exclusión con los primeros 500 recursos por tipo. Si se excede la publicación se rechaza sin salida parcial. No hay programación automática, CSV de respuestas o medias globales entre centros. Revisión metodológica, conservación y contraste de accesibilidad en dispositivos reales de aula siguen pendientes. Los controles son nativos, las tablas tienen encabezados y las visualizaciones decorativas se acompañan de alternativa textual.

## Migración y verificación

`0010_educational_analytics.sql` añade `analytics_releases`, índices únicos/inmutabilidad de publicación y las marcas de exclusión. No cambia migraciones ya aplicadas. Aplicar con `npm run db:migrate`, tras copia privada y restauración en destino nuevo. Las copias incluyen publicaciones, vocabulario, marcas y trigger; no se restaura sobre la base de aplicación para ensayar.

- 213 pruebas unitarias: agregados/percentiles, escalas/null, consentimiento, normalización/redacción, términos repetidos y suprimidos, filtros atómicos, límites de fechas y ausencia de identificadores en las celdas.
- 45 comprobaciones HTTP/SQL de S-B: totales conocidos, dos centros y dos docentes del mismo centro, publicación simultánea, exclusiones, grupos pequeños y filtros solapados, correcciones posteriores al corte, inmutabilidad, exportación, traslado/revocación, ES/EN y retirada irreversible.
- 49 comprobaciones de regresión S-A y 26 de operación/copia/restauración con datos exclusivamente sintéticos y destinos independientes.
- Regresión de seguridad/RAG: 321 comprobaciones superadas.
- Compilación de producción y verificación de versión/guía completan la entrega. Las cifras de prueba no se escriben como uso del alumnado en la instalación.

Siguiente sprint: S-C, admisión, colas y ensayo de concurrencia en RTX. Esta entrega no acredita capacidad de inferencia para 25 alumnos.

La demostración local identificada en su registro privado syntheticOnly se marca también mediante el control administrativo de exclusión; su cargador conserva esa marca. No se modifica una migración ya aplicada ni se cambian fichas o chats para clasificarla.
