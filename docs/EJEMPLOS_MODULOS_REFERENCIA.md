# Ejemplos por módulos y componentes formativos de referencia

Catálogo revisado el 16/10/2026 en TodoFP. Se entregan 170 fichas sintéticas de 11 ciclos, adicionales a las 69 de los centros colaboradores. Una ficha es un caso breve con actividad, solución y comprobación, no una programación didáctica completa. Las reglas del caso son ficticias, no consejos profesionales.

Los nuevos cursos y asistentes se crean solo en «Laboratorio local MentorIA-FP · datos sintéticos», bajo Jose, privados, DRAFT y sin publicación. No se inventa la oferta de ningún centro ni la distribución en primero/segundo. Los módulos del listado nacional pueden diferir de concreciones autonómicas: optativas, idiomas y otras incorporaciones deben revisarse con el centro. Ámbitos y Tutoría son componentes formativos diferenciados, aunque el catálogo de la aplicación utilice la misma tabla de módulos para organizarlos.

TodoFP conserva una referencia a FCT en Servicios Administrativos además de la fase de formación integrada. Se ofrece un caso informativo de reflexión, marcado expresamente sin acreditar prácticas, vigencia o equivalencia curricular. En Asistencia a la Dirección enumera Inglés e Inglés Profesional por separado; se conservan ambas referencias sin afirmar que se cursen como dos módulos distintos en un centro concreto. En Gestión Administrativa, proyecto y optativo se contrastan también con [BOC 2024/226/3747](https://www.gobiernodecanarias.org/boc/2024/226/3747.html) y el catálogo docente ya conservado. La fase integrada de formación en empresa no se cuenta como módulo independiente ni como un curso adicional. No se ofrecen equivalencias legales de títulos.

## Resumen

| Ciclo | Ejemplos |
|---|---:|
| CFGM Sistemas Microinformáticos y Redes | 15 |
| CFGS Administración de Sistemas Informáticos en Red | 17 |
| CFGS Desarrollo de Aplicaciones Multiplataforma | 17 |
| CFGS Desarrollo de Aplicaciones Web | 16 |
| CFGS Dirección de Cocina | 16 |
| CFGM Cocina y Gastronomía | 14 |
| CFGM Gestión Administrativa | 16 |
| CFGS Administración y Finanzas | 17 |
| CFGS Asistencia a la Dirección | 17 |
| CFGB Servicios Administrativos | 14 |
| CFGB Informática de Oficina | 11 |

## Operación

- references:generate regenera TXT y manifiesto con SHA-256.
- references:seed muestra vista previa; --apply --backup=... crea únicamente los cursos PRUEBA del laboratorio y sus asistentes. No admite bajas. Verifica administrador aprobado, modelo permitido y copia privada antes de escribir. La provisión de cursos y la siembra son transacciones separadas y reanudables.
- references:load muestra vista previa; --apply --backup=... sube por la API protegida, espera fuentes Listas y guarda una nueva versión con RAG obligatorio. La carga es secuencial, reanudable e idempotente, no una transacción global.
- references:check valida los 170 corpus propios, los originales procesados, la privacidad y la conservación de v1; consulta un ejemplo de cada ciclo con el modelo real, abre las citas y prueba una consulta fuera de corpus. Elimina solo las conversaciones técnicas del ensayo.
- Las herramientas materials:* originales siguen referidas a los 69 asistentes previos. Sus datos y originales no se sustituyen. No se cambian migraciones aplicadas ni se requiere esquema nuevo.

## Índice de módulos y casos

### CFGM Sistemas Microinformáticos y Redes

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/informatica-comunicaciones/sistemas-microniformaticos-redes.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Montaje y mantenimiento de equipo | ¿Cuánta memoria tendrá el equipo ficticio tras la ampliación? | [REF-SMR-01](../data/rag-reference-materials/ref-smr-01.txt) |
| Sistemas operativos monopuesto | ¿Qué comprobación falta en la instalación ficticia? | [REF-SMR-02](../data/rag-reference-materials/ref-smr-02.txt) |
| Aplicaciones ofimáticas | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-SMR-03](../data/rag-reference-materials/ref-smr-03.txt) |
| Sistemas operativos en red | ¿Puede modificar archivos la cuenta aula en esta simulación? | [REF-SMR-04](../data/rag-reference-materials/ref-smr-04.txt) |
| Redes locales | ¿Cuántos puertos se necesitan en el esquema ficticio? | [REF-SMR-05](../data/rag-reference-materials/ref-smr-05.txt) |
| Seguridad informática | ¿Basta con tener el archivo de copia para superar la práctica? | [REF-SMR-06](../data/rag-reference-materials/ref-smr-06.txt) |
| Servicios en red | ¿Qué parte falla en el registro ficticio: resolución o servicio HTTP? | [REF-SMR-07](../data/rag-reference-materials/ref-smr-07.txt) |
| Aplicaciones web | ¿Debe publicarse borrador.txt en esta simulación? | [REF-SMR-08](../data/rag-reference-materials/ref-smr-08.txt) |
| Inglés Profesional (Grado Medio) | How many folders are there in the fictional message? | [REF-SMR-09](../data/rag-reference-materials/ref-smr-09.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-SMR-10](../data/rag-reference-materials/ref-smr-10.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-SMR-11](../data/rag-reference-materials/ref-smr-11.txt) |
| Digitalización aplicada a los sectores productivos (Grado Medio) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-SMR-12](../data/rag-reference-materials/ref-smr-12.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-SMR-13](../data/rag-reference-materials/ref-smr-13.txt) |
| Proyecto intermodular | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-SMR-14](../data/rag-reference-materials/ref-smr-14.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-SMR-15](../data/rag-reference-materials/ref-smr-15.txt) |

