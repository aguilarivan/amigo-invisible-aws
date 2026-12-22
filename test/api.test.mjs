import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../app/service.mjs";
import { MemoryStore } from "../app/memory-store.mjs";
import { NAMES } from "../app/config.mjs";
const roomCode = "solo-pruebas-2026";
function setup() {
  const store = new MemoryStore(NAMES);
  const api = createApi({
    store,
    roomCode,
    shuffleRead: () => false,
    chooseOrder: () => true,
  });
  const request = async (method, path, body, code = roomCode) => {
    const result = await api({
      rawPath: path,
      requestContext: { http: { method } },
      headers: { "X-Room-Code": code },
      ...(body !== undefined
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    });
    return { ...result, json: JSON.parse(result.body) };
  };
  const submit = (name) =>
    request("POST", "/api/clues", {
      recipient: name,
      truth: "Me gusta cocinar",
      lie: "Nunca como postre",
    });
  return { store, request, submit };
}
test("autenticación compartida sin pedir identidad personal", async () => {
  const { request } = setup();
  assert.equal(
    (await request("GET", "/api/status", undefined, "")).statusCode,
    401,
  );
  assert.equal(
    (await request("GET", "/api/status", undefined, "incorrecto")).statusCode,
    401,
  );
  const r = await request("GET", "/api/status");
  assert.deepEqual(Object.keys(r.json).sort(), [
    "completed",
    "names",
    "total",
    "unlocked",
  ]);
  assert.equal(r.json.total, 10);
  assert.equal(r.json.names.filter((n) => n === "Neri").length, 1);
});
test("antes de 10/10 la API no expone pistas ni estado por persona", async () => {
  const { request, submit } = setup();
  await Promise.all(NAMES.slice(0, 9).map(submit));
  const status = await request("GET", "/api/status");
  assert.equal(status.json.completed, 9);
  assert.equal(status.json.unlocked, false);
  const clues = await request("GET", "/api/clues");
  assert.equal(clues.statusCode, 423);
  assert(!clues.body.includes("cocinar"));
  assert.equal((await request("GET", "/api/clues/Iván")).statusCode, 404);
});
test("a 10/10 entrega solamente las pistas mezcladas, nunca la solución", async () => {
  const { request, submit, store } = setup();
  await Promise.all(NAMES.map(submit));
  assert.equal((await request("GET", "/api/status")).json.unlocked, true);
  const clues = await request("GET", "/api/clues");
  assert.equal(clues.statusCode, 200);
  assert.deepEqual(clues.json.clues["Iván"], {
    options: ["Nunca como postre", "Me gusta cocinar"],
  });
  for (const c of Object.values(await store.all()))
    assert.deepEqual(Object.keys(c), ["options"]);
  assert.equal(
    (await request("POST", "/api/reveal", { recipient: "Iván", choice: 0 }))
      .statusCode,
    404,
  );
});
test("reintentos/duplicados no cambian pistas ni contador y reciben la misma respuesta", async () => {
  const { request, submit, store } = setup();
  const first = await submit("Iván");
  const duplicate = await request("POST", "/api/clues", {
    recipient: "Iván",
    truth: "Otra cosa",
    lie: "Otro invento",
  });
  assert.equal(first.statusCode, 202);
  assert.equal(first.body, duplicate.body);
  assert.equal((await store.status()).completed, 1);
  assert.deepEqual((await store.all())["Iván"].options, [
    "Nunca como postre",
    "Me gusta cocinar",
  ]);
});
test("validación de nombres, contenido, tamaño y datos de autor no solicitados", async () => {
  const { request, submit } = setup();
  const good = {
    recipient: "Iván",
    truth: "Me gusta cocinar",
    lie: "Nunca como postre",
  };
  for (const body of [
    null,
    [],
    "{",
    { ...good, author: "Gia" },
    { ...good, recipient: "Neri 2" },
    { ...good, truth: "  " },
    { ...good, lie: "ME GUSTA COCINAR" },
    { ...good, truth: "x".repeat(161) },
  ]) {
    assert.equal((await request("POST", "/api/clues", body)).statusCode, 400);
  }
  assert.equal((await submit("Silivia")).statusCode, 202);
});
test("no filtra datos al fallar el almacenamiento y no permite cachear la API", async () => {
  const api = createApi({
    roomCode,
    store: {
      status() {
        throw new Error("pista-secreta");
      },
    },
  });
  const result = await api({
    headers: { "x-room-code": roomCode },
    rawPath: "/api/status",
    requestContext: { http: { method: "GET" } },
  });
  assert.equal(result.statusCode, 503);
  assert(!result.body.includes("pista-secreta"));
  assert.equal(result.headers["cache-control"], "no-store");
});
test("el orden de lectura puede cambiar sin alterar las pistas almacenadas", async () => {
  const store = new MemoryStore(NAMES);
  for (const name of NAMES) await store.submit(name, { options: ["A", "B"] });
  let reverse = false;
  const api = createApi({ store, roomCode, shuffleRead: () => reverse });
  const event = {
    rawPath: "/api/clues",
    requestContext: { http: { method: "GET" } },
    headers: { "x-room-code": roomCode },
  };
  const first = JSON.parse((await api(event)).body).clues["Iván"].options;
  reverse = true;
  const second = JSON.parse((await api(event)).body).clues["Iván"].options;
  assert.deepEqual(first, ["A", "B"]);
  assert.deepEqual(second, ["B", "A"]);
  assert.deepEqual((await store.all())["Iván"].options, ["A", "B"]);
});
