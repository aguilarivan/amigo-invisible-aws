import test from "node:test";
import assert from "node:assert/strict";
import { DynamoStore } from "../app/store.mjs";
import { NAMES } from "../app/config.mjs";
test("DynamoDB: escritura de pista y contador en una transacción condicionada", async () => {
  const calls = [];
  const store = new DynamoStore(
    {
      send: async (c) => {
        calls.push(c);
        return {};
      },
    },
    "test-table",
    "test-game",
    NAMES,
  );
  await store.submit("Iván", { options: ["A", "B"] });
  const [put, update] = calls[0].input.TransactItems;
  assert.equal(calls[0].constructor.name, "TransactWriteCommand");
  assert.equal(put.Put.ConditionExpression, "attribute_not_exists(PK)");
  assert.deepEqual(Object.keys(put.Put.Item).sort(), ["PK", "SK", "options"]);
  assert(update.Update.UpdateExpression.includes("ADD #c :one"));
  assert.equal(update.Update.ExpressionAttributeValues[":total"], 10);
});
test("DynamoDB: duplicado no reintenta el contador ni sobreescribe", async () => {
  let calls = 0;
  const store = new DynamoStore(
    {
      send: async () => {
        calls++;
        throw Object.assign(new Error(), {
          name: "TransactionCanceledException",
          CancellationReasons: [{ Code: "ConditionalCheckFailed" }],
        });
      },
    },
    "t",
    "g",
    NAMES,
  );
  await store.submit("Iván", { options: ["A", "B"] });
  assert.equal(calls, 1);
});
test("DynamoDB: contador consistente y cambio de lista detectado", async () => {
  const client = {
    send: async (c) => {
      assert.equal(c.input.ConsistentRead, true);
      return { Item: { completed: 2, roster: JSON.stringify(NAMES) } };
    },
  };
  assert.equal(
    (await new DynamoStore(client, "t", "g", NAMES).status()).completed,
    2,
  );
  await assert.rejects(
    () => new DynamoStore(client, "t", "g", ["Otra familia"]).status(),
    /configuration mismatch/,
  );
});
test("DynamoDB: paginación de pistas sin metadatos privados", async () => {
  let count = 0;
  const store = new DynamoStore(
    {
      send: async (c) => {
        assert.equal(c.input.ConsistentRead, true);
        count++;
        return count === 1
          ? {
              Items: [{ SK: "CLUE#Iván", options: ["A", "B"] }],
              LastEvaluatedKey: { PK: "g", SK: "1" },
            }
          : { Items: [{ SK: "CLUE#Gia", options: ["C", "D"] }] };
      },
    },
    "t",
    "g",
    NAMES,
  );
  assert.deepEqual(await store.all(), {
    Iván: { options: ["A", "B"] },
    Gia: { options: ["C", "D"] },
  });
});
test("DynamoDB: reintenta un conflicto y reconoce un commit cuya respuesta se perdió", async () => {
  let writes = 0;
  const store = new DynamoStore(
    {
      send: async (c) => {
        if (c.constructor.name === "GetCommand") return {};
        writes++;
        if (writes === 1)
          throw Object.assign(new Error(), {
            name: "TransactionCanceledException",
            CancellationReasons: [
              { Code: "None" },
              { Code: "TransactionConflict" },
            ],
          });
        return {};
      },
    },
    "t",
    "g",
    NAMES,
  );
  await store.submit("Iván", { options: ["A", "B"] });
  assert.equal(writes, 2);
  const committed = new DynamoStore(
    {
      send: async (c) => {
        if (c.constructor.name === "GetCommand")
          return { Item: { options: ["A", "B"] } };
        throw Object.assign(new Error(), {
          name: "TransactionCanceledException",
        });
      },
    },
    "t",
    "g",
    NAMES,
  );
  await committed.submit("Iván", { options: ["A", "B"] });
});
