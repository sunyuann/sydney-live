import { serverCache } from "@/lib/serverCache";
import { buildDemoWeather } from "./demo";
import { fetchOpenMeteoWeather } from "./openMeteo";
import type { WeatherSnapshot } from "./types";

/**
 * Live Open-Meteo when reachable; otherwise deterministic demo fallback.
 */
export async function getWeatherSnapshot(): Promise<WeatherSnapshot> {
  try {
    const loaded = await serverCache.load("weather:sydney", {
      ttlMs: 5 * 60_000,
      staleTtlMs: 30 * 60_000,
      timeoutMs: 8_000,
      fetcher: () => fetchOpenMeteoWeather(),
    });
    return loaded.value;
  } catch {
    return buildDemoWeather();
  }
}
