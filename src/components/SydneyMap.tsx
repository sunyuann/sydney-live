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
import { rainviewerTileUrl, type RadarSnapshot } from "@/lib/radar/select";

function applyMoodToMap(map: MapLibreMapType, mood: CityMood): void {
  applySunLighting(map, mood);
  applyMapAtmosphere(map, mood);
}

interface SydneyMapProps {
  className?: string;
  onReady?: (map: MapLibreMapType | null) => void;
  radarOn?: boolean;
  radar?: RadarSnapshot | null;
}

export function SydneyMap({
  className,
  onReady,
  radarOn = false,
  radar = null,
}: SydneyMapProps) {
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
      maxPitch: 80,
      dragRotate: true,
      pitchWithRotate: true,
      fadeDuration: 600,
    });

    const fillMissingImage = (id: string) => {
      try {
        if (map.hasImage(id)) return;
        map.addImage(id, {
          width: 1,
          height: 1,
          data: new Uint8Array([0, 0, 0, 0]),
        });
      } catch {
        /* style may not be ready yet */
      }
    };
    map.on("styleimagemissing", (event) => fillMissingImage(event.id));
    map.on("styledata", () => fillMissingImage("wood-pattern"));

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

    let idleTimer = 0;
    let driftFrame = 0;
    let userActive = false;
    const stopDrift = () => {
      userActive = true;
      window.clearTimeout(idleTimer);
      cancelAnimationFrame(driftFrame);
      idleTimer = window.setTimeout(() => {
        userActive = false;
        const tick = () => {
          if (!mapRef.current || userActive) return;
          mapRef.current.setBearing(mapRef.current.getBearing() + 0.012);
          driftFrame = requestAnimationFrame(tick);
        };
        driftFrame = requestAnimationFrame(tick);
      }, 20000);
    };
    map.on("mousedown", stopDrift);
    map.on("wheel", stopDrift);
    map.on("touchstart", stopDrift);
    stopDrift();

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
      window.clearTimeout(idleTimer);
      cancelAnimationFrame(driftFrame);
      onReady?.(null);
      map.remove();
      mapRef.current = null;
    };
  }, [onReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const sourceId = "rainviewer-radar";
    const layerId = "rainviewer-radar-layer";
    const clear = () => {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    };
    if (!radarOn || !radar?.latest) {
      if (map.isStyleLoaded()) clear();
      return;
    }
    const apply = () => {
      clear();
      map.addSource(sourceId, {
        type: "raster",
        tiles: [rainviewerTileUrl(radar.host, radar.latest!.path)],
        tileSize: 256,
        maxzoom: radar.maxZoom,
        attribution: radar.attribution,
      });
      map.addLayer({
        id: layerId,
        type: "raster",
        source: sourceId,
        paint: { "raster-opacity": 0.38 },
      });
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
    return () => {
      try {
        clear();
      } catch {
        /* map may already be gone */
      }
    };
  }, [radarOn, radar, onReady]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="Map of greater Sydney harbour, CBD, and coast with live transit"
    />
  );
}
