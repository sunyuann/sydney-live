import { serverCache } from "@/lib/serverCache";
import { buildDemoMarine } from "./demo";
import { fetchOpenMeteoMarine } from "./openMeteo";
import type { MarineSnapshot } from "./types";

export async function getMarineSnapshot(): Promise<MarineSnapshot> {
  try {
    const loaded = await serverCache.load("marine:sydney", {
      ttlMs: 10 * 60_000,
      staleTtlMs: 40 * 60_000,
      timeoutMs: 8_000,
      fetcher: () => fetchOpenMeteoMarine(),
    });
    return loaded.value;
  } catch {
    return buildDemoMarine();
  }
}
