import type { Map as MapLibreMap } from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";
import { DEMO_LOOK } from "@/lib/demoLook";

/**
 * Drive MapLibre light + sky. Stage 1 demo leans golden sunset —
 * warm amber key light, soft peach horizon, less cold blue fog.
 */
export function applySunLighting(map: MapLibreMap, mood: CityMood): void {
  const elev = mood.solarElevationDeg;
  const golden = DEMO_LOOK.forceGoldenHour || mood.timeOfDay === "golden";

  const polar = golden
    ? 62
    : Math.max(14, Math.min(75, 90 - elev));
  // Low sun from the west for Sydney golden hour feel
  const azimuth = golden ? 275 : mood.solarAzimuthDeg;
  const intensity = golden
    ? 0.48
    : elev > 0
      ? 0.18 + Math.min(0.32, elev / 75)
      : 0.08 + Math.max(0, (elev + 18) / 55) * 0.14;

  const color = golden
    ? "#ffb060"
    : mood.timeOfDay === "dawn"
      ? "#e8c8b0"
      : mood.timeOfDay === "dusk"
        ? "#7888a8"
        : mood.timeOfDay === "night"
          ? "#5a7498"
          : "#b8c8d8";

  map.setLight({
    anchor: "map",
    color,
    intensity,
    position: [1.35, azimuth, polar],
  });

  if (golden) {
    map.setSky({
      "sky-color": "#1a1528",
      "sky-horizon-blend": 0.82,
      "horizon-color": "#ff9a4a",
      "horizon-fog-blend": 0.9,
      "fog-color": "#2a1810",
      "fog-ground-blend": 0.55,
      "atmosphere-blend": 0.85,
    });
    return;
  }

  map.setSky({
    "sky-color": "#0a1828",
    "sky-horizon-blend": 0.78,
    "horizon-color": "#1e3448",
    "horizon-fog-blend": 0.88,
    "fog-color": "#0c1824",
    "fog-ground-blend": 0.55,
    "atmosphere-blend": 0.7,
  });
}

/** Soft stylised massing — warm stone/amber for golden hour. */
export function buildingPaintForMood(mood: CityMood): {
  color: string;
  opacity: number;
} {
  const golden = DEMO_LOOK.forceGoldenHour || mood.timeOfDay === "golden";
  if (golden) return { color: "#c4a078", opacity: 0.62 };

  switch (mood.timeOfDay) {
    case "dawn":
      return { color: "#b8a898", opacity: 0.58 };
    case "dusk":
      return { color: "#6a7a90", opacity: 0.56 };
    case "night":
      return { color: "#4a5a6e", opacity: 0.52 };
    default:
      return { color: "#7a8fa3", opacity: 0.55 };
  }
}
