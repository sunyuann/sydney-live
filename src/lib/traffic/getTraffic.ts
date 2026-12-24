import { TtlCache } from "@/lib/cache";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";
import { normalizeCameras, normalizeHazards } from "./normalize";
import type { HazardKind, TrafficSnapshot } from "./types";

const CACHE_MS = 90_000;
const cache = new TtlCache<TrafficSnapshot>(CACHE_MS);

const CAMERA_URL = "https://api.transport.nsw.gov.au/v1/live/cameras";
const HAZARD_KINDS: HazardKind[] = [
  "incident",
  "roadwork",
  "majorevent",
  "flood",
  "fire",
];

async function fetchTfNswJson(url: string, apiKey: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      Authorization: `apikey ${apiKey}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`TfNSW ${url} → HTTP ${res.status}`);
  return res.json();
}

export async function getTrafficSnapshot(): Promise<TrafficSnapshot> {
  const apiKey = getTfNswApiKey();
  if (!apiKey) {
    return {
      source: "unavailable",
      keyed: false,
      updatedAt: Date.now(),
      cameras: [],
      hazards: [],
      reason: "Needs TFNSW_API_KEY for live cameras and hazards.",
    };
  }

  const hit = cache.get();
  if (hit) return hit;

  try {
    const [cameraRaw, ...hazardRaws] = await Promise.all([
      fetchTfNswJson(CAMERA_URL, apiKey),
      ...HAZARD_KINDS.map((kind) =>
        fetchTfNswJson(
          `https://api.transport.nsw.gov.au/v1/live/hazards/${kind}/open`,
          apiKey,
        ).catch(() => null),
      ),
    ]);
    const cameras = normalizeCameras(cameraRaw);
    const hazards = HAZARD_KINDS.flatMap((kind, i) =>
      hazardRaws[i] ? normalizeHazards(hazardRaws[i], kind) : [],
    );
    return cache.set({
      source: "live",
      keyed: true,
      updatedAt: Date.now(),
      cameras,
      hazards,
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        stale: true,
        reason: "Traffic feed delayed — holding the last live snapshot.",
      };
    }
    return {
      source: "unavailable",
      keyed: true,
      updatedAt: Date.now(),
      cameras: [],
      hazards: [],
      reason:
        err instanceof Error
          ? err.message
          : "Live Traffic NSW is unavailable right now.",
    };
  }
}

export function findCameraHref(
  snapshot: TrafficSnapshot,
  id: string,
): string | null {
  return snapshot.cameras.find((camera) => camera.id === id)?.href ?? null;
}
