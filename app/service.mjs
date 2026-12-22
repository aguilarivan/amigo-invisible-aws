import { timingSafeEqual, randomInt } from "node:crypto";
import { NAMES, MAX_CLUE_LENGTH } from "./config.mjs";

const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
const reply = (statusCode, body) => ({
  statusCode,
  headers,
  body: JSON.stringify(body),
});
export function isAuthorized(given, expected) {
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(given),
    b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function bodyOf(event) {
  const body = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : (event.body ?? "");
  if (Buffer.byteLength(body) > 4096) throw new Error("BODY_TOO_LARGE");
  return JSON.parse(body);
}

export function createApi({
  store,
  roomCode,
  names = NAMES,
  chooseOrder = () => randomInt(2) === 1,
  shuffleRead = () => randomInt(2) === 1,
}) {
  return async (event) => {
    const code = Object.entries(event.headers ?? {}).find(
      ([key]) => key.toLowerCase() === "x-room-code",
    )?.[1];
    if (!isAuthorized(code, roomCode))
      return reply(401, { error: "Código de familia incorrecto." });
    const method = event.requestContext?.http?.method ?? event.httpMethod;
    const path = event.rawPath ?? event.path;
    try {
      if (method === "GET" && path === "/api/status") {
        const status = await store.status();
        return reply(200, {
          ...status,
          names,
          unlocked: status.completed === names.length,
        });
      }
      if (method === "POST" && path === "/api/clues") {
        let input;
        try {
          input = bodyOf(event);
        } catch {
          return reply(400, { error: "No pudimos leer las pistas." });
        }
        if (
          !input ||
          typeof input !== "object" ||
          Array.isArray(input) ||
          Object.keys(input).some(
            (k) => !["recipient", "truth", "lie"].includes(k),
          )
        ) {
          return reply(400, {
            error: "Solo necesitamos el destinatario y las dos pistas.",
          });
        }
        const { recipient } = input;
        const truth = typeof input.truth === "string" ? input.truth.trim() : "";
        const lie = typeof input.lie === "string" ? input.lie.trim() : "";
        if (
          !names.includes(recipient) ||
          !truth ||
          !lie ||
          [...truth].length > MAX_CLUE_LENGTH ||
          [...lie].length > MAX_CLUE_LENGTH ||
          truth.toLocaleLowerCase("es") === lie.toLocaleLowerCase("es")
        ) {
          return reply(400, {
            error:
              "Elegí un destinatario y escribí dos pistas distintas de hasta 160 caracteres.",
          });
        }
        await store.submit(recipient, {
          options: chooseOrder() ? [lie, truth] : [truth, lie],
        });
        // Igual respuesta para destinatario nuevo o ya cargado. No devuelve su estado.
        return reply(202, { accepted: true });
      }
      if (method === "GET" && path === "/api/clues") {
        const status = await store.status();
        if (status.completed !== names.length)
          return reply(423, {
            error: "Las pistas se abren cuando todos hayan escrito.",
          });
        const clues = await store.all();
        if (names.some((name) => !clues[name]))
          throw new Error("Incomplete game");
        return reply(200, {
          clues: Object.fromEntries(
            names.map((name) => {
              const c = clues[name];
              return [
                name,
                {
                  options: shuffleRead()
                    ? [...c.options].reverse()
                    : [...c.options],
                },
              ];
            }),
          ),
        });
      }
      return reply(404, { error: "No encontramos esa página." });
    } catch {
      // No registrar cuerpos, código de familia, destinatarios ni pistas.
      return reply(503, {
        error: "No se pudo conectar. Probá de nuevo en unos segundos.",
      });
    }
  };
}
