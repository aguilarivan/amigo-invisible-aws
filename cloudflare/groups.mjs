import { D1Store } from "./store.mjs";
const decode = (row) =>
  row
    ? {
        id: row.public_id,
        gameId: row.game_id,
        title: row.title,
        names: JSON.parse(row.roster),
      }
    : undefined;
export class D1Groups {
  constructor(db) {
    this.db = db.withSession("first-primary");
    this.raw = db;
  }
  async create(group) {
    await this.db
      .prepare(
        "INSERT INTO games (game_id, public_id, title, roster) VALUES (?, ?, ?, ?)",
      )
      .bind(group.id, group.id, group.title, JSON.stringify(group.names))
      .run();
  }
  async get(id) {
    return decode(
      await this.db
        .prepare(
          "SELECT game_id, public_id, title, roster FROM games WHERE public_id = ?",
        )
        .bind(id)
        .first(),
    );
  }
  async list() {
    const { results } = await this.db
      .prepare(
        "SELECT game_id, public_id, title, roster FROM games WHERE public_id IS NOT NULL ORDER BY title",
      )
      .all();
    return results.map(decode);
  }
  async store(group) {
    return new D1Store(this.raw, group.gameId ?? group.id, group.names);
  }
}
