# MentorIA-FP en Isard · 0.1.46

Producción publicada el 21/10/2026 en estos dos orígenes HTTPS:

- https://mentoriafp.ieselrincon.es/
- https://a4642b4f-1d72-4a94-bc7a.6e2792ab74af.sites.escritorios.ieselrincon.es/

Ambas raíces llevan al login sin sesión. Comparten datos y mantienen cookies independientes. Se verificó el acceso administrativo real en cada origen, la autorización de guía y operación y la ausencia de destinos internos en las redirecciones. Caddy corrige únicamente Location al listener interno localhost/127.0.0.1:3301, conservando el dominio HTTPS de la petición; otros destinos no se reescriben.

## Servicios y arranque

Directorio privado `/home/isard/mentoria-production`. Plantillas en `deploy/rtx`: Dockerfile.app, compose.production.yml, Caddyfile.production y mentoria-production.service. La imagen se compila en Linux; no se copian node_modules ni binarios Windows. La imagen contiene Poppler, Tesseract español/inglés, Piper CPU español y herramientas nativas PostgreSQL 16 para las copias. La aplicación y su worker se supervisan juntos. Los recursos CharacterStudio son de solo lectura; los uploads y las copias tienen montajes privados persistentes.

Docker, Caddy y la unidad de producción están habilitados al arranque. Los contenedores de producción usan restart always. Desde el directorio privado, consultar `docker compose --env-file deploy.env -f compose.production.yml ps` y `systemctl status mentoria-production`. No imprimir app.env, database.env, claves ni cookies. El servicio systemd usa Docker con privilegios de administración, mientras la aplicación se ejecuta como node (UID 1000). La imagen dispone de pg_dump/pg_restore, sin montar el socket Docker en la aplicación.

Todos los listeners de BD, aplicación e inferencia permanecen en loopback; Caddy publica solamente la web. El motor RTX existente continúa en `/home/isard/mentoria-rtx`, con su imagen CUDA fijada por digest y sus pesos originales. La aplicación accede a su puerto 8000 directamente, sin túnel a Windows. Se conservan las rutas 8081, 8082 y 8083 para Qwen histórico, nomic y Qwen Coder con pesos iguales y las mismas identidades/perfiles de embeddings. El alias legado de Ollama llama3.1:8b se conserva en catálogo; no se ha instalado ese modelo durante la migración.

El disco virtual ya tenía 250 GB, pero la partición ext4 seguía en 100 GB. Se guardó su geometría en `/var/backups/mentoria-production-20261021/vda-before.sfdisk`, se ejecutó growpart y se amplió ext4 en línea: 246 GiB utilizables y 151 GiB libres antes de instalar. No se formateó ningún volumen.

## HTTPS

El usuario resolvió la asociación del dominio personalizado al bastión. Caddy obtuvo para mentoriafp.ieselrincon.es un certificado de Let's Encrypt mediante TLS-ALPN-01; caduca el 19/01/2027. Se conservó el certificado existente del dominio largo (17/01/2027). Validación externa sin excepciones TLS. El almacén `/var/lib/caddy` permanece intacto; Caddy gestiona su renovación automática. La disponibilidad del escritorio y del enrutamiento del bastión es necesaria para prestar el servicio y renovar.

La configuración anterior se conserva en `/var/backups/mentoria-production-20261021/Caddyfile.before`. No restaurarla como proxy de aplicación: era una página de preparación. El proxy aún más antiguo dirigido a Ollama tampoco es una reversión válida para producción.

## Datos y corte

Copia inicial `backup-1792611973389-4de4ed9788cd` (0.1.45): restauración ensayada en una base nueva, 53 tablas, cinco archivos de avatares, 59 941 ms; destino de ensayo eliminado. Después se pausó admisión e ingesta, se verificó ausencia de consultas activas y se detuvo el coordinador Windows. La base original se conserva, sin sobrescribirla.

Copia final `backup-1792612324648-d9855c2a4a2b`: transferida completa y verificada por el manifiesto SHA-256. Se restauró con pg_restore --single-transaction --exit-on-error en la base nueva de Isard, comprobando antes que no contenía tablas públicas. Las huellas de todas las filas de las 53 tablas y las secuencias coincidieron exactamente antes de iniciar la aplicación. Se preservaron 240 asistentes y 791 versiones, sin reasignaciones ni publicación automática. Los controles anteriores se reanudaron únicamente en Isard: capacidad 25 y pausas false; los demás límites no se cambiaron.

