import type {
  Map as MapLibreMap,
  GeoJSONSource,
  ExpressionSpecification,
  FilterSpecification,
} from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";
import { LANDMARKS } from "@/lib/landmarks";
import { buildingPaintForMood } from "@/lib/sunLighting";
import { isWeatherMoodEnabled } from "@/lib/sceneFlags";

export const BUILDING_LAYER_ID = "sydney-3d-buildings";
export const LANDMARK_SOURCE_ID = "sydney-landmarks";
export const LANDMARK_GLOW_LAYER_ID = "sydney-landmark-glow";
export const LANDMARK_HALO_LAYER_ID = "sydney-landmark-halo";
export const LANDMARK_CORE_LAYER_ID = "sydney-landmark-core";

/** Golden-hour city palette — warm amber harbour, soft peach haze. */
const BASE_PAINT: Record<string, Record<string, unknown>> = {
  background: { "background-color": "#1c1410" },
  water: {
    "fill-color": "#14344a",
    "fill-opacity": 1,
    "fill-antialias": true,
  },
  waterway: {
    "line-color": "#6d8496",
    "line-opacity": 0.5,
  },
  landcover_grass: {
    "fill-color": "#242018",
    "fill-opacity": 0.4,
  },
  landcover_wood: {
    "fill-color": "#1e1c14",
    "fill-opacity": 0.4,
  },
  park: {
    "fill-color": "#262218",
    "fill-opacity": 0.45,
  },
  landuse_residential: {
    "fill-color": "#1c1612",
    "fill-opacity": 0.5,
  },
};

const ROAD_LINE_COLOR = "#3a322c";
const ROAD_CASING_COLOR = "#1e1814";
const LABEL_COLOR = "#d4b090";
const LABEL_HALO = "#1c1410";

function safeSetPaint(
  map: MapLibreMap,
  layerId: string,
  prop: string,
  value: unknown,
): void {
  if (!map.getLayer(layerId)) return;
  try {
    map.setPaintProperty(layerId, prop as never, value as never);
  } catch {
    /* layer type mismatch — skip */
  }
}

function safeSetLayout(
  map: MapLibreMap,
  layerId: string,
  prop: string,
  value: unknown,
): void {
  if (!map.getLayer(layerId)) return;
  try {
    map.setLayoutProperty(layerId, prop as never, value as never);
  } catch {
    /* ignore */
  }
}

/** Mute / recolour OpenFreeMap dark into a golden-hour harbour look. */
export function applyCityBaseStyle(map: MapLibreMap): void {
  for (const [id, props] of Object.entries(BASE_PAINT)) {
    for (const [prop, value] of Object.entries(props)) {
      safeSetPaint(map, id, prop, value);
    }
  }

  const style = map.getStyle();
  for (const layer of style.layers ?? []) {
    const id = layer.id;

    if (id === "building" || id.startsWith("building")) {
      safeSetLayout(map, id, "visibility", "none");
    }

    if (
      layer.type === "line" &&
      (id.includes("road") ||
        id.includes("bridge") ||
        id.includes("tunnel") ||
        id.includes("highway") ||
        id.includes("path") ||
        id.includes("street"))
    ) {
      // Hide minor road noise; keep only major arteries faintly.
      const minor =
        id.includes("minor") ||
        id.includes("service") ||
        id.includes("path") ||
        id.includes("pedestrian") ||
        id.includes("track") ||
        id.includes("pier");
      if (minor) {
        safeSetLayout(map, id, "visibility", "none");
        continue;
      }
      if (id.includes("casing") || id.includes("case")) {
        safeSetPaint(map, id, "line-color", ROAD_CASING_COLOR);
        safeSetPaint(map, id, "line-opacity", 0.22);
      } else {
        safeSetPaint(map, id, "line-color", ROAD_LINE_COLOR);
        safeSetPaint(map, id, "line-opacity", 0.4);
      }
    }

    if (layer.type === "symbol") {
      // Keep harbour / water names and only the largest place labels.
      const waterName =
        id.includes("water") || id.includes("harbour") || id.includes("bay");
      const majorPlace =
        id.includes("place_city") ||
        id.includes("place_town") ||
        id === "place_city" ||
        id === "place_town";
      if (!waterName && !majorPlace) {
        safeSetLayout(map, id, "visibility", "none");
      } else {
        safeSetPaint(map, id, "text-color", LABEL_COLOR);
        safeSetPaint(map, id, "text-halo-color", LABEL_HALO);
        safeSetPaint(map, id, "text-halo-width", 1.4);
        safeSetPaint(map, id, "text-opacity", waterName ? 0.38 : 0.22);
        safeSetPaint(map, id, "icon-opacity", 0.18);
      }
    }

    if (
      id.includes("rail") ||
      id.includes("aeroway") ||
      id.includes("boundary") ||
      id.includes("housenumber") ||
      id.includes("poi") ||
      id.includes("landcover_wood") ||
      id.includes("landcover_ice") ||
      id.includes("landcover_glacier")
    ) {
      safeSetLayout(map, id, "visibility", "none");
    }
  }
}

