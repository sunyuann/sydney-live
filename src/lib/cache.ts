/** Tiny in-memory TTL cache for server-side feed proxies. */
export class TtlCache<T> {
  private value: T | null = null;
  private storedAt = 0;

  constructor(private ttlMs: number) {}

  get(now = Date.now()): T | null {
    if (!this.value) return null;
    if (now - this.storedAt > this.ttlMs) return null;
    return this.value;
  }

  peek(): { value: T; storedAt: number } | null {
    if (!this.value) return null;
    return { value: this.value, storedAt: this.storedAt };
  }

  set(value: T, now = Date.now()): T {
    this.value = value;
    this.storedAt = now;
    return value;
  }

  setTtl(ttlMs: number): void {
    this.ttlMs = ttlMs;
  }
}
