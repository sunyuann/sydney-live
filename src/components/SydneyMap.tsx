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
      center: SYDNEY.harbourOverview.center,
      zoom: SYDNEY.harbourOverview.zoom,
      pitch: SYDNEY.harbourOverview.pitch,
      bearing: SYDNEY.harbourOverview.bearing,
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
      // Aesthetic zoom/pan from harbour overview into the sunlit city.
      mapRef.current.easeTo({
        center: SYDNEY.cityArrival.center,
        zoom: SYDNEY.cityArrival.zoom,
        pitch: SYDNEY.cityArrival.pitch,
        bearing: SYDNEY.cityArrival.bearing,
        duration: SYDNEY.cityArrival.duration,
        easing: (t) =>
          t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2,
      });
    };

    if (readyRef.current) {
      // Brief beat so the intro fade and map opacity settle together
      const t = window.setTimeout(fly, 420);
      return () => window.clearTimeout(t);
    }

    map.once("load", () => {
      window.setTimeout(fly, 420);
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
