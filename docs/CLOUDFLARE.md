# Tu laboratorio gratuito: Cloudflare Workers + D1

Esta alternativa conserva exactamente la misma web y API. AWS sigue disponible para Mauri; Cloudflare permite publicar el proyecto en tu propia cuenta con una dirección `workers.dev`, sin comprar un dominio para empezar.

## Proyecto ya publicado para Iván

URL: https://amigo-invisible-lab.aguilarivanx.workers.dev

Plan Free verificado en su Chrome. La configuración actual contiene el ID público de su base D1; el código familiar está guardado como secreto remoto y se entrega por separado. Para desplegar en **otra cuenta**, reemplazar `database_id` por el de una base propia antes de aplicar migraciones remotas. La partida real es `familia-2026`; los datos ficticios están en `ensayo-cloudflare`.

## Requisitos

- Cuenta de Cloudflare, plan Workers **Free**. No activar Workers Paid, recursos R2 ni otros servicios pagos para este proyecto.
- Node.js 24+, `npm ci` en la raíz y `npm ci --prefix app` para ejecutar la suite completa de pruebas (incluye AWS).
- Wrangler queda fijado por `package-lock.json`.

## Primero, probar local

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run cf:migrate:local
npm run cf:dev
```

Usar el código local de `.dev.vars.example`, exclusivamente de prueba. La base D1 local persiste en `.wrangler/`, ignorada por Git. No comparte datos con producción. El frontend es el mismo de `app/public/` y el backend reutiliza las reglas de `app/service.mjs`.

```sh
npm test
npm run cf:build
```

`cf:build` es una compilación de prueba: no publica recursos. Las pruebas D1 usan SQLite real para comprobar SQL, contador, duplicados y bloqueo de pistas. El ensayo remoto sigue siendo necesario antes de la partida real.

## Conectar tu cuenta y publicar

```sh
npx wrangler login --device --scopes account:read user:read workers:write workers_scripts:write d1:write
npx wrangler whoami
```

El inicio de sesión abre Cloudflare para que autorices la herramienta oficial. No pegar tokens en el chat ni guardarlos en el repo. Si el navegador no puede abrirse automáticamente, usar el enlace que muestra Wrangler y completar su autorización. Si aparecen varias cuentas, seleccionar la tuya mediante `account_id` en `wrangler.jsonc` antes de crear recursos.

1. Verificar en el panel que la cuenta usa Workers Free.
2. Crear D1:

   ```sh
   npx wrangler d1 create amigo-invisible-lab
   ```

   Copiar el `database_id` que devuelve a la entrada `d1_databases` de `wrangler.jsonc`. El identificador de base no es una contraseña. No copiar credenciales de AWS ni de la demo Sites.

3. Aplicar migraciones en esa base remota:

   ```sh
   npm run cf:migrate:remote
   ```

4. Cargar un código familiar secreto con el prompt de Wrangler:

   ```sh
   npx wrangler secret put ROOM_CODE
   ```

   Si Wrangler pregunta por crear el Worker antes de cargar el secreto, hacerlo solo en la cuenta Free verificada. Compartir el código con la familia por separado de la URL.

5. Publicar:

   ```sh
   npm run cf:deploy
   ```

   Tomar la dirección HTTPS `workers.dev` que devuelve. Confirmar 0/10, ejecutar el ensayo de `DEPLOY.md` en un `GAME_ID` descartable y luego elegir el GameId real antes de invitar a la familia. Datos de AWS, Sites y Cloudflare son independientes; no se migran solos.

## Cómo se guarda y desbloquea

`cloudflare/store.mjs` usa D1 con dos tablas: `games` (GameId/lista) y `clues` (GameId/destinatario/opciones mezcladas). La clave primaria compuesta impide duplicados. El contador usa `COUNT(*)`, por lo que no puede desfasarse por un incremento repetido. El alta de partida y la pista se escriben en un batch transaccional. La lectura comienza en el primario mediante una sesión D1 para que el desbloqueo no dependa de una réplica atrasada.

No existe autor ni etiqueta verdadera/falsa en la base. La API bloquea las lecturas antes de 10/10. Las respuestas a envíos repetidos son genéricas e idénticas a las nuevas.

## Mantenerlo gratis

- Permanecer en Workers Free y D1 Free. Revisar límites vigentes antes de habilitar nuevos servicios.
- Esta configuración no habilita observabilidad persistente, planes pagos, cron jobs ni recursos de cómputo permanentes.
- El contador se consulta cada 8 segundos solo con la pestaña visible. Cerrar pestañas sin uso.
- La cuota gratuita de Workers es compartida por todos tus proyectos; D1 también tiene cuotas compartidas. Al alcanzar límites gratuitos puede dejar de responder hasta el reinicio de cuota. No activar un plan pago automáticamente para resolverlo.
- Dominio propio es opcional y se paga por separado. El hosting gratuito usa `workers.dev`.

## Después: dominio y más proyectos

Cuando exista un dominio tuyo en una zona activa de Cloudflare, se puede conectar un subdominio como `amigo.tudominio.com` al Worker con HTTPS. No hace falta comprar otro dominio por cada proyecto. No cambiar registros existentes sin comprobar qué servicios usan.

Para cada proyecto nuevo: repo o carpeta independiente, nombre de Worker distinto, su propia configuración y, si corresponde, su base de datos. Compartir solo utilidades de despliegue; no claves ni datos de partidas.

Referencias oficiales: [límites Workers](https://developers.cloudflare.com/workers/platform/limits/), [precios D1](https://developers.cloudflare.com/d1/platform/pricing/), [dominio propio](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
