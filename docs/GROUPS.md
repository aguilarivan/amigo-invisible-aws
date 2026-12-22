# Varios grupos y enlaces privados

## Uso actual

- `/`: panel de organizador. El código privado (`ROOM_CODE`) permite listar y crear grupos.
- `/g/UUID`: enlace de un grupo. Se comparte únicamente con sus participantes; no pide el nombre de quien escribe ni código de organizador.
- Un grupo tiene título y entre 2 y 40 nombres distintos. Familia conserva los diez nombres originales. Cada grupo tiene su propio contador y bloqueo hasta completar todos sus destinatarios.
- Los participantes no pueden listar otros grupos. Quien tenga un enlace de grupo puede leerlo (cuando se desbloquee) y cargar pistas: es un **enlace privado de acceso**, no autenticación individual.
- Crear un grupo no hace el sorteo. Hay que haber sorteado fuera de la web.
- No se guarda autor ni un marcador de verdad/falso. Los textos se mezclan al escribir, al entregarlos por la API y cada vez que se abre una nota. Aleatorio puede coincidir con el orden anterior.

## Código de organizador

Antes, `ROOM_CODE` era compartido por la familia. Con varios grupos es una clave **solo del organizador**: si ya se compartió con participantes, conviene cambiarlo con autorización explícita de Iván. Mientras tanto se conserva el código actual y no debe compartirse con participantes nuevos. Compartir los enlaces UUID de cada grupo por separado. El código no está en el repo. El panel usa sessionStorage; no se guarda identidad de autor.

No hay directorio público ni índice de grupos. Los UUID productivos no deben agregarse al README, analytics ni ejemplos públicos. Se mantiene Referrer-Policy: no-referrer y observabilidad desactivada. Los administradores de la infraestructura siguen pudiendo acceder a los datos.

## API

| Ruta | Autorización | Resultado |
| --- | --- | --- |
| GET `/api/groups` | `x-room-code` de organizador | IDs, títulos y cantidad de integrantes; no estados individuales |
| POST `/api/groups` | `x-room-code` de organizador | `{title,names}`; devuelve `{id,title,total,path}` |
| GET `/api/groups/UUID/status` | Conocer UUID del enlace | Título, todos los nombres, contador agregado y unlocked |
| POST `/api/groups/UUID/clues` | Conocer UUID del enlace | `{recipient,truth,lie}`; misma respuesta genérica para duplicados |
| GET `/api/groups/UUID/clues` | Conocer UUID del enlace | 423 hasta completar el grupo; después, solo dos opciones por destinatario |

Las rutas antiguas `/api/status` y `/api/clues` se mantienen para compatibilidad con la partida anterior, protegidas por el código de organizador. El frontend nuevo usa exclusivamente rutas de grupo.

## Cloudflare D1

La migración `0002_groups.sql` agrega `title` y `public_id` a `games`; conserva `game_id`, la lista y todas las pistas. `public_id` tiene índice único. Los grupos nuevos usan el UUID tanto en public_id como en game_id. Un grupo anterior puede recibir un public_id y conservar su game_id y datos intactos.

`D1Groups` obtiene la configuración por UUID y entrega `D1Store` con el game_id interno. No mezclar game_id/public_id ni dar un UUID público al GameId de ensayo. El contador usa COUNT por game_id.

## AWS

`DynamoGroups` guarda el directorio en PK=`GROUPS`, SK=`UUID`, y crea en la misma transacción el STATE de PK=`GAME#UUID`. Las pistas y contador usan `DynamoStore`. No requiere tabla extra ni Scan. AWS no está desplegado aquí: mantener el ensayo previo de `DEPLOY.md`.

## Prueba local con datos ficticios

```sh
MOCK_DATA=1 PORT=3018 npm run dev
```

- Familia completa: `http://127.0.0.1:3018/g/11111111-1111-4111-8111-111111111111`
- Trabajo de ejemplo, bloqueado a 3/6: `http://127.0.0.1:3018/g/22222222-2222-4222-8222-222222222222`
- Panel: `http://127.0.0.1:3018/`, código local `familia-local-2026`.

Los nombres del trabajo local son ficticios. El grupo real del trabajo lo carga Iván desde “Crear otro grupo”. Estos UUID fijos son solo fixtures locales; los reales se generan en el servidor con randomUUID().

El servidor local conserva datos en memoria; reiniciarlo borra esos datos de prueba. MOCK_DATA no modifica bases remotas.
