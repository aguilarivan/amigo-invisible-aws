import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { NAMES } from "../app/config.mjs";
test(
  "HTTP local: dos clientes comparten contador y no reciben pistas antes de 10/10",
  { timeout: 15000 },
  async () => {
    const child = spawn(process.execPath, ["scripts/dev.mjs"], {
      cwd: new URL("..", import.meta.url),
      env: { ...process.env, PORT: "0", ROOM_CODE: "test-http-family" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    try {
      const origin = await new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("No inició el servidor local")),
          6000,
        );
        child.stdout.on("data", (chunk) => {
          const match = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
          if (match) {
            clearTimeout(timer);
            resolve(match[0]);
          }
        });
        child.once("error", (error) => {
          clearTimeout(timer);
          reject(error);
        });
        child.once("exit", (code) => {
          clearTimeout(timer);
          reject(new Error(`Servidor terminó: ${code}`));
        });
      });
      const client = async (path, body) => {
        const r = await fetch(origin + "/api/" + path, {
          method: body ? "POST" : "GET",
          headers: {
            "x-room-code": "test-http-family",
            ...(body ? { "content-type": "application/json" } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return { status: r.status, json: await r.json() };
      };
      assert.equal((await fetch(origin)).status, 200);
      assert.equal((await fetch(origin + "/api/status")).status, 401);
      assert.equal((await client("status")).json.completed, 0);
      for (const name of NAMES.slice(0, 9))
        await client("clues", {
          recipient: name,
          truth: "Dato real",
          lie: "Dato inventado",
        });
      assert.equal((await client("status")).json.completed, 9);
      assert.equal((await client("clues")).status, 423);
      await client("clues", {
        recipient: NAMES[0],
        truth: "Otro real",
        lie: "Otro inventado",
      });
      assert.equal((await client("status")).json.completed, 9);
      await client("clues", {
        recipient: NAMES[9],
        truth: "Dato real",
        lie: "Dato inventado",
      });
      const opened = await client("clues");
      assert.equal(opened.status, 200);
      assert.equal(Object.keys(opened.json.clues).length, 10);
      assert.deepEqual(Object.keys(opened.json.clues["Iván"]), ["options"]);
      assert.equal(
        (await client("reveal", { recipient: "Iván", choice: 0 })).status,
        404,
      );
    } finally {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      if (child.exitCode === null) {
        child.kill("SIGTERM");
        await exited;
      }
    }
  },
);
