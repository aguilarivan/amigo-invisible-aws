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
    location: {
      pathname: "/g/11111111-1111-4111-8111-111111111111",
      origin: "http://localhost",
      reload() {},
      assign() {},
    },
    sessionStorage: { getItem: () => "", setItem() {}, removeItem() {} },
    Math: Object.create(Math),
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
  vm.runInContext(code.split("// Application bootstrap")[0], context);
  vm.runInContext(
    "roomCode='test-room'; names=['Iván','Gia']; status={title:'Familia',completed:2,total:2,unlocked:true}; home()",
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
            title: "Familia",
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
test("cada apertura mezcla las dos pistas sin modificar los datos originales", () => {
  const { context } = setup(() => Promise.resolve(response({})));
  const values = ["A", "B"];
  context.Math.random = () => 0;
  assert.deepEqual(Array.from(context.orderClues(values)), ["B", "A"]);
  context.Math.random = () => 1;
  assert.deepEqual(Array.from(context.orderClues(values)), ["A", "B"]);
  assert.deepEqual(values, ["A", "B"]);
});
test('lectura: botón claro para volver y sin instrucciones de jugar en voz alta',()=>{
 const {context,node}=setup(()=>Promise.resolve(response({})));vm.runInContext("mode='play'; options={'Iván':{options:['A','B']}}; play('Iván')",context);const html=node('#screen').innerHTML;assert(html.includes('Volver a los nombres'));assert(!html.includes('voz alta'));assert(!html.includes('se presenta'));node('#back').onclick();assert(node('#screen').innerHTML.includes('data-i='));
});
test('el bloqueo explica que hay que esperar a todos y confirma el desbloqueo',()=>{
 const {context,node}=setup(()=>Promise.resolve(response({})));vm.runInContext("status={title:'Trabajo',completed:1,total:2,unlocked:false}; home()",context);let html=node('#screen').innerHTML;assert(html.includes('Ver pistas está bloqueado'));assert(html.includes('todos hayan cargado sus dos pistas'));assert(html.includes('disabled aria-describedby'));vm.runInContext("status={title:'Trabajo',completed:2,total:2,unlocked:true}; home()",context);html=node('#screen').innerHTML;assert(html.includes('Ya están todas. Podés ver las pistas.'));
});
