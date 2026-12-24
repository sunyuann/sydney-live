import type { WeatherCondition } from "@/lib/cityMood";

/** WMO weather interpretation codes → condition + label. */
export function interpretWeatherCode(code: number): {
  condition: WeatherCondition;
  label: string;
} {
  if (code === 0) return { condition: "clear", label: "Clear sky" };
  if (code === 1) return { condition: "clear", label: "Mainly clear" };
  if (code === 2) return { condition: "cloud", label: "Partly cloudy" };
  if (code === 3) return { condition: "cloud", label: "Overcast" };
  if (code === 45 || code === 48) return { condition: "cloud", label: "Fog" };
  if (code >= 51 && code <= 57) return { condition: "rain", label: "Drizzle" };
  if (code >= 61 && code <= 67) return { condition: "rain", label: "Rain" };
  if (code >= 71 && code <= 77) return { condition: "rain", label: "Snow" };
  if (code >= 80 && code <= 82) return { condition: "rain", label: "Rain showers" };
  if (code >= 85 && code <= 86) return { condition: "rain", label: "Snow showers" };
  if (code >= 95 && code <= 99) return { condition: "rain", label: "Thunderstorm" };
  return { condition: "unknown", label: "Unknown" };
}

export function windCompass(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[i]!;
}
