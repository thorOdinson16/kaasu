/**
 * A small TTL cache for provider calls. Concurrent requests for the same key share one in-flight
 * load, and when a refresh fails the previous (stale) value is served instead of an error.
 */
export class TtlCache<T> {
  private readonly values = new Map<string, { at: number; value: T }>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  async get(
    key: string,
    load: () => Promise<T>,
    accept: (v: T) => boolean = () => true,
  ): Promise<T> {
    const hit = this.values.get(key);
    if (hit && this.now() - hit.at < this.ttlMs) return hit.value;

    const pending = this.inflight.get(key);
    if (pending) return pending;

    const p = load()
      .then((value) => {
        // Don't cache empty/failed-looking results; the next call tries again.
        if (accept(value)) this.values.set(key, { at: this.now(), value });
        return value;
      })
      .catch((error: unknown) => {
        if (hit) return hit.value; // stale beats nothing
        throw error;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  clear() {
    this.values.clear();
    this.inflight.clear();
  }
}
