import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { normalizeAirQuality, type AirSnapshot } from "./normalize";

const cache = new TtlCache<AirSnapshot>(15 * 60_000);
const OBS_URL = "https://data.airquality.nsw.gov.au/api/Data/get_Observations";
const SITES_URL = "https://data.airquality.nsw.gov.au/api/Data/get_SiteDetails";

export async function getAirSnapshot(): Promise<AirSnapshot> {
  return coalesce("air:nsw", loadAirSnapshot);
}

async function loadAirSnapshot(): Promise<AirSnapshot> {
  const hit = cache.get();
  if (hit) return hit;
  try {
    const [obsRes, sitesRes] = await Promise.all([
      fetch(OBS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "",
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      }),
      fetch(SITES_URL, {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      }),
    ]);
    if (!obsRes.ok) throw new Error(`Air Quality NSW HTTP ${obsRes.status}`);
    const observations = await obsRes.json();
    const siteNames = new Map<number, string>();
    if (sitesRes.ok) {
      const sites = (await sitesRes.json()) as {
        Site_Id?: number;
        SiteName?: string;
      }[];
      if (Array.isArray(sites)) {
        for (const site of sites) {
          if (site.Site_Id != null && site.SiteName) {
            siteNames.set(site.Site_Id, site.SiteName);
          }
        }
      }
    }
    return cache.set({
      source: "live",
      updatedAt: Date.now(),
      regions: normalizeAirQuality(observations, siteNames),
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        source: "unavailable",
        reason: "Air Quality NSW delayed — holding the last hourly reading.",
      };
    }
    return {
      source: "unavailable",
      updatedAt: Date.now(),
      regions: [],
      reason:
        err instanceof Error ? err.message : "Air Quality NSW is unavailable.",
    };
  }
}
