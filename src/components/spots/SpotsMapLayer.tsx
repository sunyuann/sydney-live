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
          22,
          14,
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.28,
        "circle-blur": 0.65,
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
          8,
          5.5,
        ],
        "circle-color": ["get", "color"],
        "circle-stroke-width": 1.5,
        "circle-stroke-color": "rgba(255, 245, 230, 0.85)",
        "circle-opacity": 0.95,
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
        "circle-radius": 28,
        "circle-color": "#ffb060",
        "circle-opacity": 0.12,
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
}: SpotsMapLayerProps) {
  const onSelectRef = useRef(onSelect);
  const installedRef = useRef(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!map) return;

    const install = () => {
      ensureLayers(map);
      installedRef.current = true;
    };

    if (map.isStyleLoaded()) install();
    else map.once("load", install);

    const onClick = (e: {
      features?: { properties?: { id?: string | number } }[];
    }) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === "string") onSelectRef.current(id);
    };
    const onEnter = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("click", LAYER_CORE, onClick);
    map.on("mouseenter", LAYER_CORE, onEnter);
    map.on("mouseleave", LAYER_CORE, onLeave);

    return () => {
      map.off("click", LAYER_CORE, onClick);
      map.off("mouseenter", LAYER_CORE, onEnter);
      map.off("mouseleave", LAYER_CORE, onLeave);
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

  const skipHeroFly = useRef(true);

  useEffect(() => {
    if (!map || !selectedId) return;
    if (skipHeroFly.current) {
      skipHeroFly.current = false;
      // Deep-link ?spot= should still fly; first paint without a user pick stays wide.
      const deep =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("spot");
      if (!deep) return;
    }
    const spot = spots.find((s) => s.id === selectedId);
    if (!spot) return;
    map.easeTo({
      center: [spot.lng, spot.lat],
      zoom: spot.zoom ?? 14.8,
      pitch: 48,
      bearing: spot.aspect.includes("ocean") ? -40 : -18,
      duration: 1600,
      essential: true,
    });
  }, [map, selectedId, spots]);

  return null;
}
