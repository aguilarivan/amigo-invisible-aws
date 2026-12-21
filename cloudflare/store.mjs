export class D1Store {
  constructor(db, gameId, names) {
    this.db = db.withSession('first-primary');
    this.gameId = gameId;
    this.names = names;
    this.roster = JSON.stringify(names);
  }

  async status() {
    const row = await this.db.prepare(`
      SELECT roster, (SELECT COUNT(*) FROM clues WHERE game_id = ?) AS completed
      FROM games WHERE game_id = ?
    `).bind(this.gameId, this.gameId).first();
    if (row && (row.roster !== this.roster || row.completed > this.names.length)) {
      throw new Error('Game configuration mismatch; use a new GAME_ID');
    }
    return { completed: row?.completed ?? 0, total: this.names.length };
  }

  async submit(recipient, clue) {
    // Unicidad (game_id, recipient): una carga repetida no cambia texto ni contador.
    // El contador se obtiene con COUNT: no existe un incremento que pueda duplicarse.
    await this.db.batch([
      this.db.prepare('INSERT INTO games (game_id, roster) VALUES (?, ?) ON CONFLICT DO NOTHING')
        .bind(this.gameId, this.roster),
      this.db.prepare(`
        INSERT INTO clues (game_id, recipient, options)
        SELECT ?, ?, ? FROM games WHERE game_id = ? AND roster = ?
        ON CONFLICT DO NOTHING
      `).bind(this.gameId, recipient, JSON.stringify(clue.options), this.gameId, this.roster),
    ]);
    await this.status(); // Detectar lista cambiada sin permitir insertar datos inconsistentes.
  }

  async all() {
    const { results } = await this.db.prepare('SELECT recipient, options FROM clues WHERE game_id = ?')
      .bind(this.gameId).all();
    return Object.fromEntries(results.map(row => [row.recipient, { options: JSON.parse(row.options) }]));
  }
}
