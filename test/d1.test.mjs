import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { D1Groups } from "../cloudflare/groups.mjs";
import { D1Store } from "../cloudflare/store.mjs";
import { NAMES } from "../app/config.mjs";
import { createApi } from "../app/service.mjs";

function database() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(
    readFileSync(
      new URL("../cloudflare/migrations/0001_game.sql", import.meta.url),
      "utf8",
    ),
  );
  sql.exec(
    readFileSync(
      new URL("../cloudflare/migrations/0002_groups.sql", import.meta.url),
      "utf8",
    ),
  );
  const db = {
    withSession(mode) {
      assert.equal(mode, "first-primary");
      return this;
    },
    prepare(text) {
      return {
        all: async () => ({ results: sql.prepare(text).all() }),
        bind(...values) {
          return {
            first: async () => sql.prepare(text).get(...values) ?? null,
            all: async () => ({ results: sql.prepare(text).all(...values) }),
            run: () => sql.prepare(text).run(...values),
          };
        },
      };
    },
    async batch(statements) {
      sql.exec("BEGIN");
      try {
        const results = statements.map((s) => s.run());
        sql.exec("COMMIT");
        return results;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db, close: () => sql.close() };
}

test("D1 SQL real: contador, duplicados inmutables y partidas aisladas", async () => {
  const { db, close } = database();
  try {
    const store = new D1Store(db, "one", NAMES);
    assert.equal((await store.status()).completed, 0);
    await Promise.all(
      NAMES.map((name) => store.submit(name, { options: ["A", "B"] })),
    );
    await Promise.all(
      Array.from({ length: 10 }, () =>
        store.submit("Iván", { options: ["X", "Y"] }),
      ),
    );
    assert.equal((await store.status()).completed, 10);
    assert.deepEqual((await store.all())["Iván"], { options: ["A", "B"] });
    assert.equal((await new D1Store(db, "two", NAMES).status()).completed, 0);
    await assert.rejects(
      new D1Store(db, "one", ["Otra familia"]).status(),
      /configuration mismatch/,
    );
  } finally {
    close();
  }
});

test("D1 y API: 9/10 bloqueado, 10/10 solo opciones sin solución", async () => {
  const { db, close } = database();
  try {
    const store = new D1Store(db, "test", NAMES);
    const api = createApi({ store, roomCode: "clave-test" });
    const getClues = () =>
      api({
        rawPath: "/api/clues",
        requestContext: { http: { method: "GET" } },
        headers: { "x-room-code": "clave-test" },
      });
    for (const name of NAMES.slice(0, 9))
      await store.submit(name, { options: ["A", "B"] });
    assert.equal((await getClues()).statusCode, 423);
    await store.submit(NAMES[9], { options: ["A", "B"] });
    const result = await getClues();
    assert.equal(result.statusCode, 200);
    assert.deepEqual(Object.keys(JSON.parse(result.body).clues["Iván"]), [
      "options",
    ]);
  } finally {
    close();
  }
});
test("D1 grupos SQL real: directorio, UUID independiente y pistas preservadas al vincular partida anterior", async () => {
  const { db, close } = database();
  try {
    const groups = new D1Groups(db);
    const family = {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Familia",
      names: ["Iván", "Gia"],
    };
    await groups.create(family);
    assert.equal((await groups.list()).length, 1);
    const meta = await groups.get(family.id);
    assert.deepEqual(meta.names, family.names);
    await (await groups.store(meta)).submit("Iván", { options: ["A", "B"] });
    assert.equal((await (await groups.store(meta)).status()).completed, 1);
    const work = {
      id: "22222222-2222-4222-8222-222222222222",
      title: "Trabajo",
      names: ["Ana", "Bruno"],
    };
    await groups.create(work);
    assert.equal(
      (await (await groups.store(await groups.get(work.id))).status())
        .completed,
      0,
    );
  } finally {
    close();
  }
});

test('migración real: conserva datos previos a 0002 al asignar un enlace UUID',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec(readFileSync(new URL('../cloudflare/migrations/0001_game.sql',import.meta.url),'utf8'));
 sql.prepare('INSERT INTO games(game_id,roster) VALUES(?,?)').run('familia-2026',JSON.stringify(NAMES));
 sql.prepare('INSERT INTO clues(game_id,recipient,options) VALUES(?,?,?)').run('familia-2026','Iván',JSON.stringify(['Pista anterior A','Pista anterior B']));
 sql.exec(readFileSync(new URL('../cloudflare/migrations/0002_groups.sql',import.meta.url),'utf8'));
 const id='33333333-3333-4333-8333-333333333333';
 sql.prepare('UPDATE games SET public_id=?,title=? WHERE game_id=?').run(id,'Familia','familia-2026');
 const bind=(text,values=[])=>({first:async()=>sql.prepare(text).get(...values)??null,all:async()=>({results:sql.prepare(text).all(...values)}),bind(...args){return bind(text,args)},run:async()=>sql.prepare(text).run(...values)});
 const db={withSession(){return this},prepare:text=>bind(text)};
 const groups=new D1Groups(db),group=await groups.get(id),store=await groups.store(group);
 assert.equal(group.gameId,'familia-2026');assert.deepEqual(group.names,[...NAMES]);assert.equal((await store.status()).completed,1);assert.deepEqual((await store.all())['Iván'].options,['Pista anterior A','Pista anterior B']);
 }finally{sql.close()}
});
