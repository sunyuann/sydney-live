import { SYDNEY } from "@/lib/sydney";
import { interpretWeatherCode } from "./codes";
import type { WeatherSnapshot } from "./types";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

interface OpenMeteoCurrent {
  temperature_2m?: number;
  apparent_temperature?: number;
  weather_code?: number;
  wind_speed_10m?: number;
  wind_direction_10m?: number;
  cloud_cover?: number;
  cloud_cover_low?: number;
  cloud_cover_mid?: number;
  cloud_cover_high?: number;
  precipitation?: number;
  visibility?: number;
  uv_index?: number;
}

interface OpenMeteoResponse {
  current?: OpenMeteoCurrent;
}

function num(v: number | undefined, fallback: number): number {
  if (v == null || Number.isNaN(Number(v))) return fallback;
  return Number(v);
}

/**
 * Fetch live Sydney weather from Open-Meteo (free, keyless).
 */
export async function fetchOpenMeteoWeather(
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): Promise<WeatherSnapshot> {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set(
    "current",
    [
      "temperature_2m",
      "apparent_temperature",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "cloud_cover",
      "cloud_cover_low",
      "cloud_cover_mid",
      "cloud_cover_high",
      "precipitation",
      "visibility",
      "uv_index",
    ].join(","),
  );
  url.searchParams.set("timezone", "Australia/Sydney");
  url.searchParams.set("wind_speed_unit", "kmh");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }

  const data = (await res.json()) as OpenMeteoResponse;
  const cur = data.current;
  if (!cur || cur.temperature_2m == null) {
    throw new Error("Open-Meteo missing current observations");
  }

  const code = Number(cur.weather_code ?? 0);
  const { condition, label } = interpretWeatherCode(code);

  return {
    condition,
    label,
    tempC: Math.round(Number(cur.temperature_2m) * 10) / 10,
    feelsLikeC:
      Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m) * 10) /
      10,
    windKmh: Math.round(Number(cur.wind_speed_10m ?? 0)),
    windDirDeg: Math.round(Number(cur.wind_direction_10m ?? 0)),
    cloudCover: Math.round(num(cur.cloud_cover, 0)),
    cloudCoverLow: Math.round(num(cur.cloud_cover_low, 0)),
    cloudCoverMid: Math.round(num(cur.cloud_cover_mid, 0)),
    cloudCoverHigh: Math.round(num(cur.cloud_cover_high, 0)),
    precipitationMm: Math.round(num(cur.precipitation, 0) * 10) / 10,
    visibilityM: Math.round(num(cur.visibility, 20000)),
    uvIndex: Math.round(num(cur.uv_index, 0) * 10) / 10,
    source: "live",
    updatedAt: Date.now(),
  };
}
