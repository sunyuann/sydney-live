import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { buildDemoSky } from "./demo";
import { fetchOpenMeteoSky } from "./openMeteo";
import type { SkyForecast } from "./types";

const cache = new TtlCache<SkyForecast>(8 * 60_000);

export async function getSkyForecast(at = new Date()): Promise<SkyForecast> {
  return coalesce("sky:sydney", () => loadSkyForecast(at));
}

async function loadSkyForecast(at = new Date()): Promise<SkyForecast> {
  const hit = cache.get();
  if (hit) {
    return {
      ...hit,
      nextEvent: buildDemoSky(at).nextEvent,
      featuredSunrise: buildDemoSky(at).featuredSunrise,
      featuredSunset: buildDemoSky(at).featuredSunset,
      today: buildDemoSky(at).today,
      tomorrow: buildDemoSky(at).tomorrow,
    };
  }
  try {
    return cache.set(await fetchOpenMeteoSky(at));
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        source: "unavailable",
        reason: "Sky feed delayed — holding the last live cloud profile.",
      };
    }
    const demo = buildDemoSky(at);
    return {
      ...demo,
      reason:
        err instanceof Error
          ? `Sky feed unavailable (${err.message})`
          : demo.reason,
    };
  }
}
