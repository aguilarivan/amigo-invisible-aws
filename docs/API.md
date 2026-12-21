# API y privacidad

Todas las rutas `/api/*` requieren `x-room-code: CODIGO_FAMILIAR`. La página estática puede cargar sin código; los datos no. Sin CORS; web y API comparten origen. Respuestas API con `Cache-Control: no-store`.

## GET /api/status

```json
{"completed":3,"total":10,"names":["Iván","Gia","Neri","Lucho","Mauri","Virgi","Cristian","Mili","Silivia","Pastel"],"unlocked":false}
```

La lista es siempre la familia completa y en el mismo orden. No hay estados individuales, pistas, autores, fechas ni destinatarios completados.

## POST /api/clues

```json
{"recipient":"Gia","truth":"Me gusta cocinar","lie":"Nunca como postre"}
```

Solo acepta esas tres propiedades. Destinatario de la lista, strings no vacíos, distintos (ignorando mayúsculas) y máximo 160 caracteres Unicode. El cliente usa `maxlength=160` del navegador, que puede ser algo más estricto con emojis.

El servidor mezcla los textos y descarta sus etiquetas antes de persistir. No guarda quién escribió, orden de recepción ni verdad/falso. El payload no se registra.

Respuesta para un destinatario nuevo y para uno ya existente:

```json
{"accepted":true}
```

HTTP 202 en ambos casos. Un duplicado no cambia ni las pistas ni el contador. Tampoco informa al cliente que fue un duplicado. Esto es deliberado para no crear un endpoint que revele “ya completado”. No es prueba de que la persona respetó el sorteo; depende de la confianza familiar.

## GET /api/clues

Antes de 10/10: HTTP 423 con mensaje genérico, sin contenido de pistas.

Después de 10/10:

```json
{"clues":{"Gia":{"options":["Nunca como postre","Me gusta cocinar"]}}}
```

La respuesta real incluye los diez destinatarios. Cada uno contiene únicamente dos textos ya mezclados; el orden no indica verdad/falso. No hay respuesta correcta, autor ni fecha.

**No existe `/api/reveal`, `/api/answer`, estado por persona ni búsqueda de pistas antes del desbloqueo.**

## Errores

- 400: cuerpo inválido o datos fuera de las reglas.
- 401: falta el código familiar o es incorrecto.
- 404: ruta inexistente, incluidas rutas de respuestas/estado individual.
- 423: juego aún bloqueado.
- 503: almacenamiento temporalmente indisponible o configuración inconsistente. Sin detalles internos.

## Tabla DynamoDB

| PK | SK | Atributos |
| --- | --- | --- |
| `GAME#familia-2026` | `STATE` | `completed`, `roster` (lista JSON para comprobar configuración) |
| `GAME#familia-2026` | `CLUE#Gia` | `options: [string,string]` |

La transacción contiene Put condicional de pista + Update condicional del contador. Reintentos de conflicto usan espera breve y finita; si el cliente recibió un timeout puede volver a enviar sin duplicar el contador. Lecturas consistentes del contador; no se leen ni devuelven pistas antes del desbloqueo. La tabla no tiene streams, TTL, campos de autor ni timestamps de aplicación.
