"use client";

import { useEffect, useRef } from "react";
import {
  Map as MapLibreMap,
  AttributionControl,
  NavigationControl,
  setWorkerUrl,
  type Map as MapLibreMapType,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Turbopack does not resolve MapLibre's inline worker blob; serve it from /public.
setWorkerUrl("/maplibre-gl-worker.js");
import {
  OPENFREEMAP_DARK_STYLE,
  SYDNEY,
} from "@/lib/sydney";
import {
  subscribeCityMood,
  startCityMoodClock,
  type CityMood,
} from "@/lib/cityMood";
import { applySunLighting, buildingPaintForMood } from "@/lib/sunLighting";

const BUILDING_LAYER_ID = "sydney-3d-buildings";

function ensureBuildingExtrusions(map: MapLibreMapType, mood: CityMood): void {
  const paint = buildingPaintForMood(mood);

  if (map.getLayer("building")) {
    map.setLayoutProperty("building", "visibility", "none");
  }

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
        minzoom: 13,
        filter: [
          "all",
          ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false],
        ],
        paint: {
          "fill-extrusion-color": paint.color,
          "fill-extrusion-opacity": paint.opacity,
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13,
            0,
            13.5,
            [
              "case",
              ["has", "render_height"],
              ["get", "render_height"],
              ["has", "height"],
              ["get", "height"],
              12,
            ],
          ],
          "fill-extrusion-base": [
            "case",
            ["has", "render_min_height"],
            ["get", "render_min_height"],
            ["has", "min_height"],
            ["get", "min_height"],
            0,
          ],
        },
      },
      beforeId,
    );
  } else {
    map.setPaintProperty(BUILDING_LAYER_ID, "fill-extrusion-color", paint.color);
    map.setPaintProperty(
      BUILDING_LAYER_ID,
      "fill-extrusion-opacity",
      paint.opacity,
    );
  }
}

function applyMoodToMap(map: MapLibreMapType, mood: CityMood): void {
  applySunLighting(map, mood);
  ensureBuildingExtrusions(map, mood);
}

interface SydneyMapProps {
  className?: string;
}

export function SydneyMap({ className }: SydneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapType | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OPENFREEMAP_DARK_STYLE,
      center: SYDNEY.mapCenter,
      zoom: SYDNEY.defaultZoom,
      pitch: SYDNEY.defaultPitch,
      bearing: SYDNEY.defaultBearing,
      attributionControl: false,
      maxPitch: 75,
    });

    map.addControl(
      new AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.addControl(
      new NavigationControl({ visualizePitch: true }),
      "bottom-right",
    );

    mapRef.current = map;

    const stopClock = startCityMoodClock(30_000);
    let unsubscribe: (() => void) | undefined;

    map.on("load", () => {
      unsubscribe = subscribeCityMood((mood) => {
        if (!mapRef.current) return;
        applyMoodToMap(mapRef.current, mood);
      });
    });

    return () => {
      stopClock();
      unsubscribe?.();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="3D map of Sydney CBD and harbour"
    />
  );
}
