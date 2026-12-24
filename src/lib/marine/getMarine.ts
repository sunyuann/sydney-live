import { TtlCache } from "@/lib/cache";
import { buildDemoMarine } from "./demo";
import { fetchOpenMeteoMarine } from "./openMeteo";
import type { MarineSnapshot } from "./types";

const cache = new TtlCache<MarineSnapshot>(10 * 60_000);

export async function getMarineSnapshot(): Promise<MarineSnapshot> {
  const hit = cache.get();
  if (hit) return hit;
  try {
    const live = await fetchOpenMeteoMarine();
    return cache.set(live);
  } catch {
    const stale = cache.peek();
    if (stale) return { ...stale.value, source: stale.value.source };
    return buildDemoMarine();
  }
}