### CFGS Administración de Sistemas Informáticos en Red

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/informatica-comunicaciones/admin-sist-informaticos-red.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Implantación de sistemas operativos | ¿Qué comprobación falta en la instalación ficticia? | [REF-ASIR-01](../data/rag-reference-materials/ref-asir-01.txt) |
| Planificación y administración de redes | ¿Cuántos puertos se necesitan en el esquema ficticio? | [REF-ASIR-02](../data/rag-reference-materials/ref-asir-02.txt) |
| Fundamentos de hardware | ¿Cuánta memoria tendrá el equipo ficticio tras la ampliación? | [REF-ASIR-03](../data/rag-reference-materials/ref-asir-03.txt) |
| Gestión de bases de datos | ¿Qué devuelve SELECT SUM(unidades) FROM Productos en el ejemplo? | [REF-ASIR-04](../data/rag-reference-materials/ref-asir-04.txt) |
| Lenguajes de marcas y sistemas de gestión de información | ¿Qué valor contiene el elemento unidades del XML de práctica? | [REF-ASIR-05](../data/rag-reference-materials/ref-asir-05.txt) |
| Administración de sistemas operativos | ¿Puede modificar archivos la cuenta aula en esta simulación? | [REF-ASIR-06](../data/rag-reference-materials/ref-asir-06.txt) |
| Servicios de red e Internet | ¿Qué parte falla en el registro ficticio: resolución o servicio HTTP? | [REF-ASIR-07](../data/rag-reference-materials/ref-asir-07.txt) |
| Implantación de aplicaciones web | ¿Debe publicarse borrador.txt en esta simulación? | [REF-ASIR-08](../data/rag-reference-materials/ref-asir-08.txt) |
| Administración de sistemas gestores de bases de datos | ¿Puede darse por correcta la restauración ficticia de la base? | [REF-ASIR-09](../data/rag-reference-materials/ref-asir-09.txt) |
| Seguridad y alta disponibilidad | ¿Basta con tener el archivo de copia para superar la práctica? | [REF-ASIR-10](../data/rag-reference-materials/ref-asir-10.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-ASIR-11](../data/rag-reference-materials/ref-asir-11.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-ASIR-12](../data/rag-reference-materials/ref-asir-12.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-ASIR-13](../data/rag-reference-materials/ref-asir-13.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-ASIR-14](../data/rag-reference-materials/ref-asir-14.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-ASIR-15](../data/rag-reference-materials/ref-asir-15.txt) |
| Proyecto intermodular de administración de sistemas informáticos en red | ¿Cuál es la suma de las tres cantidades de la tabla ficticia? | [REF-ASIR-16](../data/rag-reference-materials/ref-asir-16.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-ASIR-17](../data/rag-reference-materials/ref-asir-17.txt) |

