# Verificación de esta entrega

## Completado

- `npm ci --prefix app` / instalación del SDK oficial y package-lock incluido.
- `npm test`: **15 pruebas aprobadas**. Se usa `--test-isolation=none` para obtener el resultado explícito de cada caso con Node.js 24 en este entorno.
- API: código familiar requerido, validación de datos, estado global sin estados individuales, bloqueo HTTP antes de 10/10, desbloqueo final y ausencia de una respuesta correcta.
- Duplicados: respuesta genérica igual, sin sobrescritura ni doble contador.
- Comandos DynamoDB: transacción condicionada, lecturas consistentes, paginación, conflicto reintentado y commit reconocido después de respuesta perdida. Son pruebas con cliente simulado, no DynamoDB real.
- HTTP local real: dos clientes usando la misma API comparten contador y solo leen las dos opciones al terminar. Almacenamiento de desarrollo en memoria.
- Frontend: respuestas lentas no reemplazan un formulario abierto después; intro con foco inicial y fondo inerte; lectura sin selección ni comprobación de respuesta. Son pruebas de lógica con DOM simulado.
- Plantilla YAML parseada; runtime Node.js 24, parámetro NoEcho y retención de tabla presentes.
- Revisión de código independiente: sin defectos Critical/Important pendientes tras corregir la carrera de navegación y el foco de la intro.
- Entrega AWS originalmente privada; Iván pidió hacer público el repositorio después. Sin archivos de credenciales/Sites ni datos reales.

## Pendiente para el agente de Mauri

- **No se ejecutaron `sam validate --lint` ni `sam build`**: SAM no estaba instalado; la instalación temporal de su herramienta se interrumpió durante la descarga de dependencias. No confundir el parseo YAML con una validación completa de CloudFormation/SAM.
- No se desplegó ni se accedió a la cuenta AWS de Mauri.
- Probar transacciones/concurrencia reales, permisos IAM y flujo completo en un GameId descartable de DynamoDB, según `DEPLOY.md`.
- Revisión visual real en celulares, zoom y teclado/lector de pantalla. La cobertura automatizada de lógica no acredita el diseño en todos los dispositivos.

El repositorio está preparado para que el siguiente agente ejecute esos pasos en el entorno AWS de destino. Las pruebas locales no son una promesa de despliegue ya verificado.

## Alternativa Cloudflare

- Repo público por pedido posterior de Iván; no contiene secretos reales.
- `npm test`: ahora 17 pruebas aprobadas, incluidas consultas SQLite reales del adaptador D1.
- `npm run cf:build`: compilación Worker y assets correcta, en modo dry-run sin publicar.
- Migración D1 local aplicada con Wrangler.
- Ensayo real en el runtime local oficial: 0/10, bloqueo a 9/10, duplicados sin incremento, apertura a 10/10 y únicamente dos opciones sin solución.
- Cuenta Cloudflare conectada mediante autorización de Iván, con permisos acotados a Workers/D1 (sin facturación).
- Plan **Free / USD 0** confirmado en su sesión Chrome, pantalla Workers plans → Current plan.
- Worker y base D1 remotos creados; migración remota aplicada.
- Ensayo remoto sobre GameId `ensayo-cloudflare`: bloqueo a 9/10, duplicados sin incremento y apertura a 10/10, sin soluciones ni autores.
- Partida real `familia-2026` separada del ensayo. URL: https://amigo-invisible-lab.aguilarivanx.workers.dev
- Código familiar guardado como secreto de Cloudflare, no en el repositorio. No se activó ningún plan pago ni se compró un dominio.

## Grupos UUID y correcciones de interfaz

- 26 pruebas aprobadas, incluidas separación de familia/trabajo, orden aleatorio y navegación de vuelta a los nombres.
- Prueba SQLite de datos anteriores a la migración 0002: al asignar public_id se preservan nombres, contador y pistas.
- Migración 0002 aplicada en D1 remoto y grupo familiar vinculado a un UUID, sin borrar pistas. Los enlaces productivos no se publican en el repo.
- Nombre corregido a Silvia por pedido explícito; se conserva cualquier pista del destinatario anterior.
- Interfaz final: Amigo invisible, estilo claro sencillo, notas solo al leer pistas, botón visible para volver y bloqueo explicado. Sin indicaciones de jugar en voz alta ni simultáneamente.
- El código de acceso anterior se conserva para el organizador. No se aplicó la rotación que requiere confirmación explícita; participantes usan enlaces UUID.