/**
 * Extrude only larger massing — filter out tiny footprints that read as noise.
 */
export function ensureStylisedBuildings(map: MapLibreMap, mood: CityMood): void {
  const paint = buildingPaintForMood(mood);

  if (map.getLayer("building")) {
    safeSetLayout(map, "building", "visibility", "none");
  }

  const heightExpr = [
    "case",
    ["has", "render_height"],
    ["to-number", ["get", "render_height"]],
    ["has", "height"],
    ["to-number", ["get", "height"]],
    0,
  ] as ExpressionSpecification;

  // Stricter: prefer tall massing; unknown-height footprints only at close zoom.
  const filter = [
    "all",
    ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false],
    [
      "any",
      [">", heightExpr, 24],
      ["all", [">=", ["zoom"], 14.8], [">", heightExpr, 14]],
      [
        "all",
        ["!", ["has", "render_height"]],
        ["!", ["has", "height"]],
        [">=", ["zoom"], 16],
      ],
    ],
  ] as FilterSpecification;

  // Warm stone → lit amber towers (no cold blue massing)
  const colorRamp: ExpressionSpecification = [
    "interpolate",
    ["linear"],
    heightExpr,
    14,
    paint.color,
    60,
    "#d0a878",
    140,
    "#e0b888",
    220,
    "#f0c898",
  ];

  if (!map.getLayer(BUILDING_LAYER_ID)) {
    const beforeId = map
      .getStyle()
      .layers?.find((l) => l.type === "symbol")?.id;

    map.addLayer(
      {
        id: BUILDING_LAYER_ID,
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 12.7,
        filter,
        paint: {
          "fill-extrusion-color": colorRamp,
          "fill-extrusion-opacity": paint.opacity,
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12.6,
            ["*", ["case", [">", heightExpr, 0], heightExpr, 28], 0.55],
            13.4,
            ["*", ["case", [">", heightExpr, 0], heightExpr, 28], 0.88],
            14.2,
            ["case", [">", heightExpr, 0], heightExpr, 28],
          ],
          "fill-extrusion-base": [
            "case",
            ["has", "render_min_height"],
            ["to-number", ["get", "render_min_height"]],
            ["has", "min_height"],
            ["to-number", ["get", "min_height"]],
            0,
          ],
        },
      },
      beforeId,
    );
  } else {
    map.setFilter(BUILDING_LAYER_ID, filter);
    map.setPaintProperty(BUILDING_LAYER_ID, "fill-extrusion-color", colorRamp);
    map.setPaintProperty(
      BUILDING_LAYER_ID,
      "fill-extrusion-opacity",
      paint.opacity,
    );
  }
}

