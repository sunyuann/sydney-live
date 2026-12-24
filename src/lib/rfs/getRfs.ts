import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { normalizeRfsIncidents, type RfsSnapshot } from "./normalize";

const cache = new TtlCache<RfsSnapshot>(2 * 60_000);
const RFS_URL = "https://www.rfs.nsw.gov.au/feeds/majorIncidents.json";

export async function getRfsSnapshot(): Promise<RfsSnapshot> {
  return coalesce("rfs:nsw", loadRfsSnapshot);
}

async function loadRfsSnapshot(): Promise<RfsSnapshot> {
  const hit = cache.get();
  if (hit) return hit;
  try {
    const res = await fetch(RFS_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`NSW RFS HTTP ${res.status}`);
    const incidents = normalizeRfsIncidents(await res.json());
    return cache.set({
      source: "live",
      updatedAt: Date.now(),
      incidents,
      nearSydney: incidents.length,
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        source: "unavailable",
        reason: "RFS feed delayed — holding the last incident list.",
      };
    }
    return {
      source: "unavailable",
      updatedAt: Date.now(),
      incidents: [],
      nearSydney: 0,
      reason: err instanceof Error ? err.message : "NSW RFS feed unavailable.",
    };
  }
}
