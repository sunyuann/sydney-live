import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import {
  RAINVIEWER_MAPS_URL,
  RAINVIEWER_MAX_ZOOM,
  selectPastRadarFrames,
  type RadarSnapshot,
  type RainViewerMaps,
} from "./select";

const TTL_MS = 5 * 60_000;

export async function getRadarSnapshot(): Promise<RadarSnapshot> {
  try {
    const loaded = await serverCache.load("radar:rainviewer", {
      ttlMs: TTL_MS,
      staleTtlMs: 20 * 60_000,
      timeoutMs: 7_000,
      fetcher: async (signal) => {
        const res = await fetchWithTimeout(RAINVIEWER_MAPS_URL, {}, 7_000, signal);
        if (!res.ok) throw new Error(`RainViewer HTTP ${res.status}`);
        const maps = (await res.json()) as RainViewerMaps;
        const frames = selectPastRadarFrames(maps);
        const snap: RadarSnapshot = {
          source: frames.length ? "live" : "unavailable",
          host: maps.host || "https://tilecache.rainviewer.com",
          maxZoom: RAINVIEWER_MAX_ZOOM,
          frames,
          latest: frames.at(-1) ?? null,
          attribution: "Radar © RainViewer",
          updatedAt: Date.now(),
          reason: frames.length ? undefined : "No past radar frames",
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      source: "unavailable",
      host: "https://tilecache.rainviewer.com",
      maxZoom: RAINVIEWER_MAX_ZOOM,
      frames: [],
      latest: null,
      attribution: "Radar © RainViewer",
      reason: err instanceof Error ? err.message : "RainViewer unavailable",
      updatedAt: Date.now(),
    };
  }
}
