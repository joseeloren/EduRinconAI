# Registro y aprobación de usuarios

El acceso se realiza con usuario y contraseña, sin correo electrónico. El registro solicita nombre de pila, rol (profesor o alumno), centro y curso. El usuario se normaliza a minúsculas; admite de 3 a 40 caracteres (letras sin tildes, números, puntos, guiones y guiones bajos). La contraseña requiere al menos 8 caracteres y como máximo 72 bytes, por el límite de bcrypt.

## Activación en una instalación existente

1. Inicia PostgreSQL. Si utilizas el servicio del repositorio: `docker compose up -d postgres`.
2. Configura `DATABASE_URL` y el secreto de NextAuth en `.env.local`.
3. Ejecuta `npm run db:migrate:registration`.
4. Define `ADMIN_PASSWORD` en `.env.local` con una contraseña privada de al menos 12 caracteres y como máximo 72 bytes.
5. Ejecuta `npm run admin:setup`. Crea o actualiza exclusivamente la cuenta `josefranciscolorenzo`, con rol de administrador y acceso aprobado. No publica la contraseña. Repetir el comando cambia su contraseña al valor configurado.
6. Reinicia la aplicación, inicia sesión como `josefranciscolorenzo` y abre **Usuarios** en el menú de administración.
7. Crea tus centros y los cursos de cada centro. Los usuarios podrán elegirlos en `/es/register` o `/en/register`.

En una base de datos nueva debes crear primero el esquema inicial siguiendo INSTALL.md (`npm run db:migrate` para pgvector y `npm run db:push` para las tablas); después aplica los pasos anteriores. `npm run seed` ahora ejecuta la configuración del administrador y no crea cuentas con contraseñas de demostración.

## Aprobación

Las cuentas registradas quedan pendientes, incluidos los profesores. El panel muestra pendientes, aprobados y rechazados, con nombre, usuario, rol, centro y curso. El administrador puede aprobar, rechazar y revocar el acceso. Los usuarios creados directamente desde el panel del administrador quedan aprobados.

La comprobación de aprobación se realiza al iniciar sesión y al validar cada sesión existente. Revocar una cuenta o cambiar su rol surte efecto en su siguiente petición autenticada. La API protege las acciones administrativas; enviar `ADMIN` o `APPROVED` desde el registro no concede permisos. El nombre del administrador está reservado y no puede registrarse públicamente, rechazarse ni eliminarse mediante la API de usuarios.

## Cuentas anteriores

La migración conserva los registros, las contraseñas y los datos asociados. Las cuentas previas sin usuario reciben un nombre `usuario_` seguido de su identificador sin guiones; se muestra en el panel administrativo. Todas las cuentas previas quedan pendientes por defecto. Solo `josefranciscolorenzo` puede usar el rol ADMIN; los administradores antiguos deben cambiarse a profesor o alumno y aprobarse si van a seguir utilizando la plataforma.

La columna histórica de correo se conserva por compatibilidad interna. Los registros nuevos reciben una dirección interna bajo `users.invalid`; no se solicita al usuario ni se envían correos. Las cuentas antiguas pueden completarse con centro y curso desde su formulario de edición.

## Comprobaciones

`npx tsc --noEmit`

`npx vitest run lib/auth/registration.test.ts app/api/register/route.test.ts app/api/users/route.test.ts`

Verificación con PostgreSQL: crear centro y curso como administrador, registrar un profesor y un alumno, comprobar que no acceden antes de aprobarlos, aprobarlos y comprobar el acceso; después revocar una cuenta y comprobar que pierde acceso en su siguiente petición. Los tests con mocks verifican la política y las rutas, pero no sustituyen esta comprobación contra la base de datos.
