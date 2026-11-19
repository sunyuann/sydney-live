import type { TransitMode, Vehicle } from "./types";

/**
 * TfNSW GTFS-RT vehicle positions — server-side only.
 * Key from TFNSW_API_KEY env; never sent to the browser.
 *
 * Docs: https://opendata.transport.nsw.gov.au/
 */

const BASE = "https://api.transport.nsw.gov.au/v1/gtfs/vehiclepos";

export const TFNSW_FEEDS: {
  id: string;
  mode: TransitMode;
  path: string;
}[] = [
  { id: "sydneytrains", mode: "train", path: "/sydneytrains" },
  { id: "metro", mode: "metro", path: "/metro" },
  { id: "lightrail", mode: "light_rail", path: "/lightrail" },
  { id: "ferries", mode: "ferry", path: "/ferries" },
  { id: "buses", mode: "bus", path: "/buses" },
];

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

    // VehiclePosition feeds rarely include schedule delay; Stage 2 demo
    // simulator supplies lateness. Live delay can land with trip-updates later.
    const delaySec = 0;
    const dest =
      v?.vehicle?.label ||
      v?.trip?.tripId ||
      entity.id ||
      "Service";

    vehicles.push({
      id: `${sourceId}-${entity.id || `${pos.latitude},${pos.longitude}`}`,
      mode,
      route: routeLabel(entity),
      destination: String(dest),
      lng: pos.longitude,
      lat: pos.latitude,
      bearing: pos.bearing != null ? Number(pos.bearing) : null,
      delaySec,
      updatedAt: v?.timestamp
        ? Number(v.timestamp) * 1000
        : now,
    });
  }

  return vehicles;
}

export async function fetchTfNswFeed(
  path: string,
  apiKey: string,
): Promise<ArrayBuffer> {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `apikey ${apiKey}`,
      Accept: "application/x-google-protobuf",
    },
    // Avoid Next fetch cache for live data
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`TfNSW ${path} → HTTP ${res.status}`);
  }
  return res.arrayBuffer();
}
