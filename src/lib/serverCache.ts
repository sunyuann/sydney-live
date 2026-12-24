/**
 * Shared server-side fetch resilience for `/api/*` proxies.
 * Per-key TTL, in-flight coalescing, stale-while-revalidate, strict timeouts,
 * and a bounded map so memory cannot grow without limit.
 */

export const DEFAULT_TIMEOUT_MS = 7_000;
export const MAX_CACHE_ENTRIES = 64;

export interface CachedLoad<T> {
  value: T;
  stale: boolean;
  storedAt: number;
}

export interface LoadOptions<T> {
  ttlMs: number;
  /** How long a snapshot may still be served after TTL. Default 4× TTL. */
  staleTtlMs?: number;
  timeoutMs?: number;
  fetcher: (signal: AbortSignal) => Promise<T>;
  now?: number;
}

interface Entry {
  value: unknown;
  storedAt: number;
  ttlMs: number;
  staleTtlMs: number;
}

export class ServerCache {
  private readonly map = new Map<string, Entry>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly maxEntries = MAX_CACHE_ENTRIES) {}

  size(): number {
    return this.map.size;
  }

  peek<T>(key: string): CachedLoad<T> | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    return {
      value: entry.value as T,
      stale: false,
      storedAt: entry.storedAt,
    };
  }

  clear(): void {
    this.map.clear();
    this.inflight.clear();
  }

  async load<T>(key: string, options: LoadOptions<T>): Promise<CachedLoad<T>> {
    const now = options.now ?? Date.now();
    const staleTtlMs = options.staleTtlMs ?? options.ttlMs * 4;
    const timeoutMs = clampTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const hit = this.map.get(key);

    if (hit && now - hit.storedAt <= hit.ttlMs) {
      this.touch(key, hit);
      return { value: hit.value as T, stale: false, storedAt: hit.storedAt };
    }

    if (hit && now - hit.storedAt <= hit.staleTtlMs) {
      void this.refresh(key, options, timeoutMs, staleTtlMs).catch(() => {
        /* keep serving the last good snapshot */
      });
      return { value: hit.value as T, stale: true, storedAt: hit.storedAt };
    }

    try {
      const value = await this.refresh(key, options, timeoutMs, staleTtlMs);
      const stored = this.map.get(key);
      return {
        value,
        stale: false,
        storedAt: stored?.storedAt ?? now,
      };
    } catch (err) {
      const fallback = this.map.get(key);
      if (fallback) {
        return {
          value: fallback.value as T,
          stale: true,
          storedAt: fallback.storedAt,
        };
      }
      throw err;
    }
  }

  private async refresh<T>(
    key: string,
    options: LoadOptions<T>,
    timeoutMs: number,
    staleTtlMs: number,
  ): Promise<T> {
    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<T>;

    const task = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const value = await options.fetcher(controller.signal);
        this.set(key, {
          value,
          storedAt: options.now ?? Date.now(),
          ttlMs: options.ttlMs,
          staleTtlMs,
        });
        return value;
      } finally {
        clearTimeout(timer);
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, task);
    return task;
  }

  private set(key: string, entry: Entry): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, entry);
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest == null) break;
      this.map.delete(oldest);
    }
  }

  private touch(key: string, entry: Entry): void {
    this.map.delete(key);
    this.map.set(key, entry);
  }
}

export const serverCache = new ServerCache();

const inflightLoads = new Map<string, Promise<unknown>>();

/** Deduplicate concurrent callers for getters that keep their own TTL maps. */
export async function coalesce<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const pending = inflightLoads.get(key);
  if (pending) return pending as Promise<T>;
  const task = fn().finally(() => {
    inflightLoads.delete(key);
  });
  inflightLoads.set(key, task);
  return task;
}

export function clampTimeout(timeoutMs: number): number {
  if (!Number.isFinite(timeoutMs)) return DEFAULT_TIMEOUT_MS;
  return Math.min(8_000, Math.max(5_000, Math.round(timeoutMs)));
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  parent?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), clampTimeout(timeoutMs));
  const onParentAbort = () => controller.abort();
  parent?.addEventListener("abort", onParentAbort, { once: true });
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener("abort", onParentAbort);
  }
}

export function jsonNoStore(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
