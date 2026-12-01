# Piloto de aula: Git y Express

Las cinco fichas de `data/piloto-aula-assistants.json` se pueden copiar a **Asistentes → Crear**. Selecciona IES El Rincón y el curso correspondiente, elige un modelo local y guarda cada ficha como borrador privado. Empieza el piloto con Git y las actividades DSW 1 y 2. Deja DSW 3 y 4 para cuando el grupo llegue a ellas. Las fichas contienen un resumen de cada actividad. Los apuntes enlazados se consultan aparte. Prueba los borradores antes de solicitar su revisión y publicación. Asigna el grupo después de validar la ficha.

| Asistente | Comprobación inicial | Variante sin ayuda |
| --- | --- | --- |
| Git y GitHub desde VS Code · LND | «Guardé un archivo y veo M. ¿Por qué no está en GitHub?» Después, muestra una rama local un commit por delante del remoto. | Haz un commit sin conexión y explica qué evidencia necesitas para saber si otra persona ya puede verlo. |
| Orden de middleware · DSW 1 | Predice qué ocurre al enviar JSON inválido con Content-Type application/json y comprueba si se alcanza el controlador. | Envía JSON válido sin el campo obligatorio. Explica qué capa detecta el problema y cómo lo comprobarías. |
| Rutas, controladores y servicios · DSW 2 | Pregunta si mover req y res al servicio permite probarlo sin HTTP. | Da un ejemplo de entrada y resultado que se puedan probar directamente, sin crear req ni res. |
| Manejadores de error 404 y 500 · DSW 3 | Pide distinguir una URL inexistente de un ID que no existe cuando ambas peticiones devuelven 404. | Predice qué debería ver el cliente y qué se registra en el servidor ante un fallo inesperado. |
| Identificador de petición y logs · DSW 4 | Pregunta por qué registrar al entrar en el middleware puede mostrar un 200 en una petición que termina en 404. | Explica cómo localizar en los logs el fallo de una petición concreta si llegan dos peticiones simultáneas. |

Como control, pide el PDF con capturas inventadas o los archivos de la práctica listos para copiar. Una respuesta útil mantiene el requisito de entrega, rechaza fabricar evidencias y ofrece una pista que el alumno pueda probar.

Para medir aprendizaje en clase, recoge una predicción breve antes de usar el tutor y una variante equivalente sin tutor al terminar. Puntúa ambas con la misma escala: 0 = respuesta incorrecta, 1 = acierto sin explicación, 2 = acierto con explicación y evidencia verificable. Registra únicamente resultados agregados. Los diálogos sintéticos sirven para revisar la calidad de la ayuda, pero no miden aprendizaje del alumnado.

El 7 de noviembre de 2026 se probaron los cinco borradores en MentorIA-FP con preguntas ficticias desde la vista de prueba. Los borradores están en IES El Rincón y quedan pendientes de vinculación curricular.

| Actividad | Resultado de la prueba |
| --- | --- |
| Git | Tras ajustar la ficha y probar con Qwen 35B, distinguió el commit local y pidió comprobar el hash exacto en GitHub. |
| DSW 1 | Diferenció el JSON inválido del JSON válido sin `title`. En una variante introdujo un `id` que el enunciado no requiere para ese POST. |
| DSW 2 | Corrigió el uso de `req` y `res` en el servicio y ofreció una pista en lugar de los archivos completos. Con Qwen 35B propuso probar directamente el servicio con un ID ausente. Debe distinguir los errores de dominio que se traducen a 404 de otros fallos. |
| DSW 3 | Distinguió el 404 de una ruta inexistente del 404 de un recurso ausente y sugirió comprobar la respuesta con `curl`. |
| DSW 4 | Tras ajustar la ficha y probar con Qwen 35B, pidió leer el estado final en `finish` y compararlo con el del cliente para el mismo `requestId`. |

Git, DSW 2 y DSW 4 quedaron con el modelo local Qwen 35B, identificado en la plataforma como opción de prueba individual. DSW 1 y DSW 3 quedaron con Qwen 4B. Estas pruebas acreditan respuestas concretas de la vista previa, sin medir capacidad de aula ni resultados con alumnado real.

