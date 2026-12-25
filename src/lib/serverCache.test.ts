import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ServerCache } from "./serverCache";

describe("ServerCache", () => {
  it("returns a TTL hit without refetching", async () => {
    const cache = new ServerCache(8);
    let calls = 0;
    const first = await cache.load("k", {
      ttlMs: 1_000,
      now: 1_000,
      fetcher: async () => {
        calls += 1;
        return "a";
      },
    });
    const second = await cache.load("k", {
      ttlMs: 1_000,
      now: 1_400,
      fetcher: async () => {
        calls += 1;
        return "b";
      },
    });
    assert.equal(first.value, "a");
    assert.equal(second.value, "a");
    assert.equal(second.stale, false);
    assert.equal(calls, 1);
  });

  it("coalesces in-flight callers onto one fetch", async () => {
    const cache = new ServerCache(8);
    let calls = 0;
    let release: (value: string) => void = () => {};
    const fetcher = () => {
      calls += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    };
    const a = cache.load("same", { ttlMs: 500, fetcher });
    const b = cache.load("same", { ttlMs: 500, fetcher });
    await Promise.resolve();
    release("live");
    const [left, right] = await Promise.all([a, b]);
    assert.equal(left.value, "live");
    assert.equal(right.value, "live");
    assert.equal(calls, 1);
  });

  it("serves the last good snapshot when upstream fails", async () => {
    const cache = new ServerCache(8);
    await cache.load("feed", {
      ttlMs: 10,
      staleTtlMs: 5_000,
      now: 100,
      fetcher: async () => "good",
    });
    const stale = await cache.load("feed", {
      ttlMs: 10,
      staleTtlMs: 5_000,
      now: 200,
      fetcher: async () => {
        throw new Error("upstream down");
      },
    });
    assert.equal(stale.value, "good");
    assert.equal(stale.stale, true);
  });
});
