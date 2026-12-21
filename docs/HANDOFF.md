# Handoff para Mauri y su agente

## Objetivo y estado

Iván armó un amigo invisible familiar. Ya sortearon los regalos. Quiere una web bonita y muy simple para que cada persona deje dos pistas anónimas **sobre sí misma** para quien le tocó. El destinatario intenta adivinar quién le regala.

Mauri pidió **AWS Lambda + DynamoDB, serverless**, alojado en su cuenta AWS. Este repositorio prepara esa versión completa; no incluye credenciales ni crea recursos en su cuenta automáticamente.

## Recorrido

1. Entrar con el mismo código de familia que usan todos. Esto no pide identidad personal.
2. Intro oscura a pantalla completa: “Vamos a jugar al amigo invisible”, “Una verdad y una mentira”, “Elegí a quien te tocó”. Al tocar avanza. Se abre como un telón al terminar.
3. Pantalla clara: contador agregado X/10, “Escribir pistas”, “Ver pistas” bloqueado y los diez nombres en cinco filas de dos.
4. Elegir al destinatario del sorteo (no a uno mismo). Escribir una verdad y una mentira sobre el autor. No se pide su nombre.
5. Guardar. Se envían a la API, se mezclan y se guardan únicamente como dos opciones, sin identificar cuál es la verdadera.
6. La API entrega las opciones recién cuando hay diez destinatarios distintos con pistas. El cliente consulta estado cada 8 segundos.
7. Al leer, solo se ven “Pista 1” y “Pista 2”. Nadie elige una “correcta” en la app y no existe respuesta/revelación digital. Adivinan en voz alta.

## Cambios que pidió Iván durante la conversación

- Quitó las frases como “alguien tiene un secreto”: no se entendían. Mantener textos literales.
- Quitó la identificación del autor: la privacidad es central.
- Pidió que ningún nombre indique si ya tiene pistas. Solo un contador global.
- Pidió bloquear todas las lecturas hasta completar 10/10.
- Aclaró al final que **no se debe saber cuál es verdadera ni cuál es falsa**. Se eliminó toda función de elegir/comprobar/revelar.
- Corrigió el listado: solo un Neri, e incorporó Cristian y Mili. El último listado tiene “silivia”; el repo respeta “Silivia”.
- Quiere pantallas compactas; no convertir la app en un sitio con secciones y scroll largo. Con zoom grande o teclado móvil se permite desplazamiento para no recortar controles.

## Mapa del repositorio

| Archivo | Responsabilidad |
| --- | --- |
| `template.yaml` | API Gateway, Lambda ARM64 Node.js 24, tabla DynamoDB y logs con retención |
| `app/handler.mjs` | Entrada Lambda y entrega de HTML/JS, headers de seguridad |
| `app/service.mjs` | Autorización compartida, validación y contrato HTTP; no guarda verdad/falso |
| `app/store.mjs` | Transacción DynamoDB y lecturas consistentes |
| `app/config.mjs` | Diez nombres y longitud máxima de pista |
| `app/public/index.html` | Estructura, CSS responsive e intro animada |
| `app/public/app.js` | Pantallas, envío, login compartido y polling |
| `app/memory-store.mjs` | Almacenamiento de ensayo solo para local/tests |
| `scripts/dev.mjs` | Servidor local sin AWS ni datos persistentes |
| `test/` | Reglas API, privacidad, validación y forma de comandos DynamoDB |

## Invariantes de almacenamiento

Cada partida tiene un PK `GAME#{GameId}`. Un item `STATE` guarda el contador; cada destinatario tiene un `CLUE#{nombre}` con solo un array `options` de dos strings. El alta del item y el incremento se hacen en una misma transacción. La condición `attribute_not_exists(PK)` evita dobles cargas para ese destinatario. No se sobreescriben pistas.

Una carga repetida tiene respuesta idéntica `202 {accepted:true}`. Esto oculta el motivo, pero no promete evitar toda inferencia: alguien que observe el contador antes/después o abuse del flujo todavía puede deducir actividad. El diseño sigue basado en confianza, sin cuentas individuales.

El campo `roster` de `STATE` detecta cambios de nombres en una partida existente; usar `GameId` nuevo si cambia el listado. No hay endpoint de reset ni administrativo público.

## Qué está verificado y qué falta en AWS

Hay pruebas automatizadas de reglas y comandos. La plantilla puede validarse sin una cuenta con SAM/cfn-lint. No afirmar que se probó contra DynamoDB real ni que AWS ya está desplegado. El siguiente agente debe ejecutar el ensayo completo descrito en DEPLOY antes de pasar a producción.

La demo anterior en Sites usa navegador local y no está conectada a este repositorio. No copiar claves de su `.openai` ni su `.git`: se generó este repo limpio a partir del HTML, sin esos metadatos. No importar pistas de demo como datos familiares.
