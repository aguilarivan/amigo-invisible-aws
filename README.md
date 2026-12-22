# Amigo invisible — AWS y Cloudflare serverless

Web familiar en español argentino, con introducción animada y una pantalla compacta. El sorteo **ya está hecho**: cada persona elige a quien le tocó y deja dos pistas sobre sí misma, una verdadera y una falsa, sin identificarse.

**Para el agente de Mauri: empezar por [AGENTS.md](AGENTS.md) y [docs/HANDOFF.md](docs/HANDOFF.md).**

## Opción gratuita para el laboratorio de Iván

También incluye una alternativa **Cloudflare Workers + D1** en `cloudflare/`, con la misma web. Leer [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) para probar, conectar la cuenta Free y publicar sin comprar un dominio. La versión AWS de Mauri sigue disponible.

## Varios grupos: familia, trabajo y amigos

Cada grupo tiene enlace `/g/UUID`, nombres y contador independientes. El organizador crea grupos desde `/`; los invitados usan únicamente su enlace. La interfaz nueva usa notas de papel y mezcla las pistas cada vez que se abren. Ver [docs/GROUPS.md](docs/GROUPS.md).

## Lo que hace

- 10 personas: Iván, Gia, Neri, Lucho, Mauri, Virgi, Cristian, Mili, Silivia y Pastel.
- Nombres en cinco filas de dos, con botones grandes.
- No pide el nombre de quien escribe ni guarda las parejas del sorteo.
- Muestra solo el contador general X/10. No marca quién completó.
- No entrega ninguna pista al navegador antes de 10/10, ni llamando directamente a la API.
- Mezcla las dos pistas al guardarlas. **No guarda cuál es verdadera y no existe una función de revelar/comprobar la respuesta.**
- Sincroniza celulares consultando el contador cada 8 segundos.

## Arquitectura

```text
Navegadores de la familia
        │ HTTPS (mismo origen)
API Gateway HTTP API
        │
AWS Lambda (Node.js 24)
   ├─ sirve HTML + JavaScript
   └─ API con código familiar compartido
        │
DynamoDB (pago por uso)
   ├─ contador general
   └─ dos pistas mezcladas por destinatario
```

No necesita servidores, S3, base de datos externa, React ni compilación del frontend. `template.yaml` crea los recursos con AWS SAM. La web y la API usan la misma URL, sin configurar CORS.

## Probar sin AWS

Requisito: Node.js 24 o posterior.

```sh
npm ci --prefix app
npm test
npm run dev
```

Abrir `http://127.0.0.1:3000`. Código local por defecto: **familia-local-2026**. Es solo una contraseña de prueba publicada, nunca usarla en producción. Para cambiarla, definir `ROOM_CODE` en el entorno antes de iniciar. El desarrollo usa memoria: al reiniciar se vacía la partida local. No confundirlo con el almacenamiento real de DynamoDB.

## Desplegar en la cuenta AWS de Mauri

Requisitos: AWS CLI autenticada en la cuenta/región correctas y AWS SAM CLI actualizado con soporte para Node.js 24. La cuenta debe permitir crear los recursos de `template.yaml` y el bucket de artefactos que SAM administra.

1. Clonar el repo e instalar dependencias:

   ```sh
   npm ci --prefix app
   npm test
   sam validate --lint
   sam build
   ```

2. Verificar la cuenta de destino y desplegar:

   ```sh
   aws sts get-caller-identity
   sam deploy --guided
   ```

   Usar un nombre de stack como `amigo-invisible-familia`, elegir región y completar:

   - `GameId`: `familia-2026` (o un identificador nuevo por partida).
   - `RoomCode`: código secreto compartido por la familia, de 12 a 128 caracteres, usando letras ASCII, números, guion o guion bajo. No incluir nombres individuales ni usar el código de prueba.
   - Permitir la creación del rol IAM de la función.
   - SAM advierte que los endpoints no tienen autorización IAM: es intencional para navegadores; la API valida el código familiar.
   - **No guardar los argumentos del despliegue en el archivo de configuración** para evitar persistir el código secreto. `samconfig.toml` está ignorado de todos modos. En despliegues siguientes, volver a proporcionar los parámetros por el flujo seguro que use Mauri.

3. Tomar `WebsiteUrl` de los outputs del stack. Compartir esa URL con la familia y el código por separado. No hay que modificar URLs en el frontend.
4. Seguir [docs/DEPLOY.md](docs/DEPLOY.md) para probar una partida de ensayo completa antes de usarla de verdad.

**Este repositorio está preparado para desplegar, pero no se ha desplegado en AWS desde esta sesión.** La web anterior alojada en Sites es una demo separada que guarda datos en un navegador; no se sincroniza con este backend y no se migran sus pistas.

## Privacidad y límites importantes

El código de familia es común a todos: no identifica al autor. Se conserva solo en `sessionStorage` del navegador. No hay cuentas personales, analítica, cookies de terceros ni logs de cuerpos de petición.

Es un juego **basado en confianza familiar**, como pidió Iván. No se puede impedir elegir el nombre propio, enviar por otra persona o llenar varios destinatarios sin pedir identidad. Las escrituras son inmutables y las repetidas devuelven la misma respuesta genérica; no existe un endpoint de estado por destinatario.

El contador X/10 es un dato agregado visible y puede dar pistas de actividad por correlación temporal; no promete anonimato frente a alguien que conoce los movimientos de los demás. Quien administra AWS también puede acceder al almacenamiento y a la infraestructura. No activar logs de cuerpos, cabeceras sensibles ni herramientas que graben sesiones.

Las dos pistas llegan como verdad/mentira al backend para mezclarse, pero se persisten solo como `options: [texto, texto]`, sin indicador de cuál era verdadera. Los participantes pueden discutir cuál creen que es cierta, pero la aplicación no lo revela ni pide elegirla.

Los recursos generan cargos de AWS según uso. La tabla tiene recuperación a un punto en el tiempo y **se conserva al borrar el stack**, para evitar perder pistas por accidente; su borrado definitivo es una operación manual del administrador.

## Documentación

- [AGENTS.md](AGENTS.md): reglas que el próximo agente debe conservar.
- [docs/HANDOFF.md](docs/HANDOFF.md): contexto, decisiones y mapa del código.
- [docs/API.md](docs/API.md): contrato de endpoints y modelo de datos.
- [docs/DEPLOY.md](docs/DEPLOY.md): despliegue, ensayo, costos y recuperación.
- [docs/VERIFICATION.md](docs/VERIFICATION.md): verificaciones realizadas y pendientes concretos.

Referencias oficiales usadas: [AWS SAM Function](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-resource-function.html), [runtimes Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html), [transacciones DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html).
