import { canonicalRouteId, cleanDestination } from "./labels";
import type { TransitMode, Vehicle } from "./types";

/**
 * TfNSW GTFS-RT vehicle positions — server-side only.
 * Key from TFNSW_API_KEY env; never sent to the browser.
 *
 * Docs: https://opendata.transport.nsw.gov.au/
 * v2 superseded v1 for Sydney Trains, Metro, and Inner West Light Rail.
 */

export interface TfNswFeed {
  id: string;
  mode: TransitMode;
  /** Preferred URL first; later entries are documented fallbacks. */
  urls: string[];
}

const V1 = "https://api.transport.nsw.gov.au/v1/gtfs/vehiclepos";
const V2 = "https://api.transport.nsw.gov.au/v2/gtfs/vehiclepos";

export const TFNSW_FEEDS: TfNswFeed[] = [
  {
    id: "sydneytrains",
    mode: "train",
    urls: [`${V2}/sydneytrains`, `${V1}/sydneytrains`],
  },
  {
    id: "nswtrains",
    mode: "nsw_train",
    urls: [`${V1}/nswtrains`],
  },
  {
    id: "metro",
    mode: "metro",
    urls: [`${V2}/metro`, `${V1}/metro`],
  },
  {
    id: "lightrail-innerwest",
    mode: "light_rail",
    urls: [
      `${V2}/lightrail/innerwest`,
      `${V1}/lightrail/innerwest`,
      `${V1}/lightrail`,
    ],
  },
  {
    id: "lightrail-cbdandsoutheast",
    mode: "light_rail",
    urls: [`${V1}/lightrail/cbdandsoutheast`, `${V1}/lightrail`],
  },
  {
    id: "lightrail-parramatta",
    mode: "light_rail",
    urls: [`${V1}/lightrail/parramatta`],
  },
  {
    id: "ferries",
    mode: "ferry",
    urls: [`${V1}/ferries/sydneyferries`, `${V1}/ferries`],
  },
  {
    id: "buses",
    mode: "bus",
    urls: [`${V1}/buses`],
  },
];

const ALERTS_URL = "https://api.transport.nsw.gov.au/v2/gtfs/alerts/all";

export function getTfNswApiKey(): string | undefined {
  const key = process.env.TFNSW_API_KEY?.trim();
  return key || undefined;
}

function routeLabel(entity: {
  vehicle?: {
    trip?: { routeId?: string | null } | null;
    vehicle?: { label?: string | null } | null;
  } | null;
}): string {
  return (
    entity.vehicle?.trip?.routeId ||
    entity.vehicle?.vehicle?.label ||
    "—"
  );
}

/**
 * Decode a GTFS-RT FeedMessage buffer into Vehicle[].
 * Uses dynamic import so the demo path never needs the protobuf dep loaded eagerly.
 */
export async function parseGtfsRtVehicles(
  buffer: ArrayBuffer,
  mode: TransitMode,
  sourceId: string,
): Promise<Vehicle[]> {
  const mod = await import("gtfs-realtime-bindings");
  const FeedMessage = mod.transit_realtime.FeedMessage;
  const feed = FeedMessage.decode(new Uint8Array(buffer));
  const now = Date.now();
  const vehicles: Vehicle[] = [];

  for (const entity of feed.entity ?? []) {
    const v = entity.vehicle;
    const pos = v?.position;
    if (!pos || pos.latitude == null || pos.longitude == null) continue;

    const delaySec = 0;
    const rawRoute = routeLabel(entity);
    const dest =
      v?.vehicle?.label ||
      v?.trip?.tripId ||
      entity.id ||
      "Service";
    const route = canonicalRouteId(rawRoute, mode);
    const rawBearing = pos.bearing != null ? Number(pos.bearing) : null;
    const rawSpeed =
      pos.speed != null && Number.isFinite(Number(pos.speed))
        ? Math.round(Number(pos.speed) * 3.6)
        : null;
    const headingMissing =
      rawBearing == null ||
      (rawBearing === 0 && (rawSpeed == null || rawSpeed === 0));
    const speedMissing =
      rawSpeed == null ||
      (rawSpeed === 0 && (rawBearing == null || rawBearing === 0));

    vehicles.push({
      id: `${sourceId}:${entity.id || `${pos.latitude},${pos.longitude}`}`,
      mode,
      route,
      destination: cleanDestination(String(dest), route, mode),
      lng: pos.longitude,
      lat: pos.latitude,
      bearing: headingMissing ? null : rawBearing,
      speedKmh: speedMissing ? null : rawSpeed,
      delaySec,
      updatedAt: v?.timestamp ? Number(v.timestamp) * 1000 : now,
    });
  }

  return vehicles;
}

export class TfNswHttpError extends Error {
  status: number;
  url: string;
  constructor(url: string, status: number) {
    super(`TfNSW ${url} → HTTP ${status}`);
    this.status = status;
    this.url = url;
  }
}

async function fetchTfNswUrl(
  url: string,
  apiKey: string,
): Promise<ArrayBuffer> {
  const res = await fetch(url, {
    headers: {
      Authorization: `apikey ${apiKey}`,
      Accept: "application/x-google-protobuf",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new TfNswHttpError(url, res.status);
  }
  return res.arrayBuffer();
}

/**
 * Try the preferred URL, then documented alternates on 400/404.
 * Other HTTP failures surface immediately with the exact status.
 */
export async function fetchTfNswFeed(
  feed: TfNswFeed,
  apiKey: string,
): Promise<{ buffer: ArrayBuffer; url: string }> {
  let lastError: Error | null = null;
  for (let i = 0; i < feed.urls.length; i++) {
    const url = feed.urls[i]!;
    try {
      const buffer = await fetchTfNswUrl(url, apiKey);
      return { buffer, url };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Fetch failed");
      const status = err instanceof TfNswHttpError ? err.status : 0;
      const canFallback =
        i < feed.urls.length - 1 && (status === 400 || status === 404);
      if (!canFallback) throw lastError;
    }
  }
  throw lastError ?? new Error(`TfNSW ${feed.id} unavailable`);
}

function translated(
  field:
    | { translation?: { text?: string | null }[] | null }
    | null
    | undefined,
): string {
  const text = field?.translation?.find((t) => t.text)?.text;
  return text?.trim() || "";
}

export async function parseGtfsRtAlerts(
  buffer: ArrayBuffer,
): Promise<{ id: string; source: string; header: string; description: string }[]> {
  const mod = await import("gtfs-realtime-bindings");
  const FeedMessage = mod.transit_realtime.FeedMessage;
  const feed = FeedMessage.decode(new Uint8Array(buffer));
  const alerts: {
    id: string;
    source: string;
    header: string;
    description: string;
  }[] = [];

  for (const entity of feed.entity ?? []) {
    const alert = entity.alert;
    if (!alert) continue;
    const header = translated(alert.headerText) || "Service alert";
    const description = translated(alert.descriptionText);
    alerts.push({
      id: entity.id || header,
      source: "tfnsw",
      header,
      description,
    });
    if (alerts.length >= 12) break;
  }
  return alerts;
}

export async function fetchTfNswAlerts(apiKey: string): Promise<ArrayBuffer> {
  const res = await fetch(ALERTS_URL, {
    headers: {
      Authorization: `apikey ${apiKey}`,
      Accept: "application/x-google-protobuf",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`TfNSW alerts → HTTP ${res.status}`);
  }
  return res.arrayBuffer();
}
