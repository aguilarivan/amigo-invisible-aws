import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export class DynamoStore {
  constructor(client, tableName, gameId, names) {
    this.client = client;
    this.table = tableName;
    this.pk = `GAME#${gameId}`;
    this.names = names;
    this.roster = JSON.stringify(names);
  }

  async status() {
    const { Item } = await this.client.send(
      new GetCommand({
        TableName: this.table,
        Key: { PK: this.pk, SK: "STATE" },
        ConsistentRead: true,
      }),
    );
    if (
      Item &&
      (Item.roster !== this.roster ||
        !Number.isInteger(Item.completed) ||
        Item.completed < 0 ||
        Item.completed > this.names.length)
    ) {
      throw new Error("Game configuration mismatch; use a new GameId");
    }
    return { completed: Item?.completed ?? 0, total: this.names.length };
  }

  async submit(recipient, clue) {
    // Atomicidad: un destinatario aporta exactamente 1 al contador, aun con reintentos.
    const input = {
      TransactItems: [
        {
          Put: {
            TableName: this.table,
            Item: { PK: this.pk, SK: `CLUE#${recipient}`, ...clue },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
        {
          Update: {
            TableName: this.table,
            Key: { PK: this.pk, SK: "STATE" },
            UpdateExpression: "SET #r = :roster ADD #c :one",
            ConditionExpression:
              "(attribute_not_exists(#r) OR #r = :roster) AND (attribute_not_exists(#c) OR #c < :total)",
            ExpressionAttributeNames: { "#r": "roster", "#c": "completed" },
            ExpressionAttributeValues: {
              ":roster": this.roster,
              ":one": 1,
              ":total": this.names.length,
            },
          },
        },
      ],
    };
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await this.client.send(new TransactWriteCommand(input));
        return;
      } catch (error) {
        if (error.name !== "TransactionCanceledException") throw error;
        // No sobreescribir ni devolver el motivo al navegador.
        if (error.CancellationReasons?.[0]?.Code === "ConditionalCheckFailed")
          return;
        // Si una respuesta se perdió tras confirmar, reconocer el reintento sin contar doble.
        const { Item } = await this.client.send(
          new GetCommand({
            TableName: this.table,
            Key: { PK: this.pk, SK: `CLUE#${recipient}` },
            ConsistentRead: true,
          }),
        );
        if (Item) return;
        const retryable = error.CancellationReasons?.some(
          (r) => r.Code === "TransactionConflict",
        );
        if (!retryable || attempt === 3) throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, 30 * 2 ** attempt + Math.random() * 30),
        );
      }
    }
  }

  async all() {
    let startKey;
    const items = [];
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
          ExpressionAttributeValues: { ":pk": this.pk, ":prefix": "CLUE#" },
          ConsistentRead: true,
          ...(startKey ? { ExclusiveStartKey: startKey } : {}),
        }),
      );
      items.push(...(page.Items ?? []));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return Object.fromEntries(
      items.map((item) => [
        item.SK.slice(5),
        {
          options: item.options,
        },
      ]),
    );
  }
}
