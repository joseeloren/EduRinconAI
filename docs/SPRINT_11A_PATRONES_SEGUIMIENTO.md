# T11-A: patrones agregados y seguimiento docente

Entrega 0.1.39. El panel de indicadores incorpora cinco señales deterministas sobre las percepciones ya publicadas: utilidad, comprensión, autonomía, satisfacción y logro. Los cuatro primeros usan media ≤ 3/5; el último (parcial + no)/(sí + parcial + no) ≥ 0,50. Se muestran evidencia, denominador y propuesta de revisión. Los umbrales tienen política `perceived-help-patterns-v1`; no se editan desde la interfaz.

Solo se utilizan cohortes e ítems ya autorizados y publicados. No se reconstruyen ítems suprimidos, no se analizan chats ni se atribuye una dificultad a individuos. No se crean señales de inactividad. Una regla activada es una invitación a contrastar la actividad y no una conclusión causal. No se modifica ninguna configuración de asistente al registrar decisiones.

Cada señal admite revisión, acción, descarte y cierre de seguimiento, con nota obligatoria y revisión esperada. Una nueva decisión añade historial; se puede reabrir, nunca sobrescribir. La interfaz consulta las últimas 50 decisiones por señal y conserva las anteriores en almacenamiento. No hay notificaciones ni exportación de notas. Se advierte que las notas no deben contener datos personales; no existe anonimización automática de texto libre.

El servidor vuelve a comprobar aprobación, rol, propietario y centro actuales, así como publicación no retirada y asistente no excluido. Los bloqueos compartidos y la serialización por señal evitan que una retirada se intercale con una escritura autorizada o que dos revisiones sobrescriban datos. La migración `0017` añade una tabla con referencias restrictivas, revisión única y protección contra UPDATE/DELETE. No reescribe las diecisiete migraciones anteriores ni asistentes, corpus o conversaciones. Los historiales quedan incluidos en las copias privadas.

La aceptación metodológica sigue pendiente: calibrar umbrales, contrastar falsos positivos y documentar cinco patrones reales por familia o conjunto de actividades. Las reglas de repetición/reformulación requieren diseño y autorización adicionales; no se amplía implícitamente el acceso a chats. T11 no se declara completo. La capacidad RTX y 25 sesiones reales continúan pendientes de acceso al servidor.

Validación técnica y operativa: véase el registro de pruebas al final de esta entrega. Los ensayos de integración crean y eliminan exclusivamente una base sintética con actores y cohortes inventados.

## Comprobaciones de la entrega

- Suite unitaria: 348 pruebas en 57 archivos, incluidas 12 pruebas nuevas de reglas. Cuatro pruebas adicionales de interfaz verifican evidencia y envío de la revisión esperada, conflicto sin reintento ciego, resultado vacío y separación al cambiar de cohorte.
- Tipado TypeScript y compilación de producción correctos. Persisten avisos previos de Next/next-intl y la importación de la versión en el servicio de analítica; no impiden la compilación.
- `test:analytics:integration`: 63 comprobaciones HTTP/PostgreSQL sobre una base nueva y eliminada al finalizar; 18 incorporadas para intervenciones. Cubren permisos, concurrencia, validación, exclusión/reincorporación, traslado, revocación, retirada y protección del historial en SQL.
- Migraciones aplicadas mediante `db:migrate`: 18, con 48 tablas incluida la tabla de control. Aplicación reiniciada, admisión e ingesta restauradas a sus valores previos; capacidad local conservadora de una ejecución.
- Verificación real con sesión administrativa: versión/changelog/guía 0.1.39, API de seguimiento protegida, cero intervenciones ficticias añadidas; 240 asistentes y 791 versiones conservados. Comprobación adicional de mensajes, corpus, vectores, permisos y publicación frente a las huellas anteriores. Tres motores locales y Piper disponibles; originales y revisiones privadas de avatares íntegros.
- Copia previa `backup-1792499521860-d99391cf681c`: restauración verificada en destino separado (47 tablas y cinco avatares); destino eliminado.
- Copia final 0.1.39 `backup-1792500019569-3bd0ca1db213`: restauración verificada de 48 tablas y cinco avatares, incluida la nueva tabla de seguimiento; destino temporal eliminado. La base existente no se sobrescribió.
- `version:check`: manifiestos, historial y guía sincronizados en 0.1.39.
