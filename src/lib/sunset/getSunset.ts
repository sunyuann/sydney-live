import { buildDemoSunset } from "./demo";
import { fetchOpenMeteoSunset } from "./openMeteoClouds";
import type { SunsetForecast } from "./types";

export async function getSunsetForecast(): Promise<SunsetForecast> {
  try {
    return await fetchOpenMeteoSunset();
  } catch {
    return buildDemoSunset();
  }
}
