import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { normalizeBeaches } from "./normalize";
import type { BeachSnapshot } from "./types";

const cache = new TtlCache<BeachSnapshot>(10 * 60_000);
const BEACHWATCH_URL = "https://api.beachwatch.nsw.gov.au/public/sites/geojson";

export async function getBeachSnapshot(): Promise<BeachSnapshot> {
  return coalesce("beaches:nsw", loadBeachSnapshot);
}

async function loadBeachSnapshot(): Promise<BeachSnapshot> {
  const hit = cache.get();
  if (hit) return hit;
  try {
    const res = await fetch(BEACHWATCH_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`Beachwatch HTTP ${res.status}`);
    const sites = normalizeBeaches(await res.json());
    return cache.set({
      source: "live",
      updatedAt: Date.now(),
      sites,
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        source: "unavailable",
        reason: "Beachwatch delayed — holding the last sample set.",
      };
    }
    return {
      source: "unavailable",
      updatedAt: Date.now(),
      sites: [],
      reason:
        err instanceof Error ? err.message : "Beachwatch NSW is unavailable.",
    };
  }
}
