import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";
import {
  isAllowedCameraImageUrl,
  isCameraStillImage,
  normalizeCameras,
  normalizeHazards,
} from "./normalize";
import type { HazardKind, TrafficCamera, TrafficSnapshot } from "./types";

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
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`TfNSW ${url} → HTTP ${res.status}`);
  return res.json();
}

export async function getTrafficSnapshot(): Promise<TrafficSnapshot> {
  return coalesce("traffic:tfnsw", loadTrafficSnapshot);
}

async function loadTrafficSnapshot(): Promise<TrafficSnapshot> {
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
    const stillsAvailable = await probeCameraStills(cameras);
    return cache.set({
      source: "live",
      keyed: true,
      updatedAt: Date.now(),
      cameras,
      hazards,
      stillsAvailable,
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

async function probeCameraStills(cameras: TrafficCamera[]): Promise<boolean> {
  const sample = cameras.find((camera) => camera.href && isAllowedCameraImageUrl(camera.href));
  if (!sample?.href) return false;
  try {
    const res = await fetch(sample.href, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
      headers: {
        Accept: "image/jpeg,image/*;q=0.8",
        Referer: "https://www.livetraffic.com/",
        "User-Agent":
          "Mozilla/5.0 (compatible; sydney-live/0.1; +https://github.com/sunyuann/sydney-live)",
      },
    });
    const type = res.headers.get("content-type");
    const body = await res.arrayBuffer();
    return res.ok && isCameraStillImage(type, body.byteLength);
  } catch {
    return false;
  }
}
