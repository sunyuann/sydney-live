import type { CityMood } from "@/lib/cityMood";
import { isWeatherMoodEnabled } from "@/lib/sceneFlags";

export interface CesiumAtmosphereLook {
  fogDensity: number;
  fogEnabled: boolean;
  hueShift: number;
  saturationShift: number;
  brightnessShift: number;
  skyBrightness: number;
}

/** Map live Sydney weather + sun into Cesium sky / fog numbers. */
export function cesiumLookForMood(mood: CityMood): CesiumAtmosphereLook {
  const weatherOn = isWeatherMoodEnabled();
  const weather = weatherOn ? mood.weather : "clear";
  const clouds = weatherOn ? (mood.weatherNow?.cloudCover ?? 0) : 0;
  const rainMm = weatherOn ? (mood.weatherNow?.precipitationMm ?? 0) : 0;
  const vis = weatherOn ? (mood.weatherNow?.visibilityM ?? 24000) : 24000;

  let fogDensity = 0.00018;
  if (weather === "cloud") fogDensity = 0.00042;
  if (weather === "rain") fogDensity = 0.0007;
  fogDensity += Math.min(0.0005, clouds / 100_000);
  fogDensity += Math.min(0.0004, rainMm / 4000);
  if (vis < 8000) fogDensity += 0.00035;

  let hueShift = 0;
  let saturationShift = 0;
  let brightnessShift = 0;
  if (mood.timeOfDay === "golden") {
    hueShift = -0.04;
    saturationShift = 0.18;
    brightnessShift = 0.04;
  } else if (mood.timeOfDay === "dusk") {
    hueShift = -0.08;
    saturationShift = -0.05;
    brightnessShift = -0.12;
  } else if (mood.timeOfDay === "night") {
    hueShift = -0.12;
    saturationShift = -0.18;
    brightnessShift = -0.28;
  } else if (mood.timeOfDay === "dawn") {
    hueShift = -0.03;
    saturationShift = 0.08;
  }

  if (weather === "cloud") {
    saturationShift -= 0.16;
    brightnessShift -= 0.06;
  }
  if (weather === "rain") {
    saturationShift -= 0.24;
    brightnessShift -= 0.1;
  }

  return {
    fogDensity,
    fogEnabled: true,
    hueShift,
    saturationShift,
    brightnessShift,
    skyBrightness: mood.timeOfDay === "night" ? 0.35 : 1,
  };
}
