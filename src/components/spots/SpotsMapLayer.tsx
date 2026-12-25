"use client";

import { useEffect, useRef } from "react";
import type { Map as MapLibreMap, GeoJSONSource } from "maplibre-gl";
import type { SpotReachability, SunsetSpot } from "@/lib/spots";

interface SpotsMapLayerProps {
  map: MapLibreMap | null;
  spots: SunsetSpot[];
  reachability: Map<string, SpotReachability>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onZoom?: (id: string) => void;
}

const SOURCE_ID = "catch-sunset-spots";
const LAYER_GLOW = "catch-spots-glow";
const LAYER_CORE = "catch-spots-core";
const LAYER_SELECTED = "catch-spots-selected";

type SpotFeatureCollection = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: {
      id: string;
      name: string;
      selected: boolean;
      color: string;
      verdict: string;
    };
    geometry: { type: "Point"; coordinates: [number, number] };
  }[];
};

function colorForVerdict(verdict: SpotReachability["verdict"] | undefined): string {
  switch (verdict) {
    case "golden":
      return "#ffb060";
    case "sunset":
      return "#f0a060";
    case "miss":
      return "#8a7060";
    default:
      return "#c8a888";
  }
}

function emptyFc(): SpotFeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

function toFeatureCollection(
  spots: SunsetSpot[],
  reachability: Map<string, SpotReachability>,
  selectedId: string | null,
): SpotFeatureCollection {
  return {
    type: "FeatureCollection",
    features: spots.map((s) => {
      const r = reachability.get(s.id);
      return {
        type: "Feature" as const,
        properties: {
          id: s.id,
          name: s.name,
          selected: s.id === selectedId,
          color: colorForVerdict(r?.verdict),
          verdict: r?.verdict ?? "unknown",
        },
        geometry: {
          type: "Point" as const,
          coordinates: [s.lng, s.lat] as [number, number],
        },
      };
    }),
  };
}

function ensureLayers(map: MapLibreMap): void {
  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: emptyFc(),
    });
  }
  if (!map.getLayer(LAYER_GLOW)) {
    map.addLayer({
      id: LAYER_GLOW,
      type: "circle",
      source: SOURCE_ID,
      paint: {
        "circle-radius": [
          "case",
          ["boolean", ["get", "selected"], false],
          12,
          8,
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.16,
        "circle-blur": 0.8,
      },
    });
  }
  if (!map.getLayer(LAYER_CORE)) {
    map.addLayer({
      id: LAYER_CORE,
      type: "circle",
      source: SOURCE_ID,
      paint: {
        "circle-radius": [
          "case",
          ["boolean", ["get", "selected"], false],
          4.2,
          2.6,
        ],
        "circle-color": ["get", "color"],
        "circle-stroke-width": 1,
        "circle-stroke-color": "rgba(255, 245, 230, 0.7)",
        "circle-opacity": 0.72,
      },
    });
  }
  if (!map.getLayer(LAYER_SELECTED)) {
    map.addLayer({
      id: LAYER_SELECTED,
      type: "circle",
      source: SOURCE_ID,
      filter: ["==", ["get", "selected"], true],
      paint: {
        "circle-radius": 14,
        "circle-color": "#ffb060",
        "circle-opacity": 0.1,
        "circle-blur": 0.8,
      },
    });
  }
}

/**
 * MapLibre GeoJSON pins for Catch-the-sunset spots (keeps deck.gl free for transit).
 */
export function SpotsMapLayer({
  map,
  spots,
  reachability,
  selectedId,
  onSelect,
  onZoom,
}: SpotsMapLayerProps) {
  const onSelectRef = useRef(onSelect);
  const onZoomRef = useRef(onZoom);
  const installedRef = useRef(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onZoomRef.current = onZoom;
  }, [onSelect, onZoom]);

  useEffect(() => {
    if (!map) return;

    const install = () => {
      ensureLayers(map);
      installedRef.current = true;
    };

    if (map.isStyleLoaded()) install();
    else map.once("load", install);

    const spotIdFromEvent = (e: {
      features?: { properties?: { id?: string | number } }[];
      point?: { x: number; y: number };
    }) => {
      const direct = e.features?.[0]?.properties?.id;
      if (typeof direct === "string") return direct;
      if (!e.point || !map.getLayer(LAYER_CORE)) return null;
      const pad = 20;
      const hits = map.queryRenderedFeatures(
        [
          [e.point.x - pad, e.point.y - pad],
          [e.point.x + pad, e.point.y + pad],
        ],
        { layers: [LAYER_CORE, LAYER_GLOW] },
      );
      let bestId: string | null = null;
      let bestDist = Infinity;
      for (const hit of hits) {
        const id = hit.properties?.id;
        const coords = hit.geometry?.type === "Point" ? hit.geometry.coordinates : null;
        if (typeof id !== "string" || !coords) continue;
        const projected = map.project([coords[0]!, coords[1]!]);
        const dist = Math.hypot(projected.x - e.point.x, projected.y - e.point.y);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = id;
        }
      }
      return bestId;
    };
    const onClick = (e: {
      features?: { properties?: { id?: string | number } }[];
      point?: { x: number; y: number };
    }) => {
      const id = spotIdFromEvent(e);
      if (id) onSelectRef.current(id);
    };
    const onDblClick = (e: {
      features?: { properties?: { id?: string | number } }[];
      point?: { x: number; y: number };
      preventDefault?: () => void;
    }) => {
      const id = spotIdFromEvent(e);
      if (id) {
        e.preventDefault?.();
        onSelectRef.current(id);
        onZoomRef.current?.(id);
      }
    };
    const onMapClick = (e: { point: { x: number; y: number } }) => {
      const id = spotIdFromEvent(e);
      if (id) onSelectRef.current(id);
    };
    const onEnter = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("click", LAYER_CORE, onClick);
    map.on("click", LAYER_GLOW, onClick);
    map.on("click", onMapClick);
    map.on("dblclick", LAYER_CORE, onDblClick);
    map.on("dblclick", LAYER_GLOW, onDblClick);
    map.on("mouseenter", LAYER_CORE, onEnter);
    map.on("mouseenter", LAYER_GLOW, onEnter);
    map.on("mouseleave", LAYER_CORE, onLeave);
    map.on("mouseleave", LAYER_GLOW, onLeave);

    return () => {
      map.off("click", LAYER_CORE, onClick);
      map.off("click", LAYER_GLOW, onClick);
      map.off("click", onMapClick);
      map.off("dblclick", LAYER_CORE, onDblClick);
      map.off("dblclick", LAYER_GLOW, onDblClick);
      map.off("mouseenter", LAYER_CORE, onEnter);
      map.off("mouseenter", LAYER_GLOW, onEnter);
      map.off("mouseleave", LAYER_CORE, onLeave);
      map.off("mouseleave", LAYER_GLOW, onLeave);
      try {
        if (map.getLayer(LAYER_SELECTED)) map.removeLayer(LAYER_SELECTED);
        if (map.getLayer(LAYER_CORE)) map.removeLayer(LAYER_CORE);
        if (map.getLayer(LAYER_GLOW)) map.removeLayer(LAYER_GLOW);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      } catch {
        /* style may be gone */
      }
      installedRef.current = false;
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;

    const push = () => {
      ensureLayers(map);
      installedRef.current = true;
      const src = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
      if (!src) return;
      src.setData(toFeatureCollection(spots, reachability, selectedId));
    };

    if (map.isStyleLoaded()) push();
    else map.once("load", push);
  }, [map, spots, reachability, selectedId]);

  return null;
}
