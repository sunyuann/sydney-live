"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { ScatterplotLayer } from "@deck.gl/layers";
import { colorForVehicle } from "@/lib/transit/colors";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";

interface TransitDeckProps {
  map: MapLibreMap | null;
  vehicles: GlideVehicle[];
  visibility: ModeVisibility;
  onHover: (vehicle: GlideVehicle | null, x: number, y: number) => void;
}

function radiusForMode(mode: TransitMode): number {
  switch (mode) {
    case "ferry":
      return 7;
    case "train":
    case "metro":
      return 6;
    case "light_rail":
      return 5.5;
    case "bus":
    default:
      return 5;
  }
}

/**
 * Soft glowy dots coloured by transit mode — bloom halo + bright core.
 * No mode shapes; smooth glide + toggles stay in the feed/UI layer.
 */
export function TransitDeck({
  map,
  vehicles,
  visibility,
  onHover,
}: TransitDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [ready, setReady] = useState(false);

  const visible = useMemo(
    () => vehicles.filter((v) => visibility[v.mode as TransitMode]),
    [vehicles, visibility],
  );

  useEffect(() => {
    if (!map) return;

    const overlay = new MapboxOverlay({
      interleaved: false,
      layers: [],
    });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;
    setReady(true);

    return () => {
      try {
        map.removeControl(overlay as unknown as IControl);
      } catch {
        /* map may already be gone */
      }
      overlay.finalize();
      overlayRef.current = null;
      setReady(false);
    };
  }, [map]);

  useEffect(() => {
    if (!ready || !overlayRef.current) return;

    const positionTrigger = visible
      .map((v) => `${v.id}:${v.displayLng.toFixed(5)},${v.displayLat.toFixed(5)}`)
      .join("|");
    const colorTrigger = visible.map((v) => `${v.id}:${v.delaySec}`).join("|");

    const getPosition = (d: GlideVehicle): [number, number] => [
      d.displayLng,
      d.displayLat,
    ];

    const onLayerHover = (info: {
      object?: GlideVehicle;
      x: number;
      y: number;
    }) => {
      if (info.object) onHover(info.object, info.x, info.y);
      else onHover(null, 0, 0);
    };

    // Soft outer glow
    const bloom = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-bloom",
      data: visible,
      pickable: false,
      opacity: 0.9,
      stroked: false,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 8,
      radiusMaxPixels: 22,
      getPosition,
      getRadius: (d) => radiusForMode(d.mode) * 2.4,
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [c[0], c[1], c[2], 55];
      },
      updateTriggers: {
        getFillColor: colorTrigger,
        getPosition: positionTrigger,
      },
    });

    // Mid glow ring
    const mid = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-mid",
      data: visible,
      pickable: true,
      opacity: 0.95,
      stroked: false,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 4,
      radiusMaxPixels: 12,
      getPosition,
      getRadius: (d) => radiusForMode(d.mode) * 1.15,
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [c[0], c[1], c[2], 160];
      },
      onHover: onLayerHover,
      updateTriggers: {
        getFillColor: colorTrigger,
        getPosition: positionTrigger,
      },
    });

    // Bright core
    const core = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-core",
      data: visible,
      pickable: false,
      opacity: 1,
      stroked: false,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 2,
      radiusMaxPixels: 5,
      getPosition,
      getRadius: (d) => radiusForMode(d.mode) * 0.45,
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [
          Math.min(255, c[0] + 70),
          Math.min(255, c[1] + 70),
          Math.min(255, c[2] + 70),
          255,
        ];
      },
      updateTriggers: {
        getFillColor: colorTrigger,
        getPosition: positionTrigger,
      },
    });

    overlayRef.current.setProps({ layers: [bloom, mid, core] });
  }, [visible, ready, onHover]);

  return null;
}
