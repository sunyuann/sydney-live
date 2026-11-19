import type { Map as MapLibreMap } from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";

/**
 * Drive MapLibre's classic light from Sydney solar position.
 * Position is [radial, azimuthal° from north, polar° from zenith].
 */
export function applySunLighting(map: MapLibreMap, mood: CityMood): void {
  const elev = mood.solarElevationDeg;
  const above = elev > 0;
  const polar = Math.max(5, Math.min(85, 90 - elev));
  const intensity = above
    ? 0.35 + Math.min(0.55, elev / 60)
    : 0.12 + Math.max(0, (elev + 18) / 40) * 0.2;

  const color =
    mood.timeOfDay === "golden"
      ? "#ffb070"
      : mood.timeOfDay === "dawn"
        ? "#ffd0a8"
        : mood.timeOfDay === "dusk"
          ? "#8090c0"
          : mood.timeOfDay === "night"
            ? "#6a88b0"
            : "#fff4e8";

  map.setLight({
    anchor: "map",
    color,
    intensity,
    position: [1.15, mood.solarAzimuthDeg, polar],
  });

  map.setSky({
    "sky-color": mood.atmosphere.skyTint,
    "sky-horizon-blend": mood.timeOfDay === "night" ? 0.6 : 0.85,
    "horizon-color": mood.atmosphere.horizonTint,
    "horizon-fog-blend": 0.75,
    "fog-color": mood.atmosphere.skyTint,
    "fog-ground-blend": mood.timeOfDay === "night" ? 0.55 : 0.35,
    "atmosphere-blend":
      mood.timeOfDay === "day" ? 0.4 : mood.timeOfDay === "night" ? 0.85 : 0.7,
  });
}

export function buildingPaintForMood(mood: CityMood): {
  color: string;
  opacity: number;
} {
  switch (mood.timeOfDay) {
    case "golden":
      return { color: "#e8a868", opacity: 0.92 };
    case "dawn":
      return { color: "#d8c8b8", opacity: 0.9 };
    case "dusk":
      return { color: "#7a8aa8", opacity: 0.88 };
    case "night":
      return { color: "#9eb0c4", opacity: 0.85 };
    default:
      return { color: "#c8d4de", opacity: 0.9 };
  }
}
