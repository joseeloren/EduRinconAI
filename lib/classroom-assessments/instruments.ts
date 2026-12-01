export type Phase = 'pre' | 'post';
export type Participant = 'STUDENT' | 'TEACHER';
type Question = readonly [string, string, string, string, number];

// Las claves quedan en el servidor. Si cambia un instrumento, conserva esta revisión.
export const bankV1: Record<string, readonly [string, readonly Question[], readonly Question[]]> = {
  "middleware": [
    "DSW 1 · Orden de middleware",
    [
      [
        "Con application/json, ¿qué ocurre si falta la llave de cierre?",
        "El parser puede rechazarlo antes del controlador",
        "El servicio decide si la sintaxis es válida",
        "Siempre entra en el controlador",
        0
      ],
      [
        "Dos peticiones devuelven 400. ¿Qué evidencia separa parseo y validación?",
        "Que el código de estado coincida",
        "El marcador de entrada al controlador en cada caso",
        "El orden de las peticiones en Bruno",
        1
      ],
      [
        "El cuerpo {} llega al controlador y falta title. ¿Qué ha ocurrido?",
        "La ruta no existe",
        "El parser rechazó el cuerpo",
        "El JSON se parseó y faltó un dato obligatorio",
        2
      ]
    ],
    [
      [
        "Un POST con JSON roto nunca registra el marcador del controlador. ¿Qué revisarías primero?",
        "El servicio de persistencia",
        "El parser JSON antes de los routers",
        "El registro finish",
        1
      ],
      [
        "¿Qué cuerpo usarías como control positivo si title es obligatorio?",
        "{malo",
        "{}",
        "{\"title\":\"Prueba\"}",
        2
      ],
      [
        "¿Qué prueba muestra que una validación de campos ocurre después del parseo?",
        "Enviar JSON válido incompleto y observar el marcador del controlador",
        "Comparar solo el número 400",
        "Cambiar de ruta y de método a la vez",
        0
      ]
    ]
  ],
  "layers": [
    "DSW 2 · Rutas, controladores y servicios",
    [
      [
        "¿Dónde se lee req.params.id antes de llamar al servicio?",
        "En la base de datos",
        "En el controlador",
        "En el servicio de dominio",
        1
      ],
      [
        "¿Cómo pruebas si existe un documento sin levantar Express?",
        "Simulando una respuesta HTTP en el servicio",
        "Haciendo una petición al endpoint",
        "Llamando al servicio con un ID y un repositorio de prueba",
        2
      ],
      [
        "¿Quién traduce un resultado de recurso ausente a HTTP 404?",
        "La capa HTTP",
        "El repositorio",
        "El tipo del ID",
        0
      ]
    ],
    [
      [
        "El servicio consulta un repositorio. ¿Puede probarse sin Express?",
        "Sí, pasando datos de dominio y un repositorio de prueba",
        "Solo si recibe req y res",
        "Solo si se ejecuta el servidor real",
        0
      ],
      [
        "El contrato del servicio devuelve undefined para un ID ausente. ¿Qué debe verificar su prueba?",
        "Una respuesta HTTP 500",
        "Que siempre lance Error",
        "Que el ID ausente devuelve undefined",
        2
      ],
      [
        "Tras separar las capas, ¿cómo compruebas que el cliente sigue recibiendo el mismo contrato?",
        "Leyendo solo los tipos del servicio",
        "Repitiendo la petición y comparando estado y cuerpo",
        "Comparando el nombre de los archivos",
        1
      ]
    ]
  ],
  "errors": [
    "DSW 3 · Manejo de errores",
    [
      [
        "curl -i muestra HTTP 500 y un JSON sin statusCode. ¿Qué estado recibe el cliente?",
        "200",
        "500",
        "El que deduzca del mensaje",
        1
      ],
      [
        "¿Qué suele atender una URL que ningún router reconoce?",
        "El servicio de documentos",
        "El parser JSON",
        "El middleware notFound situado tras los routers",
        2
      ],
      [
        "¿Qué debe recibir el cliente ante un fallo interno inesperado?",
        "Un 500 con mensaje público genérico",
        "El stack completo",
        "Un 404 para cualquier fallo",
        0
      ]
    ],
    [
      [
        "Una respuesta dice HTTP 200 y el JSON contiene statusCode: 404. ¿Qué lee response.status?",
        "404",
        "Depende del mensaje",
        "200",
        2
      ],
      [
        "¿Cómo se cambia el estado HTTP real en un controlador Express?",
        "Fijando res.status(...) antes de enviar el cuerpo",
        "Añadiendo statusCode al JSON únicamente",
        "Cambiando el texto del mensaje",
        0
      ],
      [
        "Una ruta existe pero el recurso no. ¿Qué comparas frente a una URL inexistente?",
        "Solo el número 404",
        "El código o mensaje del cuerpo y el punto del flujo que respondió",
        "Solo el método HTTP",
        1
      ]
    ]
  ],
  "logs": [
    "DSW 4 · Identificador de petición y logs",
    [
      [
        "¿Cuándo conviene leer res.statusCode para el log de acceso?",
        "Al iniciar el middleware",
        "Antes de leer el body",
        "En finish, cuando el estado ya es definitivo",
        2
      ],
      [
        "Dos peticiones usan el mismo método y ruta. ¿Qué permite correlacionar sus registros?",
        "Un requestId distinto por petición y común a sus registros",
        "El nombre de la ruta",
        "El orden en la consola",
        0
      ],
      [
        "¿Puede el cliente leer siempre el requestId interno?",
        "Sí, Express lo expone por defecto",
        "Solo si la aplicación lo expone",
        "Sí, si la petición es GET",
        1
      ]
    ],
    [
      [
        "El acceso registra 200 al entrar pero el cliente recibe 404. ¿Qué cambiarías?",
        "Registrar res.statusCode dentro de finish",
        "Reemplazar el ID por la URL",
        "Cambiar los errores a 200",
        0
      ],
      [
        "¿Cómo encuentras el registro de error de uno de dos GET simultáneos a la misma URL?",
        "Por la primera línea que aparezca",
        "Por el método GET",
        "Cruzando ambos registros por el mismo requestId",
        2
      ],
      [
        "Una ruta devuelve 404 directamente y no invoca errorHandler. ¿Qué esperarías?",
        "Siempre habrá dos registros idénticos",
        "Puede existir log de acceso sin registro en errorHandler",
        "El estado siempre será 200",
        1
      ]
    ]
  ]
};