### CFGS Desarrollo de Aplicaciones Multiplataforma

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/informatica-comunicaciones/des-aplicaciones-multiplataforma.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Sistemas informáticos | ¿Cuántos servicios caben en el presupuesto de memoria ficticio? | [REF-DAM-01](../data/rag-reference-materials/ref-dam-01.txt) |
| Bases de datos | ¿Qué devuelve SELECT SUM(unidades) FROM Productos en el ejemplo? | [REF-DAM-02](../data/rag-reference-materials/ref-dam-02.txt) |
| Programación | ¿Cuál es el valor final de total en el pseudocódigo? | [REF-DAM-03](../data/rag-reference-materials/ref-dam-03.txt) |
| Lenguajes de marcas y sistemas de gestión de información | ¿Qué valor contiene el elemento unidades del XML de práctica? | [REF-DAM-04](../data/rag-reference-materials/ref-dam-04.txt) |
| Entornos de desarrollo | ¿Se cumple la regla de entrega del ejercicio? | [REF-DAM-05](../data/rag-reference-materials/ref-dam-05.txt) |
| Acceso a datos | ¿Qué debe ocurrir con la primera operación del ejemplo? | [REF-DAM-06](../data/rag-reference-materials/ref-dam-06.txt) |
| Desarrollo de interfaces | ¿Qué cambio requiere el campo del formulario ficticio? | [REF-DAM-07](../data/rag-reference-materials/ref-dam-07.txt) |
| Programación multimedia y dispositivos móviles | ¿Cuánto dura la reproducción del clip de práctica? | [REF-DAM-08](../data/rag-reference-materials/ref-dam-08.txt) |
| Programación de servicios y procesos | ¿Qué valor final puede quedar en este caso de actualización perdida? | [REF-DAM-09](../data/rag-reference-materials/ref-dam-09.txt) |
| Sistemas de gestión empresarial | ¿Cuántas unidades disponibles muestra el ERP ficticio? | [REF-DAM-10](../data/rag-reference-materials/ref-dam-10.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-DAM-11](../data/rag-reference-materials/ref-dam-11.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DAM-12](../data/rag-reference-materials/ref-dam-12.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DAM-13](../data/rag-reference-materials/ref-dam-13.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-DAM-14](../data/rag-reference-materials/ref-dam-14.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-DAM-15](../data/rag-reference-materials/ref-dam-15.txt) |
| Proyecto intermodular de desarrollo de aplicaciones multiplataforma | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DAM-16](../data/rag-reference-materials/ref-dam-16.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DAM-17](../data/rag-reference-materials/ref-dam-17.txt) |

### CFGS Desarrollo de Aplicaciones Web

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/informatica-comunicaciones/des-aplicaciones-web.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Sistemas informáticos | ¿Cuántos servicios caben en el presupuesto de memoria ficticio? | [REF-DAW-01](../data/rag-reference-materials/ref-daw-01.txt) |
| Bases de datos | ¿Qué devuelve SELECT SUM(unidades) FROM Productos en el ejemplo? | [REF-DAW-02](../data/rag-reference-materials/ref-daw-02.txt) |
| Programación | ¿Cuál es el valor final de total en el pseudocódigo? | [REF-DAW-03](../data/rag-reference-materials/ref-daw-03.txt) |
| Lenguajes de marcas y sistemas de gestión de información | ¿Qué valor contiene el elemento unidades del XML de práctica? | [REF-DAW-04](../data/rag-reference-materials/ref-daw-04.txt) |
| Entornos de desarrollo | ¿Se cumple la regla de entrega del ejercicio? | [REF-DAW-05](../data/rag-reference-materials/ref-daw-05.txt) |
| Desarrollo web en entorno cliente | ¿Qué valor muestra el contador tras tres clics en la práctica? | [REF-DAW-06](../data/rag-reference-materials/ref-daw-06.txt) |
| Desarrollo web en entorno servidor | ¿Debe el servidor devolver el registro privado de B al usuario A? | [REF-DAW-07](../data/rag-reference-materials/ref-daw-07.txt) |
| Despliegue de aplicaciones web | ¿Puede marcarse la migración como aplicada en producción? | [REF-DAW-08](../data/rag-reference-materials/ref-daw-08.txt) |
| Diseño de interfaces WEB | ¿Qué cambio requiere el campo del formulario ficticio? | [REF-DAW-09](../data/rag-reference-materials/ref-daw-09.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-DAW-10](../data/rag-reference-materials/ref-daw-10.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DAW-11](../data/rag-reference-materials/ref-daw-11.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DAW-12](../data/rag-reference-materials/ref-daw-12.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-DAW-13](../data/rag-reference-materials/ref-daw-13.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-DAW-14](../data/rag-reference-materials/ref-daw-14.txt) |
| Proyecto intermodular de desarrollo de aplicaciones web | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DAW-15](../data/rag-reference-materials/ref-daw-15.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DAW-16](../data/rag-reference-materials/ref-daw-16.txt) |

