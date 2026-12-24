import { getPosition } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import { DEMO_LOOK } from "@/lib/demoLook";
import type {
  CityAtmosphere,
  CityMood,
  TimeOfDay,
  WeatherCondition,
  WeatherNow,
  SunsetNow,
  NetworkHealth,
} from "./types";

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function classifyTimeOfDay(
  elevationDeg: number,
  azimuthDeg: number,
): TimeOfDay {
  if (elevationDeg < -6) return "night";
  if (elevationDeg < 0) return "dusk";
  const evening = azimuthDeg >= 180;
  if (elevationDeg < 8) return "golden";
  // Low evening sun is still golden hour; morning stays "dawn".
  if (elevationDeg < 14 && evening) return "golden";
  if (elevationDeg < 18) return evening ? "day" : "dawn";
  return "day";
}

function atmosphereFor(
  timeOfDay: TimeOfDay,
  elevationDeg: number,
  weather: WeatherCondition,
): CityAtmosphere {
  let base: CityAtmosphere;
  switch (timeOfDay) {
    case "day":
      base = {
        label: "Harbour daylight",
        ambientIntensity: 0.35,
        glowWarmth: 0.25,
        skyTint: "#7eb8d4",
        horizonTint: "#c9e4f0",
        buildingTint: "#d6e2ea",
        overlayTint: "rgba(12, 28, 40, 0.12)",
      };
      break;
    case "dawn":
      base = {
        label: "Morning lift",
        ambientIntensity: 0.45,
        glowWarmth: 0.55,
        skyTint: "#8aa8c8",
        horizonTint: "#f0c9a0",
        buildingTint: "#e8d8c8",
        overlayTint: "rgba(40, 28, 20, 0.18)",
      };
      break;
    case "golden":
      base = {
        label: DEMO_LOOK.label,
        ambientIntensity: 0.58,
        glowWarmth: 0.95,
        skyTint: "#2a1528",
        horizonTint: "#ff9a4a",
        buildingTint: "#f0b070",
        overlayTint: "rgba(60, 28, 8, 0.22)",
      };
      break;
    case "dusk":
      base = {
        label: "Blue hour",
        ambientIntensity: 0.7,
        glowWarmth: 0.4,
        skyTint: "#0c1a2e",
        horizonTint: "#3a5080",
        buildingTint: "#6a7a98",
        overlayTint: "rgba(4, 12, 28, 0.42)",
      };
      break;
    case "night":
    default: {
      const depth = clamp01((-elevationDeg - 6) / 20);
      base = {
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

  return applyWeatherToAtmosphere(base, weather);
}

/** Greyer, cooler wash when overcast / rain — keeps stage demo readable. */
function applyWeatherToAtmosphere(
  base: CityAtmosphere,
  weather: WeatherCondition,
): CityAtmosphere {
  if (weather === "clear" || weather === "unknown") return base;

  if (weather === "cloud") {
    return {
      ...base,
      label: `${base.label} · overcast`,
      glowWarmth: base.glowWarmth * 0.55,
      ambientIntensity: Math.min(1, base.ambientIntensity + 0.12),
      skyTint: mixHex(base.skyTint, "#4a5568", 0.45),
      horizonTint: mixHex(base.horizonTint, "#8a9098", 0.5),
      buildingTint: mixHex(base.buildingTint, "#9aa0a8", 0.4),
      overlayTint: "rgba(28, 32, 40, 0.32)",
    };
  }

  // rain
  return {
    ...base,
    label: `${base.label} · rain`,
    glowWarmth: base.glowWarmth * 0.35,
    ambientIntensity: Math.min(1, base.ambientIntensity + 0.18),
    skyTint: mixHex(base.skyTint, "#3a4558", 0.55),
    horizonTint: mixHex(base.horizonTint, "#6a7380", 0.55),
    buildingTint: mixHex(base.buildingTint, "#8a929c", 0.5),
    overlayTint: "rgba(20, 28, 38, 0.42)",
  };
}

function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return a;
  const m = (i: number) => Math.round(pa[i]! + (pb[i]! - pa[i]!) * t);
  return `#${[m(0), m(1), m(2)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function parseHex(hex: string): [number, number, number] | null {
  const h = hex.replace("#", "");
  if (h.length !== 6) return null;
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export interface GetCityMoodOptions {
  at?: Date;
  lat?: number;
  lng?: number;
  weather?: WeatherCondition;
  weatherNow?: WeatherNow | null;
  networkHealth?: NetworkHealth;
  sunsetScore?: number | null;
  sunsetNow?: SunsetNow | null;
}

/**
 * Snapshot of Sydney's atmospheric mood.
 * Stage 2: networkHealth. Stage 3: weather. Stage 4: sunsetScore / sunsetNow.
 */
export function getCityMood(options: GetCityMoodOptions = {}): CityMood {
  const at = options.at ?? new Date();
  const lat = options.lat ?? SYDNEY.lat;
  const lng = options.lng ?? SYDNEY.lng;
  const pos = getPosition(at, lat, lng);
  const solarElevationDeg = pos.altitude;
  const solarAzimuthDeg = ((pos.azimuth % 360) + 360) % 360;
  const realTimeOfDay = classifyTimeOfDay(solarElevationDeg, solarAzimuthDeg);
  const timeOfDay: TimeOfDay = DEMO_LOOK.forceGoldenHour
    ? "golden"
    : realTimeOfDay;

  const weatherNow = options.weatherNow ?? null;
  const weather: WeatherCondition =
    options.weather ?? weatherNow?.condition ?? "clear";
  const sunsetNow = options.sunsetNow ?? null;

  return {
    at,
    lat,
    lng,
    timeOfDay,
    solarElevationDeg,
    solarAzimuthDeg,
    weather,
    weatherNow,
    sunsetScore: options.sunsetScore ?? sunsetNow?.score ?? null,
    sunsetNow,
    networkHealth: options.networkHealth ?? "demo",
    atmosphere: atmosphereFor(timeOfDay, solarElevationDeg, weather),
  };
}