bankV1['git-github'] = ['LND · Creación y sincronización de un repositorio en GitHub', [
    ['¿Qué diferencia hay entre un commit y un push?', 'El commit registra cambios en local y el push los envía al repositorio remoto', 'El push registra cambios solo en local', 'Ambos son lo mismo', 0],
    ['¿Qué necesitas para vincular tu carpeta de VS Code con el repositorio de GitHub?', 'Solo el nombre del archivo que vas a subir', 'La dirección del repositorio remoto correcto', 'Una captura del editor', 1],
    ['¿Qué comprobarías para saber si la carpeta llegó al repositorio remoto?', 'Que VS Code siga abierto', 'Que la carpeta exista en Isard', 'Que GitHub muestre los archivos esperados en la rama correcta', 2],
], [
    ['Hiciste un commit y GitHub sigue mostrando la versión anterior. ¿Qué revisarías primero?', 'El nombre del PDF', 'Si falta hacer push a la rama remota correcta', 'Si la carpeta está abierta en el explorador de Windows', 1],
    ['Al revisar el remoto ves la dirección de otro repositorio. ¿Qué harías antes de subir cambios?', 'Crear otro commit sin revisar el remoto', 'Cambiar el nombre de la carpeta', 'Comprobar la dirección de tu repositorio y corregir el remoto', 2],
    ['¿Qué evidencias permiten comprobar la sincronización en el PDF de la actividad?', 'El enlace solicitado y dos capturas que muestran la carpeta local y la correspondiente en GitHub', 'Solo una captura del escritorio de Isard', 'Solo un listado de los comandos escritos', 0],
]];

bankV1.cron = ['UT3 · CRON · Informe automático en Ubuntu', [
    ['¿Qué diferencia hay entre > y >> al escribir en un informe? / How do > and >> differ when writing to a report?',
        '> sobrescribe y >> añade al final / > overwrites and >> appends',
        '> añade al final y >> sobrescribe / > appends and >> overwrites',
        'Ambos añaden al final / Both append', 0],
    ['¿Dónde debe un usuario programar su propia tarea de cron? / Where should a user schedule their own cron job?',
        'En el crontab de root / In root’s crontab',
        'En su crontab personal / In their own crontab',
        'En el archivo de informe / In the report file', 1],
    ['Un informe aparece tras ejecutar el script a mano. ¿Qué falta comprobar? / A report appears after a manual run. What still needs checking?',
        'Que el informe sea un PDF / That the report is a PDF',
        'Que el nombre del archivo incluya cron / That the filename contains cron',
        'Que aparezcan nuevas entradas en los momentos programados sin ejecución manual / That new entries appear at the scheduled times without manual runs', 2],
], [
    ['Cada comprobación borra la entrada anterior. ¿Qué probarías para conservar el historial? / Each check erases the previous entry. What would you test to keep the history?',
        'Renombrar el script antes de cada ejecución / Rename the script before each run',
        'Cambiar a redirección que añade al final y comprobar que quedan dos entradas / Switch to append redirection and check that both entries remain',
        'Dar permisos de administrador al informe / Give the report administrator permissions', 1],
    ['La prueba de un minuto ya terminó. ¿Cómo evitas que siga ejecutándose? / The one-minute test is over. How do you stop it from running again?',
        'Cerrar el terminal donde editaste el script / Close the terminal where you edited the script',
        'Borrar el informe y dejar la entrada de cron / Delete the report and leave the cron entry',
        'Retirar la entrada de prueba del crontab personal y comprobarlo con crontab -l / Remove the test entry from your crontab and check with crontab -l', 2],
    ['Programaste una comprobación cada cinco minutos. ¿Qué evidencia demuestra que se automatizó? / You scheduled a check every five minutes. What shows it was automated?',
        'Dos entradas nuevas separadas por cinco minutos, sin lanzar el script a mano / Two new entries five minutes apart, without running the script manually',
        'Dos entradas creadas a mano con cinco minutos de diferencia / Two entries created manually five minutes apart',
        'Una captura del archivo del script / A screenshot of the script file', 0],
]];

