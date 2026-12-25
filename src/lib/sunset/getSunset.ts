import { serverCache } from "@/lib/serverCache";
import { buildDemoSunset } from "./demo";
import { fetchOpenMeteoSunset } from "./openMeteoClouds";
import type { SunsetForecast } from "./types";

export async function getSunsetForecast(): Promise<SunsetForecast> {
  try {
    const loaded = await serverCache.load("sunset:sydney", {
      ttlMs: 10 * 60_000,
      staleTtlMs: 40 * 60_000,
      timeoutMs: 8_000,
      fetcher: () => fetchOpenMeteoSunset(),
    });
    return loaded.value;
  } catch {
    return buildDemoSunset();
  }
}
