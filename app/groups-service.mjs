import { randomUUID } from "node:crypto";
import { createApi, isAuthorized } from "./service.mjs";
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reply = (statusCode, body) => ({
  statusCode,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  },
  body: JSON.stringify(body),
});
export function createGroupsApi({ groups, roomCode }) {
  return async (event) => {
    const path = event.rawPath ?? event.path;
    const method = event.requestContext?.http?.method ?? event.httpMethod;
    try {
      if (path === "/api/groups") {
        const code = Object.entries(event.headers ?? {}).find(
          ([k]) => k.toLowerCase() === "x-room-code",
        )?.[1];
        if (!isAuthorized(code, roomCode))
          return reply(401, { error: "Código de organizador incorrecto." });
        if (method === "GET")
          return reply(200, {
            groups: (await groups.list()).map((g) => ({
              id: g.id,
              title: g.title,
              total: g.names.length,
            })),
          });
        if (method === "POST") {
          let data;
          try {
            const raw = event.isBase64Encoded
              ? Buffer.from(event.body ?? "", "base64").toString()
              : (event.body ?? "");
            if (Buffer.byteLength(raw) > 8192) throw Error();
            data = JSON.parse(raw);
          } catch {
            return reply(400, { error: "Revisá los datos del grupo." });
          }
          const title =
            typeof data?.title === "string" ? data.title.trim() : "";
          const names = Array.isArray(data?.names)
            ? data.names.map((n) => (typeof n === "string" ? n.trim() : ""))
            : [];
          if (
            !title ||
            title.length > 60 ||
            names.length < 2 ||
            names.length > 40 ||
            names.some((n) => !n || n.length > 40) ||
            new Set(names.map((n) => n.toLocaleLowerCase("es"))).size !==
              names.length
          )
            return reply(400, {
              error: "Escribí un título y entre 2 y 40 nombres distintos.",
            });
          const group = { id: randomUUID(), title, names };
          await groups.create(group);
          return reply(201, {
            id: group.id,
            title,
            path: "/g/" + group.id,
            total: names.length,
          });
        }
        return reply(404, { error: "Página no encontrada." });
      }
      const match = path?.match(/^\/api\/groups\/([^/]+)\/(status|clues)$/);
      if (!match || !uuid.test(match[1]))
        return reply(404, { error: "No encontramos ese grupo." });
      const group = await groups.get(match[1]);
      if (!group) return reply(404, { error: "No encontramos ese grupo." });
      // El UUID funciona como enlace privado. No existe directorio público ni autor.
      const api = createApi({
        store: await groups.store(group),
        roomCode: group.id,
        names: group.names,
      });
      const result = await api({
        ...event,
        rawPath: "/api/" + match[2],
        headers: { "x-room-code": group.id },
      });
      if (
        method === "GET" &&
        match[2] === "status" &&
        result.statusCode === 200
      ) {
        const body = JSON.parse(result.body);
        result.body = JSON.stringify({
          ...body,
          id: group.id,
          title: group.title,
        });
      }
      return result;
    } catch {
      return reply(503, {
        error: "No se pudo conectar. Probá otra vez en unos segundos.",
      });
    }
  };
}
