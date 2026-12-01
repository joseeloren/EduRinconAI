# Movimiento de avatares — 0.1.59

El visor 3D aplica respiración, balanceo y giro suaves mediante desplazamientos absolutos acotados, sin acumular transformaciones. Los modelos geométricos añaden parpadeo y asentimiento durante el audio. Los GLB y VRM importados se animan como conjunto: no se retargetea el esqueleto, no se reproducen clips ni se cambian ropa, materiales o archivos. Los VRM utilizan aa y blink únicamente cuando existen. No hay sincronización fonética.

Movimiento inicial admite Sin movimiento o Movimiento suave también para importados. Guardar sigue creando una ficha nueva mediante el flujo existente. Animar avatar/Pausar movimiento es una preferencia temporal del panel, sin escritura de base de datos. Las versiones anteriores, el modelo Qwen y los originales permanecen intactos. La revisión técnica con órbita queda quieta.

El estado de habla procede de la reproducción compartida ya utilizada por Piper y la voz del navegador. Pausar o terminar audio cierra la boca y cesa el asentimiento de habla; la respiración de reposo continúa hasta pausar movimiento. La vista ligera sigue estática, y movimiento reducido impide montar el 3D y muestra un aviso explicativo. WebGL ausente o perdido conserva la alternativa ligera.

Validación: 86 pruebas de avatares en 16 archivos, incluidas cotas numéricas, ausencia de deriva, fin de habla, pausa/reanudación temporal, catálogo histórico y movimiento reducido; comprobación TypeScript local y compilación de producción en Isard. El navegador integrado de esta sesión tiene movimiento reducido activo: permite verificar el aviso y la alternativa estática, pero no acredita una inspección visual de la animación 3D. Esa inspección requiere un navegador con WebGL y animaciones permitidas. No se presentan los mocks de componentes como una prueba gráfica real.


## Corrección 0.1.60

Movimiento reducido mantiene la apertura estática, pero permite activar expresamente Usar 3D (quieto) y luego Animar avatar dentro de cada panel, sin cambiar preferencias del sistema. Al activar la preferencia durante el uso, el panel vuelve a estático. Sin WebGL o autorización no puede activarse. La limitación de bloqueo absoluto y la inspección visual pendiente descritas para 0.1.59 corresponden al ensayo anterior. La suite actual supera 88 pruebas; la activación expresa, regreso a ligero, falta de WebGL y cambio dinámico de preferencia tienen cobertura de componentes.


Comprobación pública posterior a 0.1.60: el navegador integrado mantuvo movimiento reducido activo. Se abrió Usar 3D inicialmente quieto, se activó Animar avatar, se inspeccionó el Robot Expresivo renderizado y su balanceo en capturas sucesivas, y se comprobó Pausar movimiento y reactivación. Piper reprodujo una respuesta existente con Lectura en curso y volvió a En reposo al terminar. La captura privada .local-inference/avatar-motion/avatar-animado-0160.png muestra el modelo 3D, el control Pausar movimiento y el aviso de accesibilidad conservado. No se cambió la preferencia del sistema, ni la versión 3 del tutor, ni sus modelos o archivos. La imagen b2ee2e3f6162 quedó saludable; admisión e ingesta reanudadas. No se ha ensayado visualmente cada avatar privado ni se certifica sincronización fonética.


## Gestos corporales 0.1.61

Se añaden rotaciones aditivas de torso, cabeza, brazos y antebrazos sobre su pose inicial. Se reconocen nombres del Robot Expresivo y rigs compatibles; para VRM se usan los huesos normalizados que el runtime copia al esqueleto de renderizado. Los modelos geométricos incluyen brazos articulados. No se reproduce ningún clip externo ni se cambian modelos, materiales o archivos originales. Los modelos sin rig reconocible conservan el balanceo del conjunto.

