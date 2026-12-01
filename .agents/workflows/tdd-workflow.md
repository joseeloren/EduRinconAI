---
name: /tdd
description: Orquestador principal del ciclo completo de Test-Driven Development (Red-Green-Refactor).
---

# TDD Workflow

Este flujo de trabajo implementa el ciclo completo de Test-Driven Development (Red-Green-Refactor) y la integración continua, desde la planificación hasta el merge. 

Ejecuta este flujo paso a paso sin detenerte, a menos que necesites la aprobación del usuario o esperar a que los tests de la CI terminen en GitHub.

## Fase 0: Planificación

1. Activa tu **Planning Mode** ANTES de escribir los tests.
2. Investiga la base de código.
3. Crea un archivo `implementation_plan.md` (artefacto) con tus preguntas abiertas para el usuario y el diseño propuesto.
4. Pide la aprobación explícita del usuario y espera su respuesta.
5. Una vez aprobado el plan, usa tu herramienta del servidor MCP de GitHub (ej. `github_create_issue`) para crear una Issue en el repositorio detallando la funcionalidad.
6. Basándote en el ID de la Issue generada, crea una nueva rama usando el entorno forzado de Bash: `& "C:\Program Files\Git\bin\bash.exe" -c "git checkout -b feat/issue-<ID>-<nombre>"`.

## Fase 1: Roja (Escribir tests que fallan)

1. Analiza la especificación o el plan aprobado.
2. Escribe **únicamente** las pruebas (unitarias o de integración) que cubran la nueva especificación. **No toques el código de producción aún.**
3. Ejecuta la suite de pruebas envolviendo el comando en Git Bash (ej: `& "C:\Program Files\Git\bin\bash.exe" -c "npx vitest run"`). RECUERDA: Fomenta el uso estricto de Git Bash debido a las reglas de entorno del proyecto.
4. **Validación:** Comprueba en la salida del terminal que el test **FALLA** (estado Rojo). Si el test pasa sin haber implementado la solución, arréglalo para que falle correctamente.

## Fase 2: Verde (Implementación mínima)

1. Escribe el código de producción **mínimo y estrictamente necesario** para hacer que el test de la fase anterior pase. No añadas lógica extra ni "por si acaso".
2. Ejecuta la suite de pruebas nuevamente envolviendo el comando en Git Bash.
3. **Validación:** Comprueba que los tests ahora **PASAN** (estado Verde). Si fallan, corrige la implementación hasta que pasen.

## Fase 3: Refactorización

1. Revisa el código que acabas de escribir.
2. Limpia el código: elimina redundancias, mejora nombres de variables, extrae funciones largas y aplica buenas prácticas de código limpio.
3. Ejecuta la suite de pruebas por última vez en Git Bash.
4. **Validación:** Asegúrate de que los tests **SIGUEN PASANDO**. Si rompiste algo, corrígelo antes de avanzar.

## Fase 4: Documentación

1. Determina el lugar apropiado para documentar la nueva funcionalidad (ej. en la carpeta `docs/` o actualizando un README).
2. Genera y mantén la documentación escrita expresamente en formato Markdown (`.md`).
3. Añade un título de la funcionalidad, una descripción breve, y los detalles técnicos relevantes.
4. Guarda los cambios.

## Fase 5: Integración (Commit, Push y PR)

1. **REGLA CRÍTICA:** Envuelve todos tus comandos git en Git Bash.
2. Revisa el estado de tus cambios: `& "C:\Program Files\Git\bin\bash.exe" -c "git status"` y `& "C:\Program Files\Git\bin\bash.exe" -c "git diff"`.
3. Prepara los cambios relevantes: `& "C:\Program Files\Git\bin\bash.exe" -c "git add <archivos>"`.
4. Haz commits atómicos y convencionales en mayúsculas (ej: `FEAT: <descripción>`, `FIX: <descripción>`, `DOCS: <descripción>`, `TEST: <descripción>`, `REFACTOR: <descripción>`).
   - Comando: `& "C:\Program Files\Git\bin\bash.exe" -c "git commit -m 'FEAT: añade [feature] (Closes #<IssueID>)'"`.
5. Sube tu rama al repositorio remoto: `& "C:\Program Files\Git\bin\bash.exe" -c "git push -u origin <nombre_de_la_rama>"`.
6. Utiliza la herramienta del MCP de GitHub (`github_create_pull_request`) para abrir un PR de tu rama hacia `main`. Asegúrate de enlazar la issue en la descripción (ej: `Resolves #<IssueID>`).

## Fase 6: Verificación CI y Merge

1. **Comprobar CI:** Usa tu herramienta del MCP de GitHub para obtener el estado de los checks de tu PR.
   - *Nota:* Si la CI tarda en procesarse, utiliza la herramienta `schedule` para volver a comprobarlo en unos minutos, o avisa al usuario.
2. **Merge:** Cuando los checks estén en verde (`success`), utiliza la herramienta del MCP de GitHub para fusionar el Pull Request.
3. **Reporte:** Informa al usuario de que todo el ciclo se completó de manera exitosa. Crea o actualiza el artefacto `walkthrough.md` con un resumen de tu trabajo.
