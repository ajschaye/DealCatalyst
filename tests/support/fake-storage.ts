/** A browser's Storage, kept in memory. It has exactly the methods of the real one. */
export class FakeStorage implements Storage {
  readonly items = new Map<string, string>();
  /** Every key that was written or removed. */
  readonly touched = new Set<string>();

  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.touched.add(key);
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.touched.add(key);
    this.items.delete(key);
  }
  clear() {
    for (const key of this.items.keys()) this.touched.add(key);
    this.items.clear();
  }
}
