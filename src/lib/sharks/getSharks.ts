import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { inSydneyBbox } from "@/lib/sydney";

const QUERY_URL =
  "https://services7.arcgis.com/si70weKpzPSa0BGV/ArcGIS/rest/services/NSW_SharkSmart_Detections/FeatureServer/0/query";
const TTL_MS = 15 * 60_000;
const MAX_AGE_MS = 30 * 24 * 60 * 60_000;

export interface SharkDetection {
  id: string;
  title: string;
  suburb: string;
  beachName: string;
  lat: number;
  lng: number;
  detectedAt: string;
  message: string;
}

export interface SharkSnapshot {
  source: "live" | "unavailable" | "stale-feed";
  render: boolean;
  detections: SharkDetection[];
  latestAt: string | null;
  probe: string;
  attribution: string;
  stale?: boolean;
  updatedAt: number;
}

interface ArcGisFeature {
  attributes?: Record<string, unknown>;
}

function parseDetectedAt(attrs: Record<string, unknown>): number | null {
  const sort = Number(attrs.sortByDate);
  if (Number.isFinite(sort) && sort > 0) return sort;
  const raw = String(attrs.detectionDate ?? attrs.dateCreated ?? "");
  const ms = Date.parse(raw.replace(" ", "T"));
  return Number.isFinite(ms) ? ms : null;
}

export async function getSharkSnapshot(now = Date.now()): Promise<SharkSnapshot> {
  try {
    const loaded = await serverCache.load("sharks:nsw", {
      ttlMs: TTL_MS,
      staleTtlMs: 60 * 60_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const url = new URL(QUERY_URL);
        url.searchParams.set("where", "1=1");
        url.searchParams.set(
          "outFields",
          "id,date,detectionDate,sortByDate,suburb,beachName,lat,long,title,type,message",
        );
        url.searchParams.set("orderByFields", "sortByDate DESC");
        url.searchParams.set("resultRecordCount", "80");
        url.searchParams.set("f", "json");
        const res = await fetchWithTimeout(url.toString(), {}, 8_000, signal);
        if (!res.ok) throw new Error(`SharkSmart HTTP ${res.status}`);
        const data = (await res.json()) as {
          features?: ArcGisFeature[];
          error?: { message?: string };
        };
        if (data.error) throw new Error(data.error.message || "SharkSmart query error");
        const detections: SharkDetection[] = [];
        let latestAt: string | null = null;
        for (const feature of data.features ?? []) {
          const attrs = feature.attributes ?? {};
          const detectedMs = parseDetectedAt(attrs);
          const lat = Number(attrs.lat);
          const lng = Number(attrs.long);
          if (!latestAt && attrs.detectionDate) latestAt = String(attrs.detectionDate);
          if (detectedMs == null || now - detectedMs > MAX_AGE_MS) continue;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          if (!inSydneyBbox(lng, lat)) continue;
          detections.push({
            id: String(attrs.id ?? `${lat},${lng}`),
            title: String(attrs.title ?? "Shark detection"),
            suburb: String(attrs.suburb ?? ""),
            beachName: String(attrs.beachName ?? ""),
            lat,
            lng,
            detectedAt: String(attrs.detectionDate ?? attrs.date ?? ""),
            message: String(attrs.message ?? ""),
          });
        }
        const recent = detections.length > 0;
        const snap: SharkSnapshot = {
          source: recent ? "live" : "stale-feed",
          render: recent,
          detections: recent ? detections.slice(0, 12) : [],
          latestAt,
          probe: recent
            ? `Recent Sydney detections: ${detections.length}`
            : `No Sydney detections newer than 30 days (latest ${latestAt ?? "unknown"})`,
          attribution: "Detections courtesy of NSW SharkSmart",
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      source: "unavailable",
      render: false,
      detections: [],
      latestAt: null,
      probe: err instanceof Error ? err.message : "SharkSmart unavailable",
      attribution: "Detections courtesy of NSW SharkSmart",
      updatedAt: Date.now(),
    };
  }
}
