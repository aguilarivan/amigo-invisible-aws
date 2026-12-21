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
const assets = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  try {
    if (path.startsWith("/api/")) {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 4096) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const result = await api({
        rawPath: path,
        requestContext: { http: { method: req.method } },
        headers: req.headers,
        body: Buffer.concat(chunks).toString(),
      });
      res.writeHead(result.statusCode, result.headers).end(result.body);
    } else if (assets[path] && ["GET", "HEAD"].includes(req.method)) {
      const [file, mime] = assets[path];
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
