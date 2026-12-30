/** Wait until a Cesium 3D Tileset has drawn the starting view. */

export interface TilesetLoadLike {
  tilesLoaded: boolean;
  initialTilesLoaded: {
    addEventListener: (listener: () => void) => void;
    removeEventListener: (listener: () => void) => void;
  };
  loadProgress: {
    addEventListener: (
      listener: (pending: number, processing: number) => void,
    ) => void;
    removeEventListener: (
      listener: (pending: number, processing: number) => void,
    ) => void;
  };
}

export const TILESET_READY_TIMEOUT_MS = 36_000;

/**
 * Resolve when the initial view tiles are loaded, or when the load queue
 * drains. Times out so a stalled tile host cannot hang the caller forever.
 */
export function waitForTilesetInitialView(
  tileset: TilesetLoadLike,
  timeoutMs = TILESET_READY_TIMEOUT_MS,
): Promise<boolean> {
  if (tileset.tilesLoaded) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(ready);
    };

    const onInitial = () => finish(true);
    const onProgress = (pending: number, processing: number) => {
      if (pending === 0 && processing === 0 && tileset.tilesLoaded) {
        finish(true);
      }
    };

    tileset.initialTilesLoaded.addEventListener(onInitial);
    tileset.loadProgress.addEventListener(onProgress);
    const timer = setTimeout(() => finish(tileset.tilesLoaded), timeoutMs);

    function cleanup() {
      clearTimeout(timer);
      tileset.initialTilesLoaded.removeEventListener(onInitial);
      tileset.loadProgress.removeEventListener(onProgress);
    }
  });
}