La señal de reproducción de voz interpola una intensidad entre reposo y habla de forma exponencial, independiente de 30/60 fps. El reposo mantiene respiración y variaciones pequeñas; el habla añade gestos de brazos alternos y cabeza sin interpretar semánticamente las palabras. Las rotaciones se recalculan desde una copia de la pose inicial y están acotadas a menos de 0,16 radianes por eje. Pausar movimiento restaura exactamente esas copias; la inspección técnica no anima el rig. La activación expresa con movimiento reducido de 0.1.60 se conserva.

Pruebas: 93 pruebas en 17 archivos y TypeScript local correctos. La prueba de GLTFLoader sobre RobotExpressive.glb real encuentra las seis articulaciones, comprueba desplazamiento de vértices skinned, restauración con error menor de 1e-6 y bytes originales intactos. Las pruebas cubren ausencia de deriva después de 1000 aplicaciones, recuperación de pose, nombres ambiguos, fallback sin rig, huesos normalizados y transición temporal. Esta cobertura no certifica el aspecto de todos los avatares privados: sus ejes locales y vestuario deben revisarse visualmente.


Comprobación de producción: imagen b8600efe9d6b saludable en Isard. En el navegador público se activó Usar 3D y Animar avatar manteniendo movimiento reducido. Se revisó el Robot Expresivo en encuadre de retrato en reposo y durante la lectura Piper de una respuesta existente; el panel pasó a Lectura en curso y volvió a En reposo al terminar. Se comprobó Pausar movimiento y reactivación. Las capturas privadas cuerpo-reposo-0161.png y cuerpo-habla-0161.png están en .local-inference/avatar-motion/. La inspección visual se limita a este modelo y encuadre; no acredita todos los avatares privados. El tutor conserva su versión 3, sin nuevas conversaciones ni cambio de modelo. Admisión e ingesta reanudadas con sus valores anteriores.


## Profesor Base: recuperación 0.1.62

La T-pose provenía de una regresión del visor: profe.glb no contiene animaciones propias y el visor protegido solo añadía gestos sobre su pose de enlace. Los clips externos que utilizaba avatar-scene.tsx seguían presentes en public/animations, pero no estaban conectados al visor actual.

Se recuperan cuatro clips originales de reposo y cuatro de conversación del mismo esqueleto. Se clonan pistas de quaternion de huesos coincidentes, se omite el inicio de 0,33 s y se eliminan traslaciones y escalas para evitar saltos del conjunto. El mezclador establece una postura de reposo antes de mostrar el modelo, cambia de familia con el estado de reproducción, cruza poses durante 0,45 s y rota variaciones cada diez segundos. Pausar congela el fotograma actual; no detiene las acciones de una forma que devuelva al modelo a T-pose. Al desmontar se libera el mezclador. Solo se aplica a legacy-profe, no a modelos privados o rigs diferentes. La revisión técnica sigue mostrando la pose original sin clips.

La miniatura profe-idle.png se deriva del primer clip con el renderizador CPU existente; el manifiesto conserva SHA-256 de profe.glb y de la animación usada. profe.png y los GLB originales no se sobrescriben. Para regenerarla: node --import tsx scripts/avatars/render-catalogue-posters.mjs --profe-idle.

Validación previa al despliegue: 94 pruebas de avatares y TypeScript correctos. El ensayo de runtime carga los ocho clips reales, comprueba que ambas manos parten al menos 0,2 unidades bajo los hombros, que hay movimiento, que pausar conserva exactamente la postura y que no cambian las posiciones del esqueleto ni los bytes originales. Comprueba también que las pistas de origen no se modifican y que la liberación restaura la pose de enlace. La miniatura se inspeccionó visualmente con los brazos bajos y su manifiesto se validó por huellas.


Comprobación pública de 0.1.62: imagen 37349a88bc7f saludable. Se abrió Probar Chat de la última ficha guardada por el usuario (versión 5, Profesor Base), sin editarla ni crear una versión nueva del asistente. Conversación de prueba ffc977bd-bd57-42e2-ad89-f2b0e9ddce30 con su saludo inicial. En el navegador se verificaron postura inicial con brazos bajos, animación de reposo, gestos de conversación al reproducir el saludo con Piper, vuelta al reposo y pausa/reanudación sin T-pose. Capturas privadas profesor-reposo-0162.png, profesor-habla-0162.png y profesor-pausa-0162.png en .local-inference/avatar-motion/. Se mantuvo movimiento reducido y se activó 3D expresamente; no se alteró la accesibilidad del sistema. El chat de prueba quedó abierto animado. Guía e historial sincronizados; admisión e ingesta reanudadas. No se han recuperado automáticamente clips en modelos distintos de Profesor Base ni se certifica sincronización fonética.


