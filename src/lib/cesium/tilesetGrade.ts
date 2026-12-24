import type { CityMood } from "@/lib/cityMood";
import { isWeatherMoodEnabled } from "@/lib/sceneFlags";

export interface TilesetGrade {
  exposure: number;
  warm: number;
  night: number;
  dusk: number;
  saturation: number;
}

/**
 * Colour-grade Google Photorealistic 3D Tiles, whose textures are baked daylight.
 * Night exposure stays in the 0.28–0.42 band so terrain drops while highlights linger.
 */
export function tilesetGradeForMood(mood: CityMood): TilesetGrade {
  const weatherOn = isWeatherMoodEnabled();
  const weather = weatherOn ? mood.weather : "clear";
  let exposure = 1;
  let warm = 0;
  let night = 0;
  let dusk = 0;
  let saturation = 1;

  switch (mood.timeOfDay) {
    case "dawn":
      exposure = 0.86;
      warm = 0.42;
      saturation = 0.96;
      break;
    case "golden":
      exposure = 0.94;
      warm = 0.82;
      saturation = 1.08;
      break;
    case "dusk":
      exposure = 0.62;
      warm = 0.38;
      dusk = 0.72;
      night = 0.28;
      saturation = 0.92;
      break;
    case "night":
      exposure = 0.34;
      night = 1;
      saturation = 0.78;
      break;
    default:
      exposure = 1;
      saturation = 1;
  }

  if (weather === "cloud") {
    exposure *= 0.9;
    saturation *= 0.86;
  }
  if (weather === "rain") {
    exposure *= 0.82;
    saturation *= 0.78;
  }

  return { exposure, warm, night, dusk, saturation };
}

export const TILESET_GRADE_FRAGMENT = `
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
  vec3 color = material.diffuse;
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  vec3 grey = vec3(luma);
  color = mix(grey, color, u_saturation);

  vec3 golden = color * vec3(1.14, 0.94, 0.68);
  golden = mix(golden, vec3(1.0, 0.76, 0.38) * max(luma, 0.18), 0.22);
  golden *= 0.96;

  vec3 duskTint = mix(color * vec3(0.92, 0.62, 0.58), color * vec3(0.55, 0.58, 0.86), 0.45);

  vec3 shadows = color * vec3(0.36, 0.44, 0.78);
  vec3 highlights = mix(color, vec3(luma) * vec3(1.16, 0.94, 0.68), 0.4);
  float highlight = smoothstep(0.30, 0.84, luma);
  vec3 nightTint = mix(shadows, highlights, highlight);

  vec3 graded = color;
  graded = mix(graded, golden, u_warm);
  graded = mix(graded, duskTint, u_dusk);
  graded = mix(graded, nightTint, u_night);
  material.diffuse = graded * u_exposure;
}
`;
