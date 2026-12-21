import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const code = await readFile(
  new URL("../app/public/app.js", import.meta.url),
  "utf8",
);
function setup(fetch) {
  const nodes = new Map();
  const node = (selector) => {
    if (!nodes.has(selector))
      nodes.set(selector, {
        innerHTML: "",
        value: "",
        inert: false,
        classList: { add() {}, remove() {}, toggle() {} },
        focus() {
          this.focused = true;
        },
        remove() {},
        querySelector() {
          return node("form-button");
        },
      });
    return nodes.get(selector);
  };
  const context = vm.createContext({
    document: {
      querySelector: node,
      querySelectorAll: () => [],
      body: { classList: { remove() {} }, appendChild() {} },
    },
    sessionStorage: { getItem: () => "", setItem() {}, removeItem() {} },
    setInterval() {},
    clearTimeout() {},
    setTimeout() {},
    fetch,
    FormData: class {
      get(name) {
        return name === "truth" ? "Me gusta cocinar" : "Nunca como postre";
      }
    },
  });
  vm.runInContext(code, context);
  vm.runInContext(
    "roomCode='test-room'; names=['Iván','Gia']; status={completed:2,total:2,unlocked:true}; home()",
    context,
  );
  return { context, node };
}
const response = (data) => ({ ok: true, status: 200, json: async () => data });
test("una carga lenta no pisa el formulario abierto después de navegar", async () => {
  let resolveSave;
  const pending = new Promise((resolve) => {
    resolveSave = resolve;
  });
  const { context, node } = setup((path, init) =>
    init.method === "POST"
      ? pending
      : Promise.resolve(
          response({
            names: ["Iván", "Gia"],
            completed: 2,
            total: 2,
            unlocked: true,
          }),
        ),
  );
  context.edit("Iván");
  const saving = node("#form").onsubmit({
    preventDefault() {},
    target: node("form"),
  });
  context.edit("Gia");
  resolveSave(response({ accepted: true }));
  await saving;
  assert(node("#screen").innerHTML.includes("<strong>Gia</strong>"));
  assert(node("#screen").innerHTML.includes("<form"));
});
test("una lectura lenta no reemplaza un formulario nuevo", async () => {
  let resolveLoad;
  const { context, node } = setup(
    () =>
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
  );
  const loading = node("#play").onclick();
  context.edit("Gia");
  resolveLoad(response({ clues: { Iván: { options: ["A", "B"] } } }));
  await loading;
  assert(node("#screen").innerHTML.includes("<strong>Gia</strong>"));
});
test("lectura sin selección ni respuesta y fondo de intro inerte", () => {
  const { context, node } = setup(() => Promise.resolve(response({})));
  vm.runInContext(
    "options={'Iván':{options:['A','B']}}; play('Iván')",
    context,
  );
  const html = node("#screen").innerHTML;
  assert(html.includes("PISTA 1") && html.includes("PISTA 2"));
  assert(!html.includes("data-choice") && !html.includes("Ver respuesta"));
  context.intro(0);
  assert.equal(node(".app").inert, true);
  assert.equal(node("#filmnext").focused, true);
  node("#filmskip").onclick();
  assert.equal(node(".app").inert, false);
});
