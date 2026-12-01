# Documentación Completa del Proyecto EduRinconAI

## 1. Visión General
EduRinconAI es una plataforma educativa interactiva orientada al IES El Rincón, que permite a profesores y alumnos interactuar con asistentes de Inteligencia Artificial (Chatbots) impulsados por grandes modelos de lenguaje (LLMs locales como Ollama o LM Studio) complementados con Generación Aumentada por Recuperación (RAG).

## 2. Arquitectura del Sistema
El proyecto sigue una arquitectura monolítica moderna basada en **Next.js 16 (App Router)**.
- **Frontend**: React, Tailwind CSS, Shadcn/UI, Zustand (estado).
- **Backend**: Next.js API Routes, NextAuth.js v5.
- **Base de Datos**: PostgreSQL + pgvector (para búsquedas semánticas y embeddings), Drizzle ORM.
- **Inteligencia Artificial**: Vercel AI SDK (streaming), Modelos locales (Ollama), LangChain (Text splitting y RAG).

### 2.1. Estructura de Directorios Clave
- `app/api`: Endpoints REST y Streaming para el chatbot.
- `app/[locale]`: Páginas front-end divididas por roles (`admin`, `teacher`, `student`).
- `components/`: Componentes modulares UI.
- `lib/`: Lógica core, clientes AI, autenticación, y utilidades (cubierto por TDD).
- `db/`: Esquemas de base de datos Drizzle.
- `docs/`: Archivos de documentación centralizada (como este).

## 3. Base de Datos (Esquema Drizzle)
La aplicación almacena la información principal en las siguientes entidades (`db/schema.ts`):
- **users**: Información de los usuarios (credenciales, roles).
- **assistants**: Definiciones de los chatbots (prompt del sistema, temperatura, y *avatar 3D* en formato `.glb`).
- **documents**: Archivos de contexto subidos para nutrir la IA.
- **embeddings**: Vectores semánticos generados sobre trozos de documentos.
- **chats** y **messages**: Historial conversacional interactivo.
- **assistantAccess**: Tabla pivote para el control de acceso minucioso a nivel de alumno.

## 4. Control de Acceso y Roles (RBAC)
Existen 3 roles definidos en `lib/auth/roles.ts`:
- **ADMIN**: Acceso absoluto a gestión de usuarios y a todos los asistentes.
- **TEACHER**: Pueden crear asistentes, subir documentos y asignar acceso a los estudiantes de sus propios asistentes.
- **STUDENT**: Solo pueden interactuar (chatear) con los asistentes que sean públicos o que un profesor les haya asignado explícitamente.

## 5. Metodología de Desarrollo: TDD
El proyecto exige **Test-Driven Development (TDD)** estricto y continuo para todo el `Core` y la lógica de negocio.
El ciclo TDD se rige por el orquestador en `.agents/workflows/tdd-workflow.md` e involucra:
1. **Fase Roja**: Escribir los tests fallidos en Vitest (`.test.ts`).
2. **Fase Verde**: Codificar la solución mínima en el fichero fuente.
3. **Fase Refactorización**: Limpiar el código manteniendo los tests pasando en verde.
4. **Fase Documentación**: Emplear **JSDoc** extensivo en el código y mantener archivos Markdown documentales (`.md`).
5. **Fase CI/CD**: Commit, Pull Request, y evaluación obligatoria de integración continua mediante GitHub Actions.
6. **Cobertura de Código**: Asegurada a través del paquete `@vitest/coverage-v8`. El comando oficial para generar los reportes es `npm run test:coverage`.

## 6. Pipeline RAG (Retrieval Augmented Generation)
La inyección de contexto de conocimiento en el cerebro de los chatbots sigue este proceso:
1. **Upload**: El profesor sube material didáctico (PDF, TXT o DOCX).
2. **Parsing & Chunking**: Usando LangChain y utilidades como `pdf-parse`, se fragmenta el documento en chunks de texto estructurado.
3. **Embedding**: Cada chunk se envía al servidor LLM local para obtener su representación vectorial (usualmente usando el modelo `nomic-embed-text`).
4. **Almacenamiento**: Se guardan los vectores matemáticos en PostgreSQL aprovechando la extensión pgvector.
5. **Chat**: Cuando el alumno formula una pregunta, se vectoriza también, se calculan las distancias (Similitud del Coseno) para extraer los X chunks documentales más cercanos, y se inyectan silenciosamente en el System Prompt.

## 7. Despliegue, Servidores y Scripts
La plataforma se ejecuta sobre comandos vitales orquestados en el `package.json`:
- `npm run db:push` / `npm run db:migrate`: Sincronización del esquema de datos.
- `npm run seed`: Genera usuarios semilla (admin, profesor, alumno de demostración).
- `docker-compose up -d`: Inicializa la base de datos PostgreSQL preparada para la IA.
- El LLM se delega a sistemas externos locales o en red (Ollama, LM Studio) usando la URL definida en `LLM_API_BASE_URL`.

## 8. Seguridad Integral
La aplicación delega la autenticación en sesiones centralizadas gestionadas por `NextAuth.js v5`. Las contraseñas se almacenan mediante un hash asimétrico provisto por `bcryptjs`. Los ataques en accesos clave son detectados mediante utilidades de protección automatizada (`verifyCaptcha()` en `lib/captcha.ts`). El acceso a cada API Route está protegido validando la sesión activa y cruzando el Rol de usuario con el recurso solicitado (como se probó rigurosamente en las suites unitarias de Vitest).
