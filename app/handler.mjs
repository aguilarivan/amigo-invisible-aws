import { createGroupsApi } from "./groups-service.mjs";
import { DynamoGroups } from "./dynamo-groups.mjs";
import { readFile } from "node:fs/promises";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { DynamoStore } from "./store.mjs";
import { createApi } from "./service.mjs";
import { NAMES } from "./config.mjs";

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const store = new DynamoStore(
  client,
  process.env.TABLE_NAME,
  process.env.GAME_ID,
  NAMES,
);
const groupsApi = createGroupsApi({
  groups: new DynamoGroups(client, process.env.TABLE_NAME),
  roomCode: process.env.ROOM_CODE,
});
const api = createApi({ store, roomCode: process.env.ROOM_CODE });
const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
]);
assets.set("/styles.css", ["styles.css", "text/css; charset=utf-8"]);
const cache = new Map();
export async function handler(event) {
  const path = event.rawPath ?? event.path;
  if (path?.startsWith("/api/"))
    return path.startsWith("/api/groups") ? groupsApi(event) : api(event);
  const method = event.requestContext?.http?.method ?? event.httpMethod;
  const asset = assets.get(/^\/g\/[0-9a-f-]{36}$/i.test(path) ? "/" : path);
  if (!asset || !["GET", "HEAD"].includes(method))
    return { statusCode: 404, body: "Página no encontrada" };
  if (!cache.has(asset[0]))
    cache.set(
      asset[0],
      await readFile(new URL(`./public/${asset[0]}`, import.meta.url), "utf8"),
    );
  return {
    statusCode: 200,
    headers: {
      "content-type": asset[1],
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy":
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    },
    body: method === "HEAD" ? "" : cache.get(asset[0]),
  };
}
