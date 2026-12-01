/** Minimal in-memory Storage for tests. */
export class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  private quota: number;
  constructor(quota = Infinity) {
    this.quota = quota;
  }
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    const used = [...this.map.values()].reduce((n, v) => n + v.length, 0);
    if (used + value.length > this.quota)
      throw new DOMException("full", "QuotaExceededError");
    this.map.set(key, String(value));
  }
}
