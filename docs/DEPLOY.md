# Despliegue y operación

## Antes de desplegar

- Confirmar la cuenta con `aws sts get-caller-identity`. No usar credenciales de otra cuenta por asumir el perfil por defecto.
- Instalar Node.js 24+, AWS CLI y AWS SAM CLI actualizado. `npm ci --prefix app`, `npm test`, `sam validate --lint`, `sam build`.
- No commitear `.env`, `samconfig.toml`, credenciales ni códigos reales.
- Confirmar si el nombre es “Silivia” o “Silvia” antes de abrir la partida real. Ahora se respeta “Silivia”, tal como escribió Iván al final.

## Despliegue guiado

Ejecutar `sam deploy --guided` desde la raíz. Elegir región y stack, `GameId` nuevo para el ensayo y un `RoomCode` propio. El parámetro RoomCode tiene NoEcho; no guardar los argumentos en el archivo de configuración. Permitir creación de IAM y confirmar los recursos del changeset.

La plantilla usa Lambda Node.js 24 ARM64, API Gateway HTTP API, DynamoDB PAY_PER_REQUEST con cifrado y recuperación a un punto en el tiempo, y CloudWatch Logs de la función con retención de 7 días. No usa redes VPC/NAT ni contenedores permanentes. Los permisos de la función se limitan a GetItem, Query, PutItem y UpdateItem en su tabla. DynamoDB comprueba estos permisos de acción al ejecutar TransactWriteItems.

La salida `WebsiteUrl` es la web completa. No hay frontend separado que subir. API Gateway usa `$default`, así que las rutas no necesitan prefijo de stage. HTTPS lo proporciona API Gateway.

## Ensayo obligatorio (stack o GameId descartable)

Usar pistas totalmente ficticias y dos navegadores/celulares con la misma clave:

1. Sin código o con código incorrecto, verificar que `/api/status` no entrega datos.
2. En ambos dispositivos, verificar 0/10 y los diez nombres sin marcas individuales.
3. Cargar nueve destinatarios distintos; esperar hasta 8 segundos en el otro dispositivo para ver 9/10.
4. Intentar leer `/api/clues` con cabecera correcta: debe responder 423 sin ninguna pista. “Ver pistas” sigue bloqueado.
5. Reenviar un destinatario cargado: debe responder igual que un alta, sin alterar el contador ni sobrescribir textos.
6. Completar el décimo desde el segundo dispositivo. Ambos deben mostrar 10/10 y desbloquear.
7. Ver las dos pistas de cualquier nombre: no indica verdad/falso, no deja elegir una, no hay botón para comprobar.
8. Inspeccionar la respuesta de `/api/clues`: solo arrays `options`, nunca `truth`, `lie`, `reverse`, autor o fechas.
9. Probar botón Volver, intro, teclado, teléfono angosto, zoom y errores de red. El formulario no debe perder lo escrito por el polling.
10. Consultar la tabla de ensayo y verificar que un envío simultáneo/repetido para el mismo nombre solo sumó una vez.

No probar completando destinatarios en la partida productiva: no hay borrado ni edición desde la app. Después del ensayo, cambiar GameId o crear stack nuevo para empezar en 0/10. Si se usan tablas retenidas, cuidar que el nuevo stack apunte a sus propios recursos.

## Cambiar la lista / nueva partida

La lista vive en `app/config.mjs`. Un cambio de lista requiere un GameId nuevo; el estado registra su lista para detectar errores. Desplegar una lista distinta sobre una partida empezada deja la API en error 503 de forma deliberada, en vez de abrir pistas por accidente.

No reemplazar datos de la familia por datos de ejemplo. No publicar un reset HTTP. Una corrección de pistas requiere al administrador y revisar el impacto sobre privacidad y contador; no hay herramienta automática de edición.

## Privacidad operativa

- No habilitar logs de cuerpos de solicitud, `x-room-code`, payloads ni observación de sesiones.
- El código es compartido, no representa a una persona. El navegador lo guarda solo en sessionStorage. Quien recibe el código accede al juego, por eso compartirlo únicamente con la familia.
- No garantizar anonimato frente al administrador de AWS ni contra correlación temporal del contador.
- Un participante de confianza puede equivocarse de nombre. La app no puede reconocerlo sin pedir identidad. La respuesta genérica a duplicados protege la privacidad pero no confirma “tu destinatario era el correcto”.

## Costos y borrado

La solución tiene costos por uso de Lambda, HTTP API, lecturas/escrituras DynamoDB, almacenamiento, backups y logs. No garantiza costo cero. Configurar presupuestos/alertas en la cuenta según el criterio de Mauri.

La tabla usa `DeletionPolicy: Retain` y `UpdateReplacePolicy: Retain`. `sam delete` elimina el stack pero deja la tabla y sus backups/datos retenidos según la configuración. Revisar y borrar manualmente los recursos retenidos cuando termine el juego y ya no se necesiten. No ejecutar borrados sin autorización del dueño.

## Verificaciones del repositorio vs AWS

Las pruebas unitarias/integración HTTP local no equivalen a una prueba real en AWS. El SDK se incluye con package-lock para no depender de la versión del runtime. El despliegue real y el ensayo sobre DynamoDB quedan a cargo de Mauri y su agente.
