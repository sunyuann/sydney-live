import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { getTfNswApiKey } from "./tfnsw";
import {
  matchTripUpdate,
  parseGtfsRtTripUpdates,
  type ParsedTripUpdate,
} from "./tripUpdates";
import type { TransitMode, Vehicle } from "./types";

export interface DelayFeed {
  id: string;
  mode: TransitMode;
  urls: string[];
}

const V1 = "https://api.transport.nsw.gov.au/v1/gtfs/realtime";
const V2 = "https://api.transport.nsw.gov.au/v2/gtfs/realtime";

/** Documented TfNSW GTFS-RT Trip Updates endpoints. */
export const TRIP_UPDATE_FEEDS: DelayFeed[] = [
  { id: "sydneytrains", mode: "train", urls: [`${V2}/sydneytrains`, `${V1}/sydneytrains`] },
  { id: "nswtrains", mode: "nsw_train", urls: [`${V1}/nswtrains`] },
  { id: "metro", mode: "metro", urls: [`${V2}/metro`, `${V1}/metro`] },
  {
    id: "lightrail-innerwest",
    mode: "light_rail",
    urls: [`${V2}/lightrail/innerwest`, `${V1}/lightrail/innerwest`],
  },
  {
    id: "lightrail-cbdandsoutheast",
    mode: "light_rail",
    urls: [`${V1}/lightrail/cbdandsoutheast`],
  },
  {
    id: "lightrail-parramatta",
    mode: "light_rail",
    urls: [`${V1}/lightrail/parramatta`],
  },
  {
    id: "ferries",
    mode: "ferry",
    urls: [`${V1}/ferries/sydneyferries`, `${V1}/sydneyferries`],
  },
];

export interface DelaySnapshot {
  status: "live" | "unavailable";
  keyed: boolean;
  updates: ParsedTripUpdate[];
  onTime: number;
  delayed: number;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

async function fetchTripUpdateBuffer(
  urls: string[],
  apiKey: string,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  let last = "Trip updates unavailable";
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]!;
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          Authorization: `apikey ${apiKey}`,
          Accept: "application/x-google-protobuf",
        },
      },
      8_000,
      signal,
    );
    if (res.ok) return res.arrayBuffer();
    last = `TfNSW trip updates ${url} HTTP ${res.status}`;
    if (res.status !== 400 && res.status !== 404) break;
  }
  throw new Error(last);
}

export async function getDelaySnapshot(): Promise<DelaySnapshot> {
  const apiKey = getTfNswApiKey();
  if (!apiKey) {
    return {
      status: "unavailable",
      keyed: false,
      updates: [],
      onTime: 0,
      delayed: 0,
      reason: "Needs TFNSW_API_KEY for live trip updates.",
      updatedAt: Date.now(),
    };
  }

  try {
    const loaded = await serverCache.load("tfnsw:trip-updates", {
      ttlMs: 15_000,
      staleTtlMs: 90_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const batches = await Promise.all(
          TRIP_UPDATE_FEEDS.map(async (feed) => {
            try {
              const buffer = await fetchTripUpdateBuffer(feed.urls, apiKey, signal);
              return parseGtfsRtTripUpdates(buffer, feed.mode, feed.id);
            } catch {
              return [] as ParsedTripUpdate[];
            }
          }),
        );
        const updates = batches.flat();
        const delayed = updates.filter((update) => update.delaySec >= 300).length;
        const snap: DelaySnapshot = {
          status: updates.length ? "live" : "unavailable",
          keyed: true,
          updates,
          onTime: Math.max(0, updates.length - delayed),
          delayed,
          reason: updates.length ? undefined : "Trip updates returned no active trips",
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      status: "unavailable",
      keyed: true,
      updates: [],
      onTime: 0,
      delayed: 0,
      reason: err instanceof Error ? err.message : "Trip updates unavailable",
      updatedAt: Date.now(),
    };
  }
}

export function applyTripUpdates(
  vehicles: Vehicle[],
  updates: ParsedTripUpdate[],
  now = Date.now(),
): Vehicle[] {
  if (updates.length === 0) return vehicles;
  return vehicles.map((vehicle) => {
    if (vehicle.mode === "bus") return vehicle;
    const match = matchTripUpdate(vehicle, updates, now);
    if (!match) return vehicle;
    return {
      ...vehicle,
      delaySec: match.delaySec,
      tripId: match.tripId,
      nextStopId: match.nextStopId,
      nextStopEtaMin: match.nextStopEtaMin,
    };
  });
}

export function delaySummary(vehicles: Vehicle[]): {
  onTime: number;
  delayed: number;
} {
  let onTime = 0;
  let delayed = 0;
  for (const vehicle of vehicles) {
    if (vehicle.mode === "bus") continue;
    if (vehicle.delaySec >= 300) delayed += 1;
    else onTime += 1;
  }
  return { onTime, delayed };
}