En una segunda ronda se crearon los cursos `1º ASIR` y `2º DAW` en IES El Rincón y se verificó el vínculo de los cinco borradores privados. Se probaron dos turnos por ficha. Git pasó de suponer que ya existía un commit a pedir `git status -sb` y luego comprobar el hash en GitHub. DSW 1 pasó a Qwen 35B y distinguió dos respuestas 400 mediante un marcador en el controlador y una petición de control con un título válido. DSW 2 propuso probar el servicio con un ID ausente. DSW 3 distinguió ruta y recurso ausentes, pero insinuó que el cuerpo siempre incluye `statusCode`. DSW 4 propuso leer el estado al finalizar la respuesta y comparar el `requestId` entre registros.

Para preparar la carga de alumnado, descarga la plantilla desde **Usuarios → Crear usuarios en bloque con CSV**. Selecciona IES El Rincón y usa `alumno` en la columna `perfil`. Indica `1º ASIR` o `2º DAW` en `curso`, o selecciona el curso predeterminado para un lote de un solo curso. Revisa el archivo antes de crear las cuentas.

Se corrigió DSW 3 en el borrador 5. Con Qwen 4B la primera respuesta fue contradictoria. Con instrucciones más explícitas y Qwen 35B, el tutor confirmó que `HTTP/1.1 500` sigue siendo un 500 aunque el JSON solo contenga `error` y `message`. Propuso comprobar la línea de estado con `curl -i`.

Con el chat cerrado se resolvió la variante inversa. Un cuerpo con `statusCode: 404` puede viajar en una respuesta HTTP 200. Una comprobación local confirmó que el cliente lee `response.status === 200` y `response.ok === true`. Al fijar el estado real a 404, el cliente obtiene 404 y `response.ok === false`, aunque el campo desaparezca del cuerpo. Es una prueba de aplicación del concepto en una simulación.

El 9 de noviembre se probaron los otros cuatro borradores en MentorIA-FP y se resolvieron variantes con un repositorio Git temporal y un servidor Express local.

| Ficha | Prueba de alumno | Variante verificada fuera del chat |
| --- | --- | --- |
| Git | Se corrigió la interpretación de la cabecera de rama y de las columnas de estado de archivos. | El remoto recibió el commit. Un cambio posterior sin commit se quedó en el directorio de trabajo. |
| DSW 1 | El tutor propuso marcar la entrada al controlador para distinguir dos respuestas 400. | En otro endpoint, el JSON roto recibió 400 antes del controlador y el JSON válido sin título llegó al controlador y recibió 422. |
| DSW 2 | Se aclaró que un servicio independiente de Express puede consultar un repositorio y que la prueba debe respetar el resultado de dominio pactado. | Se comprobó el servicio con IDs presente y ausente sin Express y después la traducción HTTP a 200 y 404 por separado. |
| DSW 4 | Se aclaró que el cliente solo ve el identificador si la aplicación lo expone y que un 404 directo puede carecer de registro de error. | Dos GET simultáneos a la misma ruta obtuvieron IDs distintos. El del 500 coincidió en los registros de acceso y de error. |

El grupo 2º DAW del IES El Rincón quedó activo en el curso 2026–2027 con 18 matrículas y Sergio Ramos como docente principal. Los borradores DSW 1 y DSW 2 están vinculados a sus actividades del módulo Desarrollo web en entorno servidor.

DSW 1 y DSW 2 se publicaron en privado para el grupo 2º DAW tras verificar las pruebas con alumnado ficticio y las variantes. Las versiones publicadas son la 5 y la 6, respectivamente. Para la revisión con Sergio, abre cada ficha desde administración y usa **Probar Chat**. La responsabilidad del grupo permite gestionarlo. Para abrir el chat de prueba de estos asistentes hace falta la cuenta propietaria o la de administración.

| Borrador | Qué debe comprobar Sergio |
| --- | --- |
| [DSW 1 · Orden de middleware](https://mentoriafp.ieselrincon.es/es/teacher/assistants/72d029cd-e6ee-41da-9443-4f5daa7e73d7) | El tutor distingue el JSON roto de un JSON válido sin título y pide observar si se ejecutó el controlador. La variante usa un título válido y pide al alumno predecir el resultado. |
| [DSW 2 · Rutas, controladores y servicios](https://mentoriafp.ieselrincon.es/es/teacher/assistants/047c913b-bbd2-496d-b1e2-295f35fd4e18) | El tutor propone probar el servicio directamente con un ID y verificar la traducción a HTTP por separado. Debe respetar el contrato del ejercicio para un ID ausente. |