bankV1['relational-diagram'] = ['GTB · AA2.8 · Diagrama relacional de una editorial', [
    ['Una biblioteca tiene varios ejemplares. Cada ejemplar pertenece a una sola biblioteca. ¿Dónde suele ir la clave foránea?',
        'En Biblioteca, con un solo código de ejemplar',
        'En Ejemplar, con el código de su biblioteca',
        'En las dos tablas, con el mismo valor para todos', 1],
    ['Un socio puede apuntarse a varios talleres y un taller admite varios socios. ¿Cómo representas las inscripciones?',
        'Con una sola clave de taller en Socio',
        'Con un único socio en cada fila de Taller',
        'Con una tabla de inscripciones que referencia a Socio y Taller', 2],
    ['¿Qué debe cumplir una clave primaria, sea simple o compuesta?',
        'Identificar de forma única cada fila sin valores nulos en sus columnas',
        'Incluir todos los atributos que describen la fila',
        'Poder repetirse si las otras columnas son distintas', 0],
], [
    ['Una clínica tiene varias consultas y cada consulta pertenece a una clínica. ¿Qué restricción comprueba esa regla?',
        'Consulta guarda una clave foránea obligatoria que referencia a Clínica',
        'Clínica guarda el código de una sola de sus consultas',
        'Consulta y Clínica comparten el nombre como identificador, aunque se repita', 0],
    ['Un autor puede firmar varios libros y cada libro puede tener varios autores. ¿Qué diseño registra dos firmas distintas del mismo libro?',
        'Un campo de autor único en cada libro',
        'Un campo con los nombres de los autores separados por comas',
        'Dos filas en una tabla de autorías, con el mismo libro y autores distintos', 2],
    ['Cada revista numera sus entregas desde 1 y no repite un número dentro de la misma revista. ¿Qué identifica una entrega si distintas revistas pueden usar el mismo número?',
        'Solo el número de la entrega',
        'La combinación del identificador de revista y el número de la entrega',
        'Solo el identificador de la revista', 1],
]];

bankV1['ceiabd-hardware'] = ['CEIABD · Hardware · Compatibilidad y diagnóstico', [
    ['Un programa agota la memoria al abrir varios ficheros. ¿Qué componente aporta espacio de trabajo temporal?',
        'El SSD que guarda los ficheros', 'La RAM que usa el programa al ejecutarse', 'La fuente de alimentación', 1],
    ['Dos módulos de memoria tienen un tamaño físico parecido. ¿Cómo compruebas si puedes instalar uno?',
        'Compruebo la generación y las especificaciones admitidas por la placa', 'Me basta con que tengan la misma capacidad', 'Lo pruebo si coincide la marca', 0],
    ['Después de montar un equipo, este arranca pero el monitor indica «sin señal». ¿Qué comprobación inicial aporta información con poco riesgo?',
        'Cambiar la placa base', 'Actualizar el sistema operativo', 'Revisar la entrada del monitor y probar un cable de vídeo conocido', 2],
], [
    ['Un equipo conserva todos los archivos, pero va lento al alternar entre aplicaciones y el sistema empieza a usar disco como memoria. ¿Qué hipótesis explica ambas observaciones?',
        'La unidad perdió archivos', 'La salida de vídeo es incompatible', 'La RAM disponible se agotó y el sistema pagina al almacenamiento', 2],
    ['Una placa admite DDR4. Quieres reutilizar un módulo DDR5 con la misma capacidad. ¿Qué decisión está justificada?',
        'Buscar un módulo DDR4 admitido por la placa', 'Usar DDR5 si el procesador tiene suficientes núcleos', 'Usar DDR5 si la capacidad coincide', 0],
    ['Tras conectar un monitor nuevo, el anterior sigue mostrando imagen con el cable original. ¿Qué prueba aislaría mejor la entrada del monitor nuevo?',
        'Cambiar a la vez el cable, el monitor y la salida del equipo', 'Conservar la salida y el cable que funcionan y seleccionar la entrada correcta en el monitor nuevo', 'Reinstalar el sistema y repetir la prueba', 1],
]];

