import type { Map as MapLibreMap } from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";

/**
 * Drive MapLibre's classic light from Sydney solar position.
 * Softened + heavier fog for a dusk/night monitor aesthetic.
 */
export function applySunLighting(map: MapLibreMap, mood: CityMood): void {
  const elev = mood.solarElevationDeg;
  const above = elev > 0;
  const polar = Math.max(14, Math.min(75, 90 - elev));
  const intensity = above
    ? 0.18 + Math.min(0.32, elev / 75)
    : 0.08 + Math.max(0, (elev + 18) / 55) * 0.14;

  const color =
    mood.timeOfDay === "golden"
      ? "#e8a878"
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
    position: [1.35, mood.solarAzimuthDeg, polar],
  });

  // Bias toward cinematic fog even in daylight demo hours.
  const nightish =
    mood.timeOfDay === "night" ||
    mood.timeOfDay === "dusk" ||
    mood.timeOfDay === "golden" ||
    elev < 35;

  map.setSky({
    "sky-color": nightish ? "#050a12" : "#0a1828",
    "sky-horizon-blend": 0.78,
    "horizon-color": nightish ? "#162438" : "#1e3448",
    "horizon-fog-blend": 0.88,
    "fog-color": nightish ? "#080e18" : "#0c1824",
    "fog-ground-blend": nightish ? 0.72 : 0.55,
    "atmosphere-blend": nightish ? 0.92 : 0.7,
  });
}

/** Soft stylised massing colours — muted slate, not bright Minecraft. */
export function buildingPaintForMood(mood: CityMood): {
  color: string;
  opacity: number;
} {
  switch (mood.timeOfDay) {
    case "golden":
      return { color: "#9a7e68", opacity: 0.58 };
    case "dawn":
      return { color: "#7a8694", opacity: 0.55 };
    case "dusk":
      return { color: "#5a6a80", opacity: 0.56 };
    case "night":
      return { color: "#4a5a6e", opacity: 0.52 };
    default:
      return { color: "#5c6e80", opacity: 0.55 };
  }
}
