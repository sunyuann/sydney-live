import type {
  Map as MapLibreMap,
  GeoJSONSource,
  ExpressionSpecification,
  FilterSpecification,
} from "maplibre-gl";
import type { CityMood } from "@/lib/cityMood";
import { LANDMARKS } from "@/lib/landmarks";
import { buildingPaintForMood } from "@/lib/sunLighting";

export const BUILDING_LAYER_ID = "sydney-3d-buildings";
export const LANDMARK_SOURCE_ID = "sydney-landmarks";
export const LANDMARK_GLOW_LAYER_ID = "sydney-landmark-glow";
export const LANDMARK_CORE_LAYER_ID = "sydney-landmark-core";

/** Soft dusk / night city palette — intentional monitor look, not raw OSM. */
const BASE_PAINT: Record<string, Record<string, unknown>> = {
  background: { "background-color": "#070d16" },
  water: {
    "fill-color": "#0a1524",
    "fill-opacity": 0.95,
  },
  waterway: {
    "line-color": "#0c1a2c",
    "line-opacity": 0.55,
  },
  landcover_grass: {
    "fill-color": "#101820",
    "fill-opacity": 0.35,
  },
  landcover_wood: {
    "fill-color": "#0e161c",
    "fill-opacity": 0.4,
  },
  park: {
    "fill-color": "#101a22",
    "fill-opacity": 0.45,
  },
  landuse_residential: {
    "fill-color": "#0c121a",
    "fill-opacity": 0.5,
  },
};

const ROAD_LINE_COLOR = "#1a2838";
const ROAD_CASING_COLOR = "#121c28";
const LABEL_COLOR = "#6a8498";
const LABEL_HALO = "#070d16";

function safeSetPaint(
  map: MapLibreMap,
  layerId: string,
  prop: string,
  value: unknown,
): void {
  if (!map.getLayer(layerId)) return;
  try {
    // OpenFreeMap layer paint keys vary; cast keeps the restyle resilient.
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

/** Mute / recolour OpenFreeMap dark into a calmer harbour-night look. */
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
        id.includes("highway"))
    ) {
      if (id.includes("casing") || id.includes("case")) {
        safeSetPaint(map, id, "line-color", ROAD_CASING_COLOR);
        safeSetPaint(map, id, "line-opacity", 0.35);
      } else {
        safeSetPaint(map, id, "line-color", ROAD_LINE_COLOR);
        safeSetPaint(map, id, "line-opacity", 0.55);
      }
    }

    if (layer.type === "symbol") {
      safeSetPaint(map, id, "text-color", LABEL_COLOR);
      safeSetPaint(map, id, "text-halo-color", LABEL_HALO);
      safeSetPaint(map, id, "text-halo-width", 1.2);
      safeSetPaint(map, id, "text-opacity", 0.55);
      safeSetPaint(map, id, "icon-opacity", 0.4);
    }

    if (id.includes("rail") || id.includes("aeroway") || id.includes("boundary")) {
      safeSetLayout(map, id, "visibility", "none");
    }
  }
}

/**
 * Extrude only larger massing — filter out tiny footprints that read as noise.
 * Prefer real heights when present; soft slate colours.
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

  const filter = [
    "all",
    ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false],
    [
      "any",
      [">", heightExpr, 18],
      ["all", [">=", ["zoom"], 15], [">", heightExpr, 10]],
      [
        "all",
        ["!", ["has", "render_height"]],
        ["!", ["has", "height"]],
        [">=", ["zoom"], 15.5],
      ],
    ],
  ] as FilterSpecification;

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
        minzoom: 13.5,
        filter,
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            heightExpr,
            18,
            paint.color,
            80,
            paint.color,
            180,
            "#a8bcc8",
          ],
          "fill-extrusion-opacity": paint.opacity,
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13.5,
            0,
            14.2,
            ["case", [">", heightExpr, 0], heightExpr, 22],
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
    map.setPaintProperty(BUILDING_LAYER_ID, "fill-extrusion-color", [
      "interpolate",
      ["linear"],
      heightExpr,
      18,
      paint.color,
      80,
      paint.color,
      180,
      "#a8bcc8",
    ]);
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
          14,
          16,
          28,
        ],
        "circle-color": ["get", "glow"],
        "circle-opacity": 0.22,
        "circle-blur": 0.85,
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
          3.5,
          16,
          6,
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.9,
        "circle-stroke-width": 1.5,
        "circle-stroke-color": ["get", "glow"],
        "circle-stroke-opacity": 0.7,
      },
    });
  }
}

export function applyMapAtmosphere(map: MapLibreMap, mood: CityMood): void {
  applyCityBaseStyle(map);
  ensureStylisedBuildings(map, mood);
  ensureLandmarkMarkers(map);
}
