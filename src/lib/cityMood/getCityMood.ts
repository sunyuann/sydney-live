import { getPosition } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import { DEMO_LOOK } from "@/lib/demoLook";
import type {
  CityAtmosphere,
  CityMood,
  TimeOfDay,
  WeatherPlaceholder,
  NetworkHealth,
} from "./types";

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function classifyTimeOfDay(elevationDeg: number): TimeOfDay {
  if (elevationDeg < -6) return "night";
  if (elevationDeg < 0) return "dusk";
  if (elevationDeg < 8) return "golden";
  if (elevationDeg < 18) return "dawn";
  return "day";
}

function atmosphereFor(
  timeOfDay: TimeOfDay,
  elevationDeg: number,
): CityAtmosphere {
  switch (timeOfDay) {
    case "day":
      return {
        label: "Harbour daylight",
        ambientIntensity: 0.35,
        glowWarmth: 0.25,
        skyTint: "#7eb8d4",
        horizonTint: "#c9e4f0",
        buildingTint: "#d6e2ea",
        overlayTint: "rgba(12, 28, 40, 0.12)",
      };
    case "dawn":
      return {
        label: "Morning lift",
        ambientIntensity: 0.45,
        glowWarmth: 0.55,
        skyTint: "#8aa8c8",
        horizonTint: "#f0c9a0",
        buildingTint: "#e8d8c8",
        overlayTint: "rgba(40, 28, 20, 0.18)",
      };
    case "golden":
      return {
        label: DEMO_LOOK.label,
        ambientIntensity: 0.58,
        glowWarmth: 0.95,
        skyTint: "#2a1828",
        horizonTint: "#ff9a4a",
        buildingTint: "#f0b070",
        overlayTint: "rgba(60, 28, 8, 0.22)",
      };
    case "dusk":
      return {
        label: "Blue hour",
        ambientIntensity: 0.7,
        glowWarmth: 0.4,
        skyTint: "#0c1a2e",
        horizonTint: "#3a5080",
        buildingTint: "#6a7a98",
        overlayTint: "rgba(4, 12, 28, 0.42)",
      };
    case "night":
    default: {
      const depth = clamp01((-elevationDeg - 6) / 20);
      return {
        label: "City night",
        ambientIntensity: 0.78 + depth * 0.12,
        glowWarmth: 0.18,
        skyTint: "#050b14",
        horizonTint: "#102038",
        buildingTint: "#8aa0b8",
        overlayTint: `rgba(2, 8, 18, ${0.45 + depth * 0.15})`,
      };
    }
  }
}

export interface GetCityMoodOptions {
  at?: Date;
  lat?: number;
  lng?: number;
  weather?: WeatherPlaceholder;
  networkHealth?: NetworkHealth;
  sunsetScore?: number | null;
}

/**
 * Snapshot of Sydney's current atmospheric mood.
 * Weather / sunset score remain placeholders until later stages.
 * `networkHealth` is driven by Stage 2 transit. Sound can subscribe via `subscribeCityMood`.
 */
export function getCityMood(options: GetCityMoodOptions = {}): CityMood {
  const at = options.at ?? new Date();
  const lat = options.lat ?? SYDNEY.lat;
  const lng = options.lng ?? SYDNEY.lng;
  // suncalc v2+: altitude & azimuth already in degrees (azimuth clockwise from north).
  const pos = getPosition(at, lat, lng);
  const solarElevationDeg = pos.altitude;
  const solarAzimuthDeg = ((pos.azimuth % 360) + 360) % 360;
  const realTimeOfDay = classifyTimeOfDay(solarElevationDeg);
  // Stage 1 demo presents a golden sunset look; solar numbers stay real.
  const timeOfDay: TimeOfDay = DEMO_LOOK.forceGoldenHour
    ? "golden"
    : realTimeOfDay;

  return {
    at,
    lat,
    lng,
    timeOfDay,
    solarElevationDeg,
    solarAzimuthDeg,
    weather: options.weather ?? "clear",
    sunsetScore: options.sunsetScore ?? null,
    networkHealth: options.networkHealth ?? "demo",
    atmosphere: atmosphereFor(timeOfDay, solarElevationDeg),
  };
}