### CFGS Dirección de Cocina

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/hosteleria-turismo/direccion-cocina.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Control del aprovisionamiento de materias primas | ¿Cuántas unidades debe pedir la cocina ficticia? | [REF-DC-01](../data/rag-reference-materials/ref-dc-01.txt) |
| Procesos de preelaboración y conservación en cocina | ¿Cuál es el rendimiento de la preparación ficticia? | [REF-DC-02](../data/rag-reference-materials/ref-dc-02.txt) |
| Elaboraciones de pastelería y repostería en cocina | ¿Cuánta harina requiere la receta ficticia para ocho porciones? | [REF-DC-03](../data/rag-reference-materials/ref-dc-03.txt) |
| Procesos de elaboración culinaria | ¿Qué fase viene después del pesado en el diagrama ficticio? | [REF-DC-04](../data/rag-reference-materials/ref-dc-04.txt) |
| Gestión de la producción en cocina | ¿Cuántas raciones faltan para el objetivo ficticio? | [REF-DC-05](../data/rag-reference-materials/ref-dc-05.txt) |
| Gestión de la calidad y de la seguridad e higiene alimentarias | ¿Puede cerrarse la lista ficticia con la casilla registro pendiente? | [REF-DC-06](../data/rag-reference-materials/ref-dc-06.txt) |
| Gastronomía y nutrición | ¿Qué porcentaje de raciones corresponde a la opción A ficticia? | [REF-DC-07](../data/rag-reference-materials/ref-dc-07.txt) |
| Gestión administrativa y comercial en restauración | ¿Cuál es el ingreso de la oferta gastronómica ficticia? | [REF-DC-08](../data/rag-reference-materials/ref-dc-08.txt) |
| Recursos humanos y dirección de equipos en restauración | ¿Qué puesto queda sin cubrir en la organización ficticia? | [REF-DC-09](../data/rag-reference-materials/ref-dc-09.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-DC-10](../data/rag-reference-materials/ref-dc-10.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DC-11](../data/rag-reference-materials/ref-dc-11.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-DC-12](../data/rag-reference-materials/ref-dc-12.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-DC-13](../data/rag-reference-materials/ref-dc-13.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-DC-14](../data/rag-reference-materials/ref-dc-14.txt) |
| Proyecto intermodular de dirección de cocina | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DC-15](../data/rag-reference-materials/ref-dc-15.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-DC-16](../data/rag-reference-materials/ref-dc-16.txt) |

### CFGM Cocina y Gastronomía

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/hosteleria-turismo/cocina-gastronomia.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Ofertas gastronómicas | ¿Cuál es el ingreso de la oferta gastronómica ficticia? | [REF-CG-01](../data/rag-reference-materials/ref-cg-01.txt) |
| Preelaboración y conservación de alimentos | ¿Cuál es el rendimiento de la preparación ficticia? | [REF-CG-02](../data/rag-reference-materials/ref-cg-02.txt) |
| Técnicas culinarias | ¿Qué fase viene después del pesado en el diagrama ficticio? | [REF-CG-03](../data/rag-reference-materials/ref-cg-03.txt) |
| Procesos básicos de pastelería y repostería | ¿Cuánta harina requiere la receta ficticia para ocho porciones? | [REF-CG-04](../data/rag-reference-materials/ref-cg-04.txt) |
| Productos culinarios | ¿Cuántos productos del catálogo ficticio pertenecen a B? | [REF-CG-05](../data/rag-reference-materials/ref-cg-05.txt) |
| Postres en restauración | ¿Cuántas porciones se reservan en la actividad de postres? | [REF-CG-06](../data/rag-reference-materials/ref-cg-06.txt) |
| Seguridad e higiene en la manipulación de alimentos | ¿Puede cerrarse la lista ficticia con la casilla registro pendiente? | [REF-CG-07](../data/rag-reference-materials/ref-cg-07.txt) |
| Inglés Profesional (Grado Medio) | How many folders are there in the fictional message? | [REF-CG-08](../data/rag-reference-materials/ref-cg-08.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-CG-09](../data/rag-reference-materials/ref-cg-09.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-CG-10](../data/rag-reference-materials/ref-cg-10.txt) |
| Digitalización aplicada a los sectores productivos (Grado Medio) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-CG-11](../data/rag-reference-materials/ref-cg-11.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-CG-12](../data/rag-reference-materials/ref-cg-12.txt) |
| Proyecto intermodular | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-CG-13](../data/rag-reference-materials/ref-cg-13.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-CG-14](../data/rag-reference-materials/ref-cg-14.txt) |

