import type { Map as MapLibreMap } from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";

/**
 * Drive MapLibre's classic light from Sydney solar position.
 * Position is [radial, azimuthal° from north, polar° from zenith].
 * Softened for a dusk/night monitor aesthetic.
 */
export function applySunLighting(map: MapLibreMap, mood: CityMood): void {
  const elev = mood.solarElevationDeg;
  const above = elev > 0;
  const polar = Math.max(12, Math.min(78, 90 - elev));
  const intensity = above
    ? 0.22 + Math.min(0.38, elev / 70)
    : 0.1 + Math.max(0, (elev + 18) / 50) * 0.16;

  const color =
    mood.timeOfDay === "golden"
      ? "#ffb070"
      : mood.timeOfDay === "dawn"
        ? "#ffd0a8"
        : mood.timeOfDay === "dusk"
          ? "#8090c0"
          : mood.timeOfDay === "night"
            ? "#6a88b0"
            : "#d8e4f0";

  map.setLight({
    anchor: "map",
    color,
    intensity,
    position: [1.25, mood.solarAzimuthDeg, polar],
  });

  const nightish =
    mood.timeOfDay === "night" ||
    mood.timeOfDay === "dusk" ||
    mood.timeOfDay === "golden";

  map.setSky({
    "sky-color": nightish ? "#060c16" : mood.atmosphere.skyTint,
    "sky-horizon-blend": nightish ? 0.72 : 0.85,
    "horizon-color": nightish ? "#1a2a40" : mood.atmosphere.horizonTint,
    "horizon-fog-blend": 0.82,
    "fog-color": nightish ? "#0a1420" : mood.atmosphere.skyTint,
    "fog-ground-blend": nightish ? 0.62 : 0.4,
    "atmosphere-blend": nightish ? 0.88 : 0.55,
  });
}

/** Soft stylised massing colours — not bright Minecraft blocks. */
export function buildingPaintForMood(mood: CityMood): {
  color: string;
  opacity: number;
} {
  switch (mood.timeOfDay) {
    case "golden":
      return { color: "#c49a72", opacity: 0.72 };
    case "dawn":
      return { color: "#a8b0bc", opacity: 0.68 };
    case "dusk":
      return { color: "#6e7e96", opacity: 0.7 };
    case "night":
      return { color: "#5c6e82", opacity: 0.62 };
    default:
      return { color: "#7a8fa3", opacity: 0.68 };
  }
}
