import test from "node:test";
import assert from "node:assert/strict";
import { createGroupsApi } from "../app/groups-service.mjs";
import { MemoryGroups } from "../app/memory-groups.mjs";
function setup() {
  const groups = new MemoryGroups();
  const api = createGroupsApi({ groups, roomCode: "organizer-test" });
  const call = async (method, path, body, auth = false) => {
    const r = await api({
      rawPath: path,
      requestContext: { http: { method } },
      headers: auth ? { "x-room-code": "organizer-test" } : {},
      body: JSON.stringify(body),
    });
    return { ...r, json: JSON.parse(r.body) };
  };
  return { groups, call };
}
test("grupos: crear/listar requiere organizador, UUID en enlace y sin directorio público", async () => {
  const { call } = setup();
  assert.equal((await call("GET", "/api/groups")).statusCode, 401);
  const created = await call(
    "POST",
    "/api/groups",
    { title: "Familia", names: ["Iván", "Gia"] },
    true,
  );
  assert.equal(created.statusCode, 201);
  assert.match(created.json.path, /^\/g\/[a-f0-9-]{36}$/);
  assert.equal(
    (await call("GET", "/api/groups", undefined, true)).json.groups.length,
    1,
  );
  assert.equal(
    (await call("GET", "/api/groups/not-a-uuid/status")).statusCode,
    404,
  );
});
test("grupos: familia y trabajo mantienen nombres, pistas y bloqueo independientes", async () => {
  const { call } = setup();
  const f = (
    await call(
      "POST",
      "/api/groups",
      { title: "Familia", names: ["Iván", "Gia"] },
      true,
    )
  ).json;
  const w = (
    await call(
      "POST",
      "/api/groups",
      { title: "Trabajo", names: ["Ana", "Bruno", "Carla"] },
      true,
    )
  ).json;
  const route = (g, end) => "/api/groups/" + g.id + "/" + end;
  for (const recipient of ["Iván", "Gia"])
    assert.equal(
      (
        await call("POST", route(f, "clues"), {
          recipient,
          truth: "Cocino",
          lie: "No como",
        })
      ).statusCode,
      202,
    );
  assert.equal((await call("GET", route(f, "clues"))).statusCode, 200);
  assert.equal((await call("GET", route(w, "status"))).json.completed, 0);
  assert.equal((await call("GET", route(w, "clues"))).statusCode, 423);
  assert.equal(
    (
      await call("POST", route(w, "clues"), {
        recipient: "Iván",
        truth: "A",
        lie: "B",
      })
    ).statusCode,
    400,
  );
  const s = (await call("GET", route(f, "status"))).json;
  assert.deepEqual(Object.keys(s).sort(), [
    "completed",
    "id",
    "names",
    "title",
    "total",
    "unlocked",
  ]);
});
test("grupos: validación y ningún marcador de verdad ni autor", async () => {
  const { call, groups } = setup();
  for (const names of [[], ["Ana"], ["Ana", "ana"], ["A", ""]])
    assert.equal(
      (await call("POST", "/api/groups", { title: "Test", names }, true))
        .statusCode,
      400,
    );
  const g = (
    await call(
      "POST",
      "/api/groups",
      { title: "Test", names: ["A", "B"] },
      true,
    )
  ).json;
  await call("POST", "/api/groups/" + g.id + "/clues", {
    recipient: "A",
    truth: "Real",
    lie: "Inventado",
  });
  const stored = await (await groups.store(await groups.get(g.id))).all();
  assert.deepEqual(Object.keys(stored.A), ["options"]);
});
