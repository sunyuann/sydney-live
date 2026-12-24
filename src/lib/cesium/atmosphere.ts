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

  let fogDensity = 0.00042;
  if (weather === "cloud") fogDensity = 0.00078;
  if (weather === "rain") fogDensity = 0.00115;
  fogDensity += Math.min(0.0005, clouds / 100_000);
  fogDensity += Math.min(0.0004, rainMm / 4000);
  if (vis < 8000) fogDensity += 0.00035;
  if (mood.timeOfDay === "night") fogDensity += 0.00032;
  if (mood.timeOfDay === "golden") fogDensity += 0.00024;
  if (mood.timeOfDay === "dusk") fogDensity += 0.00038;
  fogDensity += 0.00012;

  let hueShift = 0;
  let saturationShift = 0.06;
  let brightnessShift = 0.02;
  if (mood.timeOfDay === "golden") {
    hueShift = -0.16;
    saturationShift = 0.34;
    brightnessShift = -0.02;
  } else if (mood.timeOfDay === "dusk") {
    hueShift = 0.08;
    saturationShift = -0.04;
    brightnessShift = -0.22;
  } else if (mood.timeOfDay === "night") {
    hueShift = -0.24;
    saturationShift = -0.04;
    brightnessShift = -0.48;
  } else if (mood.timeOfDay === "dawn") {
    hueShift = -0.1;
    saturationShift = 0.18;
    brightnessShift = -0.04;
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
