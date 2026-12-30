import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { waitForTilesetInitialView, type TilesetLoadLike } from "./tilesReady";

function fakeTileset(initiallyLoaded = false): TilesetLoadLike & {
  emitInitial: () => void;
  emitProgress: (pending: number, processing: number) => void;
  tilesLoaded: boolean;
} {
  const initial = new Set<() => void>();
  const progress = new Set<(pending: number, processing: number) => void>();
  return {
    tilesLoaded: initiallyLoaded,
    initialTilesLoaded: {
      addEventListener: (listener) => initial.add(listener),
      removeEventListener: (listener) => initial.delete(listener),
    },
    loadProgress: {
      addEventListener: (listener) => progress.add(listener),
      removeEventListener: (listener) => progress.delete(listener),
    },
    emitInitial() {
      this.tilesLoaded = true;
      for (const listener of initial) listener();
    },
    emitProgress(pending, processing) {
      if (pending === 0 && processing === 0) this.tilesLoaded = true;
      for (const listener of progress) listener(pending, processing);
    },
  };
}

describe("tileset initial-view wait", () => {
  it("resolves immediately when the tileset is already loaded", async () => {
    const tileset = fakeTileset(true);
    assert.equal(await waitForTilesetInitialView(tileset, 50), true);
  });

  it("resolves when initialTilesLoaded fires", async () => {
    const tileset = fakeTileset(false);
    const pending = waitForTilesetInitialView(tileset, 500);
    tileset.emitInitial();
    assert.equal(await pending, true);
  });

  it("resolves when the load queue drains", async () => {
    const tileset = fakeTileset(false);
    const pending = waitForTilesetInitialView(tileset, 500);
    tileset.emitProgress(2, 1);
    tileset.emitProgress(0, 0);
    assert.equal(await pending, true);
  });

  it("times out instead of hanging when tiles never arrive", async () => {
    const tileset = fakeTileset(false);
    const started = Date.now();
    assert.equal(await waitForTilesetInitialView(tileset, 40), false);
    assert.ok(Date.now() - started >= 35);
  });
});
