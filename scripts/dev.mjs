import { MemoryGroups } from "../app/memory-groups.mjs";
import { createGroupsApi } from "../app/groups-service.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createApi } from "../app/service.mjs";
import { NAMES } from "../app/config.mjs";
import { MemoryStore } from "../app/memory-store.mjs";
const port = Number(process.env.PORT || 3000);
const api = createApi({
  store: new MemoryStore(NAMES),
  roomCode: process.env.ROOM_CODE || "familia-local-2026",
});
const groups = new MemoryGroups();
if (process.env.MOCK_DATA === "1") {
  const samples = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Familia",
      names: [...NAMES],
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      title: "Trabajo · demo",
      names: ["Ana", "Bruno", "Carla", "Diego", "Elena", "Fran"],
    },
  ];
  for (const group of samples) {
    await groups.create(group);
    const store = await groups.store(group);
    const count = group.title === "Familia" ? group.names.length : 3;
    for (const [i, name] of group.names.slice(0, count).entries())
      await store.submit(name, {
        options:
          i % 2
            ? ["Una vez te pedí la clave del Wi-Fi.", "Nunca como postre."]
            : [
                "Siempre me quedo a la sobremesa.",
                "Me levanto a las seis los domingos.",
              ],
      });
  }
}
const groupsApi = createGroupsApi({
  groups,
  roomCode: process.env.ROOM_CODE || "familia-local-2026",
});
const assets = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
};
assets["/styles.css"] = ["styles.css", "text/css; charset=utf-8"];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  try {
    if (path.startsWith("/api/")) {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 8192) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const result = await (path.startsWith("/api/groups") ? groupsApi : api)({
        rawPath: path,
        requestContext: { http: { method: req.method } },
        headers: req.headers,
        body: Buffer.concat(chunks).toString(),
      });
      res.writeHead(result.statusCode, result.headers).end(result.body);
    } else if (
      (assets[path] || /^\/g\/[0-9a-f-]{36}$/i.test(path)) &&
      ["GET", "HEAD"].includes(req.method)
    ) {
      const [file, mime] = assets[path] ?? assets["/"];
      const body = await readFile(
        new URL(`../app/public/${file}`, import.meta.url),
      );
      res
        .writeHead(200, {
          "content-type": mime,
          "cache-control": "no-store",
          "referrer-policy": "no-referrer",
        })
        .end(req.method === "HEAD" ? "" : body);
    } else res.writeHead(404).end("Página no encontrada");
  } catch {
    res.writeHead(503).end("No se pudo conectar");
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log(
    `Vista local: http://127.0.0.1:${server.address().port}\nDatos en memoria: reiniciar borra esta partida de prueba. Código local: ROOM_CODE o el indicado en README.`,
  ),
);
