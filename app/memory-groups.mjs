import { MemoryStore } from "./memory-store.mjs";
export class MemoryGroups {
  constructor() {
    this.groups = new Map();
    this.stores = new Map();
  }
  async create(group) {
    if (this.groups.has(group.id)) throw Error("Duplicate group");
    this.groups.set(group.id, structuredClone(group));
    this.stores.set(group.id, new MemoryStore(group.names));
  }
  async get(id) {
    return structuredClone(this.groups.get(id));
  }
  async list() {
    return [...this.groups.values()].map((g) => structuredClone(g));
  }
  async store(group) {
    return this.stores.get(group.id);
  }
}