### CFGM Gestión Administrativa

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/administracion-gestion/gestion-administrativa.html). Los casos y soluciones son de elaboración sintética propia.

Proyecto y optativo contrastados además con BOC 2024/226/3747 y relación docente ya conservada; no se fija optativa autonómica concreta.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Comunicación empresarial y atención al cliente | ¿Qué dato debe solicitarse primero en la atención ficticia? | [REF-GA-01](../data/rag-reference-materials/ref-ga-01.txt) |
| Empresa en el aula | ¿Qué fase falta en el proceso de la empresa simulada? | [REF-GA-02](../data/rag-reference-materials/ref-ga-02.txt) |
| Empresa y Administración | ¿Qué paso falta para cerrar el expediente ficticio? | [REF-GA-03](../data/rag-reference-materials/ref-ga-03.txt) |
| Operaciones administrativas de compra-venta | ¿Cuál es el importe del pedido de compraventa ficticio? | [REF-GA-04](../data/rag-reference-materials/ref-ga-04.txt) |
| Operaciones administrativas de recursos humanos | ¿Cuántas inscripciones siguen sin confirmación en el plan ficticio? | [REF-GA-05](../data/rag-reference-materials/ref-ga-05.txt) |
| Operaciones auxiliares de gestión de tesorería | ¿Cuál es la disponibilidad prevista en la tesorería ficticia? | [REF-GA-06](../data/rag-reference-materials/ref-ga-06.txt) |
| Técnica contable | ¿Cuál es el saldo conciliado del ejercicio ficticio? | [REF-GA-07](../data/rag-reference-materials/ref-ga-07.txt) |
| Tratamiento de la documentación contable | ¿Cuál es el saldo conciliado del ejercicio ficticio? | [REF-GA-08](../data/rag-reference-materials/ref-ga-08.txt) |
| Tratamiento informático de la información | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-GA-09](../data/rag-reference-materials/ref-ga-09.txt) |
| Inglés Profesional (Grado Medio) | How many folders are there in the fictional message? | [REF-GA-10](../data/rag-reference-materials/ref-ga-10.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-GA-11](../data/rag-reference-materials/ref-ga-11.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-GA-12](../data/rag-reference-materials/ref-ga-12.txt) |
| Digitalización aplicada a los sectores productivos (Grado Medio) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-GA-13](../data/rag-reference-materials/ref-ga-13.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-GA-14](../data/rag-reference-materials/ref-ga-14.txt) |
| Proyecto intermodular | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-GA-15](../data/rag-reference-materials/ref-ga-15.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-GA-16](../data/rag-reference-materials/ref-ga-16.txt) |

