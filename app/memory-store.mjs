// Solo desarrollo y tests. AWS usa exclusivamente DynamoStore.
export class MemoryStore {
  constructor(names) {
    this.names = names;
    this.clues = new Map();
  }
  async status() {
    return { completed: this.clues.size, total: this.names.length };
  }
  async submit(recipient, clue) {
    if (!this.clues.has(recipient))
      this.clues.set(recipient, structuredClone(clue));
  }
  async all() {
    return Object.fromEntries(this.clues);
  }
}
