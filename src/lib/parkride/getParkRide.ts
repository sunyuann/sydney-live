import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";
import { normalizeParkRide, type ParkRideSnapshot } from "./normalize";

const cache = new TtlCache<ParkRideSnapshot>(90_000);
const FULL_LIST = "https://api.transport.nsw.gov.au/v1/carpark/full-list";
const LIST = "https://api.transport.nsw.gov.au/v1/carpark";

async function fetchPark(url: string, apiKey: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      Authorization: `apikey ${apiKey}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`TfNSW carpark HTTP ${res.status}`);
  return res.json();
}

export async function getParkRideSnapshot(): Promise<ParkRideSnapshot> {
  return coalesce("parkride:tfnsw", loadParkRideSnapshot);
}

async function loadParkRideSnapshot(): Promise<ParkRideSnapshot> {
  const apiKey = getTfNswApiKey();
  if (!apiKey) {
    return {
      source: "unavailable",
      keyed: false,
      updatedAt: Date.now(),
      facilities: [],
      reason: "Needs TFNSW_API_KEY for Park&Ride occupancy.",
    };
  }
  const hit = cache.get();
  if (hit) return hit;
  try {
    let payload: unknown;
    try {
      payload = await fetchPark(FULL_LIST, apiKey);
    } catch {
      payload = await fetchPark(LIST, apiKey);
    }
    let facilities = normalizeParkRide(payload);
    if (!facilities.length) {
      const list = normalizeParkRide(await fetchPark(LIST, apiKey));
      const detailed = await Promise.all(
        list.slice(0, 24).map(async (facility) => {
          try {
            const one = normalizeParkRide(
              await fetchPark(`${LIST}?facility=${encodeURIComponent(facility.id)}`, apiKey),
            );
            return one[0] ?? facility;
          } catch {
            return facility;
          }
        }),
      );
      facilities = detailed;
    }
    return cache.set({
      source: "live",
      keyed: true,
      updatedAt: Date.now(),
      facilities,
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        reason: "Park&Ride delayed — holding the last occupancy snapshot.",
      };
    }
    return {
      source: "unavailable",
      keyed: true,
      updatedAt: Date.now(),
      facilities: [],
      reason: err instanceof Error ? err.message : "Park&Ride unavailable.",
    };
  }
}
