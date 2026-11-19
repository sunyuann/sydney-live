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
}

interface OpenMeteoResponse {
  current?: OpenMeteoCurrent;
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
    source: "live",
    updatedAt: Date.now(),
  };
}
