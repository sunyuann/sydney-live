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
import { radarFrameAt } from "@/lib/radar/playback";
import {
  resolveFollowFix,
  shouldCancelFollow,
  type FollowTarget,
} from "@/lib/followCamera";
import { motionStore } from "@/lib/motion/store";
import type { HarbourVessel } from "@/lib/vessels";

function applyMoodToMap(map: MapLibreMapType, mood: CityMood): void {
  applySunLighting(map, mood);
  applyMapAtmosphere(map, mood);
}

interface SydneyMapProps {
  className?: string;
  onReady?: (map: MapLibreMapType | null) => void;
  radarOn?: boolean;
  radar?: RadarSnapshot | null;
  radarFrameIndex?: number;
  followTarget?: FollowTarget | null;
  followActive?: boolean;
  onFollowCancel?: () => void;
  ships?: HarbourVessel[];
}

export function SydneyMap({
  className,
  onReady,
  radarOn = false,
  radar = null,
  radarFrameIndex = 0,
  followTarget = null,
  followActive = false,
  onFollowCancel,
  ships = [],
}: SydneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapType | null>(null);
  const followActiveRef = useRef(followActive);
  const followTargetRef = useRef(followTarget);
  const shipsRef = useRef(ships);
  const onFollowCancelRef = useRef(onFollowCancel);
  useEffect(() => {
    followActiveRef.current = followActive;
    followTargetRef.current = followTarget;
    shipsRef.current = ships;
    onFollowCancelRef.current = onFollowCancel;
  });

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
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("capture") === "1"
    ) {
      (window as Window & { __sydneyMap?: MapLibreMapType }).__sydneyMap = map;
    }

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
          if (!mapRef.current || userActive || followActiveRef.current) return;
          mapRef.current.setBearing(mapRef.current.getBearing() + 0.012);
          driftFrame = requestAnimationFrame(tick);
        };
        driftFrame = requestAnimationFrame(tick);
      }, 20000);
    };
    const cancelFollowIfUser = (reason: "drag" | "zoom", originalEvent?: unknown) => {
      if (!followActiveRef.current) return;
      if (
        shouldCancelFollow({
          reason,
          userInitiated: Boolean(originalEvent),
        })
      ) {
        onFollowCancelRef.current?.();
      }
    };
    map.on("mousedown", stopDrift);
    map.on("wheel", stopDrift);
    map.on("touchstart", stopDrift);
    map.on("dragstart", (event) => {
      stopDrift();
      cancelFollowIfUser("drag", event.originalEvent);
    });
    map.on("zoomstart", (event) => {
      cancelFollowIfUser("zoom", event.originalEvent);
    });
    stopDrift();

    let readySent = false;
    const signalReady = () => {
      if (readySent) return;
      readySent = true;
      onReady?.(map);
    };
    const tilesReady = () => map.loaded() && map.areTilesLoaded();
    const maybeReady = () => {
      if (tilesReady()) signalReady();
    };
    map.on("load", () => {
      unsubscribe = subscribeCityMood((mood) => {
        if (!mapRef.current) return;
        applyMoodToMap(mapRef.current, mood);
      });
      maybeReady();
      map.once("idle", signalReady);
    });
    map.on("idle", maybeReady);
    if (map.isStyleLoaded()) maybeReady();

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
    const frame = radar ? radarFrameAt(radar.frames, radarFrameIndex) ?? radar.latest : null;
    const clear = () => {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    };
    if (!radarOn || !radar || !frame) {
      if (map.isStyleLoaded()) clear();
      return;
    }
    const tiles = [rainviewerTileUrl(radar.host, frame.path)];
    const apply = () => {
      const source = map.getSource(sourceId) as
        | { setTiles?: (next: string[]) => void }
        | undefined;
      if (source?.setTiles && map.getLayer(layerId)) {
        source.setTiles(tiles);
        return;
      }
      clear();
      map.addSource(sourceId, {
        type: "raster",
        tiles,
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
      if (radarOn) return;
      try {
        clear();
      } catch {
        /* map may already be gone */
      }
    };
  }, [radarOn, radar, radarFrameIndex, onReady]);

  useEffect(() => {
    if (!followActive) return;
    let raf = 0;
    const tick = () => {
      const map = mapRef.current;
      const target = followTargetRef.current;
      const fix = target
        ? resolveFollowFix(
            target,
            motionStore.vehicles,
            motionStore.aircraft,
            motionStore.ships.length ? motionStore.ships : shipsRef.current,
          )
        : null;
      if (map && fix && followActiveRef.current) {
        const center = map.getCenter();
        map.jumpTo({
          center: [
            center.lng + (fix.lng - center.lng) * 0.12,
            center.lat + (fix.lat - center.lat) * 0.12,
          ],
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [followActive]);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="Map of greater Sydney harbour, CBD, and coast with live transit"
    />
  );
}