Los cinco archivos de uploads coinciden con la copia final. CharacterStudio y uploads se transfirieron en un archivo privado cuya SHA-256 es 93212c39ca2994469fa7f9a14f4d2ce16dac8ef4d8a67072b93d36a8564231d8, verificada en ambos equipos. Los avatares privados en BD están incluidos en las huellas de tablas y en el dump. Directorio de copias del servidor: `/home/isard/mentoria-production/backups`, fuera de rutas públicas. Los perfiles contienen secretos nuevos de sesión/BD y se guardan con acceso privado. No forman parte de la imagen ni del repositorio.

Windows permanece detenido y pausado, como instalación anterior conservada. Tras abrir producción a nuevas escrituras, una reversión exige exportar datos actualizados y efectuar otro corte controlado. No arrancar las dos instalaciones sobre copias divergentes. No se ha implementado failover ni disponibilidad independiente de IsardVDI.

## Validación

401 pruebas unitarias/UI en 68 archivos, sin fallos. Build Linux y tipos correctos. Migraciones verificadas con db:migrate, sin db:push. Prueba RAG real en BD sintética separada: seis solicitudes, cero errores, cuatro fuentes verificadas; p95 422 ms (uno) y 738 ms (cinco). Cancelación: DELETE 200, respuesta 499, estado CANCELLED, cero slots activos y cero mensajes tardíos; observación de cancelación 3269 ms. El ensayo no acredita 25 usuarios sostenidos después del traslado ni 25 sesiones mixtas. El informe mantiene certifiesCapacity=false.

OCR real reconoció Teclado en una imagen sintética española; Poppler disponible; Piper produjo WAV de 121 388 bytes; ambos alias históricos respondieron y rechazaron peticiones sin clave. Los informes son privados, bajo evidence/ del servidor y .local-inference/production localmente. El primer perfil del ensayo tenía comillas escapadas incompatibles con dotenv; falló antes de crear datos y se conservó el fallo, corrigiendo el formato para repetir la prueba.

No se registran contraseñas, cookies, textos de alumnos ni claves en esta documentación. La fuente de la guía de uso sigue siendo data/user-guide.json, con contenido operativo restringido a administración.

## Comprobación final de 0.1.46

La versión final se compiló y activó en Linux. Se creó dentro del contenedor la copia `backup-1792613112256-e139d0a61ece`, usando pg_dump nativo, y se ensayó su restauración con pg_restore nativo: 53 tablas y cinco archivos, 9718 ms, base temporal eliminada. El panel administrativo confirma copia y restauración correctas; sus comprobaciones conservadoras de OCR y Piper indican archivos presentes, mientras las pruebas sintéticas anteriores acreditan ejecución real.

Se reinició la máquina completa con la admisión e ingesta pausadas y sin consultas activas. Cambió el identificador de arranque y Docker, Caddy, la unidad de producción y el motor RTX se recuperaron automáticamente. Tras arrancar, ambos dominios volvieron a pasar redirección raíz/login en el mismo origen HTTPS, acceso administrativo real, guía e historial 0.1.46, protección anónima y comprobaciones de BD, modelos, copias y disco. Se restauraron los controles anteriores en Isard (capacidad 25, pausas false). La instalación Windows permanece detenida.

Los contenedores sintéticos terminados se eliminaron después de conservar los informes. La base real mantiene 240 asistentes, 791 versiones y 20 migraciones; no quedan bases sintéticas RTX ni de restauración. Las pruebas finales de guía también pasan (nueve comprobaciones). Los informes HTTP no contienen cookies ni contraseñas. La validación de versión e historial/guía pasó tanto localmente como dentro del contenedor.

## Actualización 0.1.47

Desplegada y verificada en ambos dominios HTTPS, con el perfil mixto 4 OCR/4 Piper, 32 admitidos por servicio y 120 segundos de espera. Se conserva el arranque automático y la configuración de admisión anterior; 240 asistentes, 791 versiones y 20 migraciones sin cambios. Copia previa y restauración separada verificadas. El ensayo de 25 alumnos ficticios completó 4881 ciclos RAG/OCR/voz durante 30 minutos sin errores; la imagen final pasó otra ráfaga de 25. Véase [S-C3](SPRINT_C3_CARGA_MIXTA_ISARD.md) para diagnósticos, latencias, recursos y límites de backend local. No acredita red/navegadores de aula ni escucha humana.
