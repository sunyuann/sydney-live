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
  /** When true, ease from a harbour overview into the city camera. */
  enterCity?: boolean;
}

export function SydneyMap({ className, enterCity = false }: SydneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapType | null>(null);
  const readyRef = useRef(false);
  const enteredRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OPENFREEMAP_DARK_STYLE,
      // Start slightly wider over the harbour; city arrival eases in after intro.
      center: [151.214, -33.855],
      zoom: 13.2,
      pitch: 42,
      bearing: -12,
      attributionControl: false,
      maxPitch: 68,
      // Smoother feel
      dragRotate: true,
      pitchWithRotate: true,
      fadeDuration: 400,
    });

    // Calmer inertia / interaction
    map.dragPan.enable();
    map.scrollZoom.setZoomRate(1 / 200);
    map.scrollZoom.setWheelZoomRate(1 / 450);

    map.addControl(
      new AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.addControl(
      new NavigationControl({ visualizePitch: true, showCompass: true }),
      "bottom-right",
    );

    mapRef.current = map;

    const stopClock = startCityMoodClock(30_000);
    let unsubscribe: (() => void) | undefined;

    map.on("load", () => {
      readyRef.current = true;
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
      readyRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enterCity || enteredRef.current) return;
    const map = mapRef.current;
    if (!map) return;

    const fly = () => {
      if (enteredRef.current || !mapRef.current) return;
      enteredRef.current = true;
      mapRef.current.easeTo({
        center: SYDNEY.cityArrival.center,
        zoom: SYDNEY.cityArrival.zoom,
        pitch: SYDNEY.cityArrival.pitch,
        bearing: SYDNEY.cityArrival.bearing,
        duration: SYDNEY.cityArrival.duration,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
    };

    if (readyRef.current) {
      // Brief beat so the intro fade and map reveal overlap cleanly.
      const t = window.setTimeout(fly, 180);
      return () => window.clearTimeout(t);
    }

    map.once("load", () => {
      window.setTimeout(fly, 180);
    });
  }, [enterCity]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="3D map of Sydney CBD and harbour"
    />
  );
}
