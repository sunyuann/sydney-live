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

import { OPENFREEMAP_DARK_STYLE, SYDNEY } from "@/lib/sydney";
import {
  subscribeCityMood,
  startCityMoodClock,
  type CityMood,
} from "@/lib/cityMood";
import { applySunLighting } from "@/lib/sunLighting";
import { applyMapAtmosphere } from "@/lib/mapAtmosphere";

function applyMoodToMap(map: MapLibreMapType, mood: CityMood): void {
  applySunLighting(map, mood);
  applyMapAtmosphere(map, mood);
}

interface SydneyMapProps {
  className?: string;
  onReady?: (map: MapLibreMapType | null) => void;
}

export function SydneyMap({ className, onReady }: SydneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapType | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OPENFREEMAP_DARK_STYLE,
      center: SYDNEY.heroArrival.center,
      zoom: SYDNEY.heroArrival.zoom,
      pitch: SYDNEY.heroArrival.pitch,
      bearing: SYDNEY.heroArrival.bearing,
      attributionControl: false,
      maxPitch: 65,
      dragRotate: true,
      pitchWithRotate: true,
      fadeDuration: 600,
    });

    map.dragPan.enable();
    map.scrollZoom.setZoomRate(1 / 220);
    map.scrollZoom.setWheelZoomRate(1 / 500);

    map.addControl(
      new AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.addControl(
      new NavigationControl({ visualizePitch: false, showCompass: false }),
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
      onReady?.(map);
    });

    return () => {
      stopClock();
      unsubscribe?.();
      onReady?.(null);
      map.remove();
      mapRef.current = null;
    };
  }, [onReady]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="Map of greater Sydney harbour, CBD, and coast with live transit"
    />
  );
}