### CFGS Administración y Finanzas

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/administracion-gestion/administracion-finanzas.html). Los casos y soluciones son de elaboración sintética propia.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Comunicación y atención al cliente | ¿Qué dato debe solicitarse primero en la atención ficticia? | [REF-AF-01](../data/rag-reference-materials/ref-af-01.txt) |
| Contabilidad y fiscalidad | ¿Cuál es el saldo conciliado del ejercicio ficticio? | [REF-AF-02](../data/rag-reference-materials/ref-af-02.txt) |
| Gestión de la documentación jurídica y empresarial | ¿Qué campo falta en la ficha documental ficticia D-4? | [REF-AF-03](../data/rag-reference-materials/ref-af-03.txt) |
| Gestión de recursos humanos | ¿Cuántas inscripciones siguen sin confirmación en el plan ficticio? | [REF-AF-04](../data/rag-reference-materials/ref-af-04.txt) |
| Gestión financiera | ¿Cuál es la disponibilidad prevista en la tesorería ficticia? | [REF-AF-05](../data/rag-reference-materials/ref-af-05.txt) |
| Gestión logística y comercial | ¿Cuántas cajas quedan según el registro logístico ficticio? | [REF-AF-06](../data/rag-reference-materials/ref-af-06.txt) |
| Ofimática y proceso de la información | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-AF-07](../data/rag-reference-materials/ref-af-07.txt) |
| Proceso integral de la actividad comercial | ¿Cuántas unidades faltan por preparar en el pedido ficticio? | [REF-AF-08](../data/rag-reference-materials/ref-af-08.txt) |
| Recursos humanos y responsabilidad social corporativa | ¿Cuántas inscripciones siguen sin confirmación en el plan ficticio? | [REF-AF-09](../data/rag-reference-materials/ref-af-09.txt) |
| Simulación empresarial | ¿Qué fase falta en el proceso de la empresa simulada? | [REF-AF-10](../data/rag-reference-materials/ref-af-10.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-AF-11](../data/rag-reference-materials/ref-af-11.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-AF-12](../data/rag-reference-materials/ref-af-12.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-AF-13](../data/rag-reference-materials/ref-af-13.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-AF-14](../data/rag-reference-materials/ref-af-14.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-AF-15](../data/rag-reference-materials/ref-af-15.txt) |
| Proyecto intermodular de administración y finanzas | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-AF-16](../data/rag-reference-materials/ref-af-16.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-AF-17](../data/rag-reference-materials/ref-af-17.txt) |

### CFGS Asistencia a la Dirección

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/administracion-gestion/asistencia-direccion.html). Los casos y soluciones son de elaboración sintética propia.

TodoFP enumera Inglés e Inglés Profesional por separado: se conservan ambas entradas sin declarar equivalencia. Segunda lengua sin idioma impuesto.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Gestión de la documentación jurídica y empresarial | ¿Qué campo falta en la ficha documental ficticia D-4? | [REF-AD-01](../data/rag-reference-materials/ref-ad-01.txt) |
| Recursos humanos y responsabilidad social corporativa | ¿Cuántas inscripciones siguen sin confirmación en el plan ficticio? | [REF-AD-02](../data/rag-reference-materials/ref-ad-02.txt) |
| Ofimática y proceso de la información | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-AD-03](../data/rag-reference-materials/ref-ad-03.txt) |
| Proceso integral de la actividad comercial | ¿Cuántas unidades faltan por preparar en el pedido ficticio? | [REF-AD-04](../data/rag-reference-materials/ref-ad-04.txt) |
| Comunicación y atención al cliente | ¿Qué dato debe solicitarse primero en la atención ficticia? | [REF-AD-05](../data/rag-reference-materials/ref-ad-05.txt) |
| Inglés | At what time does the fictional meeting end? | [REF-AD-06](../data/rag-reference-materials/ref-ad-06.txt) |
| Segunda lengua extranjera | À quelle heure se termine la réunion fictive ? | [REF-AD-07](../data/rag-reference-materials/ref-ad-07.txt) |
| Protocolo empresarial | ¿Qué fase falta para terminar la reunión ficticia? | [REF-AD-08](../data/rag-reference-materials/ref-ad-08.txt) |
| Organización de eventos empresariales | ¿Cuántas plazas quedan libres en el evento de aula? | [REF-AD-09](../data/rag-reference-materials/ref-ad-09.txt) |
| Gestión avanzada de la información | ¿Cuántos registros quedan tras eliminar el duplicado ficticio? | [REF-AD-10](../data/rag-reference-materials/ref-ad-10.txt) |
| Inglés Profesional (Grado Superior) | How many folders are there in the fictional message? | [REF-AD-11](../data/rag-reference-materials/ref-ad-11.txt) |
| Itinerario personal para la empleabilidad I | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-AD-12](../data/rag-reference-materials/ref-ad-12.txt) |
| Itinerario personal para la empleabilidad II | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-AD-13](../data/rag-reference-materials/ref-ad-13.txt) |
| Digitalización aplicada a los sectores productivos (Grado Superior) | ¿Cuál es la tasa de solicitudes de la campaña ficticia? | [REF-AD-14](../data/rag-reference-materials/ref-ad-14.txt) |
| Sostenibilidad aplicada al sistema productivo | ¿Qué porcentaje de hojas se reutiliza en el ejercicio ficticio? | [REF-AD-15](../data/rag-reference-materials/ref-ad-15.txt) |
| Proyecto intermodular de asistencia a la dirección | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-AD-16](../data/rag-reference-materials/ref-ad-16.txt) |
| Módulo profesional optativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-AD-17](../data/rag-reference-materials/ref-ad-17.txt) |