export function ensureLandmarkMarkers(map: MapLibreMap): void {
  const geojson: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: LANDMARKS.map((lm) => ({
      type: "Feature",
      properties: {
        id: lm.id,
        name: lm.name,
        color: lm.color,
        glow: lm.glow,
      },
      geometry: {
        type: "Point",
        coordinates: lm.coordinates,
      },
    })),
  };

  if (!map.getSource(LANDMARK_SOURCE_ID)) {
    map.addSource(LANDMARK_SOURCE_ID, {
      type: "geojson",
      data: geojson,
    });
  } else {
    (map.getSource(LANDMARK_SOURCE_ID) as GeoJSONSource).setData(geojson);
  }

  if (!map.getLayer(LANDMARK_HALO_LAYER_ID)) {
    map.addLayer({
      id: LANDMARK_HALO_LAYER_ID,
      type: "circle",
      source: LANDMARK_SOURCE_ID,
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          12,
          22,
          16,
          42,
        ],
        "circle-color": ["get", "glow"],
        // Soft-hidden — user may remove landmark dots later
        "circle-opacity": 0.04,
        "circle-blur": 1,
      },
    });
  }

  if (!map.getLayer(LANDMARK_GLOW_LAYER_ID)) {
    map.addLayer({
      id: LANDMARK_GLOW_LAYER_ID,
      type: "circle",
      source: LANDMARK_SOURCE_ID,
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          12,
          10,
          16,
          20,
        ],
        "circle-color": ["get", "glow"],
        "circle-opacity": 0.1,
        "circle-blur": 0.75,
      },
    });
  }

  if (!map.getLayer(LANDMARK_CORE_LAYER_ID)) {
    map.addLayer({
      id: LANDMARK_CORE_LAYER_ID,
      type: "circle",
      source: LANDMARK_SOURCE_ID,
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          12,
          3,
          16,
          5,
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.35,
        "circle-stroke-width": 1,
        "circle-stroke-color": ["get", "glow"],
        "circle-stroke-opacity": 0.3,
      },
    });
  }
}

/** Extra greying of base layers when overcast / rain. */
function applyWeatherBaseTint(map: MapLibreMap, mood: CityMood): void {
  if (!isWeatherMoodEnabled()) return;
  const wet = mood.weather === "rain" || mood.weather === "cloud";
  if (!wet) return;

  const rain = mood.weather === "rain";
  safeSetPaint(map, "background", "background-color", rain ? "#14161c" : "#18161a");
  safeSetPaint(map, "water", "fill-color", rain ? "#243040" : "#283848");
  safeSetPaint(map, "waterway", "line-color", "#4a5868");
  safeSetPaint(map, "park", "fill-color", rain ? "#1c2024" : "#222420");
  safeSetPaint(map, "landcover_grass", "fill-color", rain ? "#1a1e22" : "#20241e");
}

function applyTimeOfDayTint(map: MapLibreMap, mood: CityMood): void {
  if (mood.timeOfDay === "night" || mood.timeOfDay === "dusk") {
    safeSetPaint(map, "background", "background-color", "#070b14");
    safeSetPaint(map, "water", "fill-color", "#0b1c2c");
    safeSetPaint(map, "waterway", "line-color", "#3d5870");
    return;
  }
  if (mood.timeOfDay === "golden" || mood.timeOfDay === "dawn") {
    safeSetPaint(map, "background", "background-color", "#24160f");
    safeSetPaint(map, "water", "fill-color", "#1a3344");
    safeSetPaint(map, "waterway", "line-color", "#8a6a52");
  }
}

export function applyMapAtmosphere(map: MapLibreMap, mood: CityMood): void {
  applyCityBaseStyle(map);
  applyWeatherBaseTint(map, mood);
  applyTimeOfDayTint(map, mood);
  ensureStylisedBuildings(map, mood);
  ensureLandmarkMarkers(map);
}