## Preferencia de apertura del Profesor Base — 0.1.63

El chat autenticado pasa el identificador del usuario de la sesión como ámbito de una preferencia local. Solo el modelo legacy-profe puede recordar los estados light, still y animated; no hay ámbito en las previsualizaciones del editor o historial ni en conversaciones compartidas. La clave se separa por usuario y el navegador la separa por origen. El valor solo contiene revisión y modo, sin mensajes, documentos ni datos de centro. No cambia el esquema, las versiones del asistente o los permisos.

La lectura ocurre después del montaje y las escrituras solo al usar los controles. Un estado guardado animado recupera el 3D y movimiento con elección expresa, aun con movimiento reducido preexistente. Al cambiar el sistema a movimiento reducido durante el uso se vuelve a vista automática estática y se retira el consentimiento local guardado. No se cambia la accesibilidad del sistema. WebGL, fallo del modelo y permisos conservan prioridad sobre la preferencia. Los errores de lectura se ignoran y los de escritura muestran un aviso, sin impedir el uso temporal del visor.

Validación local: 101 pruebas de avatares en 19 archivos y TypeScript correctos. Cobertura nueva: reapertura con movimiento reducido, pausa y ligero persistidos, separación de usuarios/modelos/previsualización, datos corruptos, almacenamiento bloqueado, WebGL ausente y retirada de preferencia al cambiar movimiento reducido. Después del ajuste para conservar la vista al desactivar movimiento reducido, se repitieron las 12 pruebas de controles y almacenamiento, correctas. No se sincronizan paneles abiertos, otros dominios o dispositivos.


Comprobación de producción 0.1.63: imagen df764287e0ae saludable, guía e historial sincronizados. En el chat público existente ffc977bd-bd57-42e2-ad89-f2b0e9ddce30 (versión 5) se eligieron Usar 3D y Animar avatar. Tras recargar se recuperó automáticamente Modo ligero / Pausar movimiento activado y el aviso de preferencia recordada. Una pestaña nueva del mismo chat confirmó el mismo resultado sin pulsar los controles. Se mantuvo movimiento reducido y se inspeccionó el profesor renderizado. Captura privada: .local-inference/avatar-motion/profesor-recordado-0163.png. No se modificaron versiones, originales ni conversaciones; admisión e ingesta reanudadas. La persistencia de pausa y ligero, el aislamiento por usuario y el almacenamiento bloqueado están cubiertos en componentes; no se inició sesión con otras cuentas en producción.


## 0.1.66 — Vista 3D y animación automáticas

Se retiran Modo ligero, Usar 3D, Animar avatar y Pausar movimiento en chats y previsualizaciones de asistentes, además de los selectores Presentación y Movimiento inicial del formulario. Se fuerza `motion=true` sin consultar modo/gesto histórico, ancho de pantalla, preferencias locales ni movimiento reducido del sistema. No se modifican registros ni archivos originales. El ajuste del sistema permanece intacto. La voz sigue fijada al crear.

El chat muestra el panel también en móvil, debajo de la conversación. Sin avatar sigue sin personaje. WebGL ausente, error de carga/contexto, legado sin revisar o modelo privado sin acceso muestran aviso textual sin miniatura ni personaje sustituto. El cambio de modelo restablece el visor tras un fallo. El visor técnico de órbita conserva inspección estática. Profesor Base mantiene cuatro clips originales de reposo y cuatro de habla.

Las pruebas de presentación cubren activación automática, fichas antiguas estáticas, preferencias antiguas, pantallas pequeñas, audio, fallos WebGL y permisos. Se conservan las pruebas de clips y gestos, voz y selección de modelos.
