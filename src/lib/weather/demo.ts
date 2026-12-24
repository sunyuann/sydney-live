import type { WeatherSnapshot } from "./types";

/**
 * Deterministic demo weather when Open-Meteo is unreachable.
 * Mild Sydney harbour day — clear enough to keep the golden look readable.
 */
export function buildDemoWeather(at = Date.now()): WeatherSnapshot {
  // Gentle diurnal wobble so demo feels alive
  const hour = new Date(at).getHours() + new Date(at).getMinutes() / 60;
  const wave = Math.sin(((hour - 6) / 12) * Math.PI);
  const tempC = Math.round((18 + wave * 6) * 10) / 10;
  const feelsLikeC = Math.round((tempC - 0.6) * 10) / 10;

  return {
    condition: "clear",
    label: "Clear · demo",
    tempC,
    feelsLikeC,
    windKmh: Math.round(12 + Math.abs(wave) * 8),
    windDirDeg: 160,
    cloudCover: 12,
    cloudCoverLow: 4,
    cloudCoverMid: 8,
    cloudCoverHigh: 10,
    precipitationMm: 0,
    visibilityM: 24000,
    uvIndex: Math.max(0, Math.round(wave * 8 * 10) / 10),
    source: "demo",
    updatedAt: at,
  };
}