bankV1['ceiabd-colab'] = ['CEIABD · Colab · Carga y recuperación tabular', [
    ['Una columna contiene códigos como 0012 y 0034. ¿Cómo la tiparías al leer el fichero?',
        'Como texto, para conservar los ceros iniciales', 'Como entero, porque todos los caracteres son dígitos', 'Como fecha, porque tiene cuatro posiciones', 0],
    ['¿Qué resultado esperas al repetir una carga idempotente con el mismo fichero?',
        'Que se creen copias en cada ejecución', 'Que el destino conserve el mismo estado lógico', 'Que el origen se modifique para indicar que ya se leyó', 1],
    ['El proceso informa de una escritura correcta. ¿Qué comprobarías para saber si los datos se pueden recuperar?',
        'Que la celda haya terminado de ejecutar', 'Que el fichero original siga disponible', 'Que puedas consultar el destino y contrastar filas y campos con el origen', 2],
], [
    ['Una columna tiene cantidades y algunas celdas vacías. ¿Qué decisión conserva la diferencia entre «sin dato» y cero?',
        'Convertir toda celda vacía en cero', 'Usar un tipo numérico que admita nulos y comprobar los valores faltantes', 'Descartar toda fila incompleta sin registrarla', 1],
    ['Tras ejecutar el notebook dos veces, un destino devuelve dos filas por identificador. ¿Qué cambio permite repetir la carga sin duplicarlas?',
        'Ordenar las filas antes de escribir', 'Cambiar los nombres de las columnas antes de cada carga', 'Usar una clave estable y una estrategia de inserción o actualización que la respete', 2],
    ['Dos destinos recuperan el recuento esperado y el tercero devuelve menos filas. ¿Cómo acotas el fallo?',
        'Comparo los recuentos de lectura, transformación, escritura y consulta del tercer destino para localizar la primera diferencia', 'Vuelvo a cargar los tres destinos con otro fichero', 'Doy la carga por correcta porque dos destinos coinciden', 0],
]];

export const assessmentSets = {
    express: { label: 'Express · cuatro actividades DSW', topics: ['middleware', 'layers', 'errors', 'logs'] },
    git: { label: 'Git y GitHub · actividad LND', topics: ['git-github'] },
    cron: { label: 'CRON · informe automático en Ubuntu', topics: ['cron'] },
    relational: { label: 'GTB · AA2.8 · Diagrama relacional', topics: ['relational-diagram'] },
    ceiabd: { label: 'CEIABD · Hardware y carga tabular en Colab', topics: ['ceiabd-hardware', 'ceiabd-colab'] },
} as const;

export function isAssessmentSet(value: unknown): value is keyof typeof assessmentSets {
    return typeof value === 'string' && Object.hasOwn(assessmentSets, value);
}

export const topics = Object.entries(bankV1).map(([id, [title]]) => ({id, title}));
export const comparison = [
    ['better','MentorIA-FP me ayudó más'],
    ['same','Me ayudaron por igual'],
    ['worse','La IA convencional me ayudó más'],
    ['not_compared','No pude compararlas'],
] as const;

export function instrument(topic: string, revision: number, phase: Phase, role: Participant) {
    const entry = revision === 1 && Object.hasOwn(bankV1, topic) ? bankV1[topic] : undefined;
    if (!entry) throw new Error('Instrumento no disponible.');
    if (role === 'STUDENT') {
        return entry[phase === 'pre' ? 1 : 2].map(([prompt, ...rest]) => ({
            prompt, options: rest.slice(0, 3) as string[], correct: Number(rest[3]),
        }));
    }
    const prompt = phase === 'pre'
        ? 'Antes de empezar, ¿cuánto dominio esperas que el grupo muestre en esta actividad?'
        : 'Al terminar, ¿cuánto dominio observaste en la actividad sin ayuda?';
    return [{prompt, options:['Bajo','Intermedio','Alto','Sin observación suficiente'], correct:null}];
}

export function scoreAnswers(topic: string, revision: number, phase: Phase, role: Participant, values: unknown[]) {
    const questions = instrument(topic, revision, phase, role);
    if (values.length !== questions.length || values.some((value, i) =>
        typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= questions[i].options.length)) {
        throw new Error('Contesta todas las preguntas con una opción válida.');
    }
    return role === 'STUDENT' ? questions.filter((question, i) => question.correct === values[i]).length : null;
}

