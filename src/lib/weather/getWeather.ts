import { buildDemoWeather } from "./demo";
import { fetchOpenMeteoWeather } from "./openMeteo";
import type { WeatherSnapshot } from "./types";

/**
 * Live Open-Meteo when reachable; otherwise deterministic demo fallback.
 */
export async function getWeatherSnapshot(): Promise<WeatherSnapshot> {
  try {
    return await fetchOpenMeteoWeather();
  } catch {
    return buildDemoWeather();
  }
}
