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

/**
 * deck.gl vehicle layer on MapLibre — handles thousands of points
 * with GPU scatterplots and smooth client-side glide samples.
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
    // MapboxOverlay works with MapLibre's IControl-compatible API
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

    const layer = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-vehicles",
      data: visible,
      pickable: true,
      opacity: 0.92,
      stroked: true,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 3,
      radiusMaxPixels: 10,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 1,
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: (d) => {
        if (d.mode === "ferry") return 7;
        if (d.mode === "train" || d.mode === "metro") return 6;
        if (d.mode === "light_rail") return 5;
        return 4;
      },
      getFillColor: (d) => colorForVehicle(d.mode, d.delaySec),
      getLineColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [Math.min(255, c[0] + 40), Math.min(255, c[1] + 40), Math.min(255, c[2] + 40), 255];
      },
      updateTriggers: {
        getFillColor: visible.map((v) => `${v.id}:${v.delaySec}`).join("|"),
        getPosition: visible.length,
      },
      onHover: (info) => {
        if (info.object) {
          onHover(info.object as GlideVehicle, info.x, info.y);
        } else {
          onHover(null, 0, 0);
        }
      },
    });

    overlayRef.current.setProps({ layers: [layer] });
  }, [visible, ready, onHover]);

  return null;
}