### CFGB Servicios Administrativos

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/administracion-gestion/servicios-administrativos.html). Los casos y soluciones son de elaboración sintética propia.

Ámbitos y Tutoría se distinguen de módulos profesionales. La ficha TodoFP conserva FCT además de la fase integrada: ejemplo informativo de diario de aprendizaje, sin acreditar su vigencia o equivalencia en un centro.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Aplicaciones básicas de ofimática | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-SA-01](../data/rag-reference-materials/ref-sa-01.txt) |
| Archivo y comunicación | ¿En qué orden deben archivarse las tres carpetas ficticias? | [REF-SA-02](../data/rag-reference-materials/ref-sa-02.txt) |
| Atención al cliente | ¿Qué dato debe solicitarse primero en la atención ficticia? | [REF-SA-03](../data/rag-reference-materials/ref-sa-03.txt) |
| Preparación de pedidos y venta de productos | ¿Cuántas unidades faltan por preparar en el pedido ficticio? | [REF-SA-04](../data/rag-reference-materials/ref-sa-04.txt) |
| Técnicas administrativas básicas | ¿Qué campo falta en la ficha documental ficticia D-4? | [REF-SA-05](../data/rag-reference-materials/ref-sa-05.txt) |
| Tratamiento informático de datos | ¿Coincide la transcripción AB-24 con el original AB-42? | [REF-SA-06](../data/rag-reference-materials/ref-sa-06.txt) |
| Ámbito de Ciencias Aplicadas I | ¿Cuál es el área del rectángulo de la práctica? | [REF-SA-07](../data/rag-reference-materials/ref-sa-07.txt) |
| Ámbito de Ciencias Aplicadas II | ¿Cuál es la media de los tres datos ficticios? | [REF-SA-08](../data/rag-reference-materials/ref-sa-08.txt) |
| Ámbito de Comunicación y Ciencias Sociales I | ¿Qué condición exige el aviso ficticio para acudir al taller? | [REF-SA-09](../data/rag-reference-materials/ref-sa-09.txt) |
| Ámbito de Comunicación y Ciencias Sociales II | ¿Cuántos años transcurren entre los dos hitos ficticios? | [REF-SA-10](../data/rag-reference-materials/ref-sa-10.txt) |
| Itinerario personal para la empleabilidad | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-SA-11](../data/rag-reference-materials/ref-sa-11.txt) |
| Proyecto intermodular de aprendizaje colaborativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-SA-12](../data/rag-reference-materials/ref-sa-12.txt) |
| Tutoría | ¿Cuántos objetivos quedan por revisar en la tutoría ficticia? | [REF-SA-13](../data/rag-reference-materials/ref-sa-13.txt) |
| Formación en centros de trabajo | ¿Qué debe llevarse a la tutoría según el diario ficticio? | [REF-SA-14](../data/rag-reference-materials/ref-sa-14.txt) |

### CFGB Informática de Oficina

