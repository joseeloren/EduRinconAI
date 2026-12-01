# Importación de usuarios mediante CSV — 0.1.8

Disponible en Usuarios para el administrador. No habilita importación a docentes ni al alumnado. Reutiliza las reglas del registro: usuario normalizado, contraseña de al menos 8 caracteres y máximo 72 bytes, nombre de hasta 80 caracteres, rol TEACHER/STUDENT y curso perteneciente al centro elegido.

## Formato

CSV UTF-8 con o sin BOM, separado por coma o punto y coma. Cabeceras requeridas: `usuario,contrasena,nombre,perfil`; `curso` es opcional si se selecciona un curso predeterminado. También reconoce cabeceras inglesas username/password/name/role/course y la cabecera española contraseña. No se admiten columnas desconocidas ni duplicadas.

La plantilla descargable deja las contraseñas vacías deliberadamente. Cada fila debe tener el mismo número de columnas que la cabecera. Se admiten comillas y comillas escapadas; los caracteres de control en nombre o contraseña se rechazan. Máximo 100 usuarios y 256 KB por archivo. No se ejecutan fórmulas o instrucciones del archivo.

Cada lote selecciona un único centro. El curso de cada fila se resuelve por UUID o nombre completo normalizado dentro de ese centro; si el nombre es ambiguo, se requiere el UUID. Un campo vacío usa el curso predeterminado elegido. No se crean centros/cursos automáticamente a partir del CSV.

## Flujo y garantías

- GET `/api/admin/users/import`: plantilla protegida, sin credenciales predefinidas.
- POST con mode=preview: valida y devuelve únicamente los datos necesarios para revisar las filas; nunca contraseñas. No crea usuarios.
- POST con mode=import: vuelve a validar el contenido y los registros existentes, calcula bcrypt con coste 12 e inserta todo el lote y su recibo en una sola transacción.
- Por defecto PENDING; APPROVED solo con la opción explícita del administrador. Nunca se crea ADMIN, se modifica la cuenta reservada, se resetean contraseñas o se actualizan usuarios existentes.
- Se detectan usuarios duplicados, incluidos los normalizados dentro del CSV y las colisiones con identificadores internos heredados.
- El curso predeterminado y los cursos de cada fila deben pertenecer al centro. El centro y los cursos se bloquean en lectura compartida durante la confirmación para evitar cambios concurrentes.
- Un bloqueo transaccional por identificador y un recibo persistente reconocen reintentos y confirmaciones simultáneas. Un identificador reutilizado con otro contenido o autorización se rechaza.
- Un conflicto o fallo revierte todas las cuentas del lote; no se guardan filas parciales. Si se pierde la respuesta tras el commit, el reintento con el mismo identificador recupera el recibo.

Se requiere la migración `0004_csv_user_imports.sql`, aplicada con `npm run db:migrate`. Añade únicamente el recibo mínimo en `csv_user_imports`: autor, centro, fecha, recuento, aprobación y HMAC del contenido, sin el CSV ni contraseñas. La clave de sesión se usa para ese HMAC; no se expone. La tabla queda incluida en las copias habituales. No se proporciona una API pública de recibos.

El archivo se procesa en memoria y no se sube a rutas públicas ni se conserva como archivo. Las respuestas llevan Cache-Control private/no-store y los errores no devuelven el texto de excepciones SQL. La petición se limita durante la lectura, incluso si Content-Length no es fiable. La plantilla usa solo ejemplos sin contraseña ni valores ejecutables en una hoja de cálculo.

## Verificación

Pruebas de parser y validación con UTF-8/BOM, separadores, comillas, líneas físicas, columnas, límites, duplicados, cursos ajenos, perfiles y contraseñas. Pruebas de API para autorización y respuestas privadas. La suite HTTP/SQL crea una base sintética separada y verifica vista previa sin escrituras, creación pendiente/aprobada y login, bcrypt, replay/concurrencia, protección del administrador y rollback real cuando falla el registro del recibo después de insertar las cuentas.

No se realiza una importación de personas reales como prueba. La guía de administración describe los pasos y el tratamiento privado del CSV. No incluye correo, envío de credenciales, cambio obligatorio de contraseña, matrículas, grupos ni asignación automática de asistentes.

Resultado local de la entrega: 130 pruebas unitarias, 135 comprobaciones HTTP/SQL en base sintética y 14 comprobaciones operativas de migración/copia/restauración, tipos y compilación correctos. Se comprobó por HTTP el formulario, la plantilla y la guía/historial 0.1.8 de la instalación real mediante una sesión administrativa; en ella no se crearon cuentas de prueba.
