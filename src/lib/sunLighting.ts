import type { Map as MapLibreMap } from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";
import { DEMO_LOOK } from "@/lib/demoLook";
import { isWeatherMoodEnabled } from "@/lib/sceneFlags";

/**
 * Drive MapLibre light + sky. Weather greys the key light / fog when
 * overcast or raining, even under Stage 1 golden-hour demo bias.
 */
export function applySunLighting(map: MapLibreMap, mood: CityMood): void {
  const elev = mood.solarElevationDeg;
  const golden = DEMO_LOOK.forceGoldenHour || mood.timeOfDay === "golden";
  const weather = isWeatherMoodEnabled() ? mood.weather : "clear";
  const wet = weather === "rain" || weather === "cloud";

  const polar = golden
    ? wet
      ? 55
      : 62
    : Math.max(14, Math.min(75, 90 - elev));
  const azimuth = golden ? 275 : mood.solarAzimuthDeg;
  let intensity = golden
    ? 0.48
    : elev > 0
      ? 0.18 + Math.min(0.32, elev / 75)
      : 0.08 + Math.max(0, (elev + 18) / 55) * 0.14;

  if (weather === "cloud") intensity *= 0.72;
  if (weather === "rain") intensity *= 0.55;

  let color = golden
    ? "#ffb060"
    : mood.timeOfDay === "dawn"
      ? "#e8c8b0"
      : mood.timeOfDay === "dusk"
        ? "#7888a8"
        : mood.timeOfDay === "night"
          ? "#5a7498"
          : "#b8c8d8";

  if (weather === "cloud") color = golden ? "#c8b0a0" : "#9aa8b8";
  if (weather === "rain") color = golden ? "#a8a098" : "#7a8898";

  map.setLight({
    anchor: "map",
    color,
    intensity,
    position: [1.35, azimuth, polar],
  });

  if (mood.timeOfDay === "night") {
    map.setSky({
      "sky-color": "#03060e",
      "sky-horizon-blend": 0.62,
      "horizon-color": wet ? "#1a2838" : "#24364c",
      "horizon-fog-blend": 0.7,
      "fog-color": "#071018",
      "fog-ground-blend": 0.72,
      "atmosphere-blend": 0.92,
    });
    return;
  }

  if (mood.timeOfDay === "dusk") {
    map.setSky({
      "sky-color": "#120e22",
      "sky-horizon-blend": 0.58,
      "horizon-color": wet ? "#6a5060" : "#ff7a58",
      "horizon-fog-blend": 0.62,
      "fog-color": "#1a1220",
      "fog-ground-blend": 0.68,
      "atmosphere-blend": 0.94,
    });
    return;
  }

  if (golden || mood.timeOfDay === "dawn") {
    map.setSky({
      "sky-color": wet ? "#241820" : "#2a1830",
      "sky-horizon-blend": 0.52,
      "horizon-color": wet ? "#c48858" : "#ff9a42",
      "horizon-fog-blend": 0.48,
      "fog-color": wet ? "#3a281c" : "#4a2814",
      "fog-ground-blend": 0.58,
      "atmosphere-blend": 0.96,
    });
    return;
  }

  map.setSky({
    "sky-color": wet ? "#1a2430" : "#163048",
    "sky-horizon-blend": 0.6,
    "horizon-color": wet ? "#7a8c9c" : "#8eb4cc",
    "horizon-fog-blend": 0.55,
    "fog-color": wet ? "#24303c" : "#1c3044",
    "fog-ground-blend": 0.62,
    "atmosphere-blend": wet ? 0.9 : 0.86,
  });
}

/** Soft stylised massing — greyer stone when wet. */
export function buildingPaintForMood(mood: CityMood): {
  color: string;
  opacity: number;
} {
  const golden = DEMO_LOOK.forceGoldenHour || mood.timeOfDay === "golden";
  const weather = isWeatherMoodEnabled() ? mood.weather : "clear";
  const wet = weather === "rain" || weather === "cloud";

  if (golden) {
    if (weather === "rain") return { color: "#8a8490", opacity: 0.58 };
    if (weather === "cloud") return { color: "#a89888", opacity: 0.6 };
    return { color: "#c4a078", opacity: 0.62 };
  }

  switch (mood.timeOfDay) {
    case "dawn":
      return { color: wet ? "#9a9890" : "#b8a898", opacity: 0.58 };
    case "dusk":
      return { color: wet ? "#5a6470" : "#6a7a90", opacity: 0.56 };
    case "night":
      return { color: wet ? "#3a4450" : "#4a5a6e", opacity: 0.52 };
    default:
      return { color: wet ? "#6a7888" : "#7a8fa3", opacity: 0.55 };
  }
}
