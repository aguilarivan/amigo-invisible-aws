# Guía para el próximo agente

## Actualización: varios grupos y diseño de notas

Iván pidió varios grupos (familia y trabajo), cada uno en `/g/UUID`, con datos aislados y orden de pistas aleatorio. Leer `docs/GROUPS.md`, que actualiza las reglas antiguas de grupo único y código familiar. El código ROOM_CODE es ahora privado del organizador; participantes entran por enlace UUID. La familia original conserva sus diez nombres y la grilla 5x2; otros grupos usan su propia lista y contador X/N. Iván cargará personalmente los nombres del trabajo. Iván rechazó el escritorio verde y la marca “Entre pistas”: el nombre es **Amigo invisible**, con estilo claro, simple y compacto. Mantener solo la presentación de notas al ver pistas y la intro cinematográfica. El botón **Volver a los nombres** debe ser muy visible. El bloqueo debe decir explícitamente que Ver pistas se habilita cuando todos carguen. No inventar lectura en voz alta, reuniones simultáneas ni revelaciones presenciales obligatorias.

## Leer primero

Leer `docs/HANDOFF.md` y `docs/DEPLOY.md` antes de desplegar o modificar el diseño. El dueño de la cuenta AWS es Mauri, hermano de Iván. Este repo no tiene credenciales ni despliegues AWS hechos.

## Reglas del producto (pedidos explícitos de Iván)

1. El sorteo ya se hizo afuera. No volver a sortear ni pedir las parejas.
2. No preguntar quién sos ni guardar el autor. Solo elegir a quien le regalás.
3. Los textos deben ser simples y directos, para gente grande. Evitar metáforas/confusión.
4. Mantener interfaz compacta, letras legibles y botones grandes; nombres en **5 filas de 2**.
5. Mantener la intro cinematográfica separada de la interfaz: avanza al tocar, se puede saltear y al final descubre la web. Respetar `prefers-reduced-motion`.
6. Para escribir: “Para que {nombre} intente adivinar quién sos”. Las pistas son sobre el autor, no sobre el destinatario.
7. Mostrar SOLO el contador global X/10. Nunca colores, marcas, botones desactivados, nombres de autores o una lista de quienes completaron.
8. **No servir pistas a los clientes hasta que estén las 10.** Debe comprobarlo la API, no solo el frontend.
9. Una verdad y una mentira, mezcladas. **No revelar cuál es cuál, no botón de comprobar, no selección de verdadera/falsa al jugar.** No almacenar un marcador de respuesta correcta.
10. Mantener la lista literal en `app/config.mjs`: Iván, Gia, Neri, Lucho, Mauri, Virgi, Cristian, Mili, Silivia, Pastel. “Silivia” refleja el último listado escrito; confirmar antes de corregirlo.

## Alternativa Cloudflare autorizada por Iván

Iván pidió además su propio laboratorio gratuito. Se agregó Workers + D1 en `cloudflare/` y `wrangler.jsonc`; leer `docs/CLOUDFLARE.md`. Mantener AWS disponible para Mauri. Para Cloudflare, usar plan Free, compilar con `npm run cf:build`, ejecutar migraciones y probar en un GameId de ensayo. No comprar dominio ni activar planes pagos. La API compartida conserva todas las reglas de privacidad. En D1 el contador se deriva de COUNT sobre destinatarios únicos, sin contador mutable.

## Ingeniería

- Node.js 24, AWS Lambda, DynamoDB, API Gateway HTTP API y AWS SAM. No introducir un servidor persistente ni otra base de datos sin necesidad.
- Fuente del frontend: `app/public/index.html` y `app/public/app.js`. Sin build.
- Fuente única de nombres: `app/config.mjs`; el cliente los recibe por `/api/status`.
- Código familiar compartido vía cabecera `x-room-code`, nunca en URLs o repo. `RoomCode` es `NoEcho`.
- No imprimir/persistir cuerpos HTTP, códigos, IPs, identidades, horarios de carga ni pares autor/destinatario. No habilitar acceso detallado de API Gateway sin revisar privacidad.
- Mantener la escritura transaccional de pista + contador y la condición de no sobrescritura. Duplicados deben recibir la misma respuesta de éxito genérica.
- Cambiar la familia en una partida iniciada requiere un **GameId nuevo**. No tocar la tabla productiva para probar.
- Ejecutar `npm ci --prefix app`, `npm test`, `sam validate --lint`, `sam build` antes de despliegue. Sin SAM disponible, informar qué no se verificó.
- Hacer una partida de ensayo en un GameId/stack distinto antes de usar datos familiares.
- El repo puede contener pruebas con datos ficticios, pero nunca credenciales, `samconfig.toml`, `.env`, pistas reales ni artefactos de despliegue.
- No modificar la demo vieja de Sites suponiendo que está conectada a AWS: es independiente.

## Alcance de privacidad

Juego de confianza con una clave familiar. No hay autenticación individual ni control “una carga por persona”; implementarlo sin identidad no es posible. El contador puede permitir correlaciones de actividad y el administrador AWS controla la infraestructura. No prometer anonimato absoluto. No añadir registros personales para resolver estos límites sin discutirlo con Iván.
