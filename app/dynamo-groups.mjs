import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { DynamoStore } from "./store.mjs";
export class DynamoGroups {
  constructor(client, table) {
    this.client = client;
    this.table = table;
  }
  async create(group) {
    await this.client.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: this.table,
              Item: { PK: "GROUPS", SK: group.id, ...group },
              ConditionExpression: "attribute_not_exists(PK)",
            },
          },
          {
            Put: {
              TableName: this.table,
              Item: {
                PK: "GAME#" + group.id,
                SK: "STATE",
                completed: 0,
                roster: JSON.stringify(group.names),
              },
              ConditionExpression: "attribute_not_exists(PK)",
            },
          },
        ],
      }),
    );
  }
  async get(id) {
    const { Item } = await this.client.send(
      new GetCommand({
        TableName: this.table,
        Key: { PK: "GROUPS", SK: id },
        ConsistentRead: true,
      }),
    );
    return Item
      ? { id: Item.id, title: Item.title, names: Item.names }
      : undefined;
  }
  async list() {
    const items = [];
    let next;
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "PK = :pk",
          ExpressionAttributeValues: { ":pk": "GROUPS" },
          ConsistentRead: true,
          ...(next ? { ExclusiveStartKey: next } : {}),
        }),
      );
      items.push(...page.Items);
      next = page.LastEvaluatedKey;
    } while (next);
    return items.map(({ id, title, names }) => ({ id, title, names }));
  }
  async store(group) {
    return new DynamoStore(this.client, this.table, group.id, group.names);
  }
}