Fuente de denominaciones: [TodoFP](https://www.todofp.es/que-estudiar/familias-profesionales/administracion-gestion/informatica-oficina.html). Los casos y soluciones son de elaboración sintética propia.

Ámbitos y Tutoría incluidos como componentes formativos, no reclasificados como módulos profesionales.

| Módulo o componente | Pregunta del caso | Ficha |
|---|---|---|
| Montaje y mantenimiento de sistemas y componentes informáticos | ¿Cuánta memoria tendrá el equipo ficticio tras la ampliación? | [REF-IO-01](../data/rag-reference-materials/ref-io-01.txt) |
| Operaciones auxiliares para la configuración y la explotación | ¿Qué paso falta para completar la comprobación del puesto? | [REF-IO-02](../data/rag-reference-materials/ref-io-02.txt) |
| Ofimática y archivo de documentos | ¿Qué total debe mostrar la hoja de cálculo ficticia? | [REF-IO-03](../data/rag-reference-materials/ref-io-03.txt) |
| Instalación y mantenimiento de redes para transmisión de datos | ¿Qué enlace requiere revisión en el simulador? | [REF-IO-04](../data/rag-reference-materials/ref-io-04.txt) |
| Ámbito de Ciencias Aplicadas I | ¿Cuál es el área del rectángulo de la práctica? | [REF-IO-05](../data/rag-reference-materials/ref-io-05.txt) |
| Ámbito de Ciencias Aplicadas II | ¿Cuál es la media de los tres datos ficticios? | [REF-IO-06](../data/rag-reference-materials/ref-io-06.txt) |
| Ámbito de Comunicación y Ciencias Sociales I | ¿Qué condición exige el aviso ficticio para acudir al taller? | [REF-IO-07](../data/rag-reference-materials/ref-io-07.txt) |
| Ámbito de Comunicación y Ciencias Sociales II | ¿Cuántos años transcurren entre los dos hitos ficticios? | [REF-IO-08](../data/rag-reference-materials/ref-io-08.txt) |
| Itinerario personal para la empleabilidad | ¿Cuántas tareas quedan pendientes en el plan ficticio? | [REF-IO-09](../data/rag-reference-materials/ref-io-09.txt) |
| Proyecto intermodular de aprendizaje colaborativo | ¿Cuántos entregables quedan pendientes en el proyecto ficticio? | [REF-IO-10](../data/rag-reference-materials/ref-io-10.txt) |
| Tutoría | ¿Cuántos objetivos quedan por revisar en la tutoría ficticia? | [REF-IO-11](../data/rag-reference-materials/ref-io-11.txt) |

## Validación y ajustes del selector

Los 170 originales están Listos y con embeddings completos en su corpus propio. Siembra repetida: cero asistentes o módulos creados. Carga repetida: cero originales y cero versiones adicionales cuando coinciden sus huellas. Los 69 asistentes previos conservan fuentes y versiones; sus cuatro muestras siguieron devolviendo citas verificadas y abstención fuera del corpus.

Las pruebas detectaron una reformulación no literal en Cocina y Gastronomía y una selección que solo citaba la pregunta en Asistencia a la Dirección. Se aclaró la frase de solución gastronómica en una nueva versión del mismo original (dos documentos que comparten caso), conservando el original anterior. El selector llama.cpp usa ahora modo JSON nativo y el esquema estricto común para evitar bloques de código escapados; otros proveedores conservan el protocolo previo. Se rechaza una selección que solo repite la consulta, y se orienta la selección hacia evidencia que responda a ella. No se rebajan umbral, aislamiento, límites de citas ni comprobación de substrings; tampoco se desescapa o repara texto arbitrario del modelo. Esto no certifica relevancia perfecta del modelo pequeño.

170 pruebas unitarias superadas, incluidas cobertura/extracción de los nuevos casos, conservación de los anteriores y detección de repetición de preguntas. Se conserva la copia privada previa con restauración comprobada en un destino nuevo.

## Resultado final 0.1.21

Compilación de producción y tipos correctos. Verificados por SQL los 170 documentos y sus 172 originales versionados: ninguna primera versión eliminada. En la aplicación recompilada, una consulta natural por cada uno de los 11 ciclos obtuvo grounded con solución literal y citas protegidas del documento propio; la pregunta ajena al corpus obtuvo no_match. La comprobación exige la frase de solución que responde a la actividad, sin obligar a citar también las advertencias posteriores. No acredita la calidad de todas las preguntas posibles ni una programación docente validada.

Ensayo independiente con modelos reales en base nueva desechable: 13 comprobaciones de ingesta, revisión, publicación, cita protegida y abstención superadas; destino de ensayo eliminado. Verificados en la web los 170 asistentes nuevos con cuenta administradora, el panel de profesorado, la guía y el historial 0.1.21. Las conversaciones técnicas de las muestras se eliminaron al terminar.
