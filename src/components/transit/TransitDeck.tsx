"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { PolygonLayer, ScatterplotLayer } from "@deck.gl/layers";
import { colorForVehicle } from "@/lib/transit/colors";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import { bloomRadiusM, shapeForVehicle } from "@/lib/transit/vehicleShapes";

interface TransitDeckProps {
  map: MapLibreMap | null;
  vehicles: GlideVehicle[];
  visibility: ModeVisibility;
  onHover: (vehicle: GlideVehicle | null, x: number, y: number) => void;
}

/**
 * Premium sci-fi transit markers:
 * soft metre-scale bloom + oriented mode silhouettes (pills / diamonds / ferries).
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
      .map(
        (v) =>
          `${v.id}:${v.displayLng.toFixed(5)},${v.displayLat.toFixed(5)},${Math.round(v.displayBearing ?? 0)}`,
      )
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

    // Soft sci-fi bloom (pixel halo — stays readable at all zooms)
    const bloom = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-bloom",
      data: visible,
      pickable: false,
      opacity: 0.85,
      stroked: false,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 10,
      radiusMaxPixels: 26,
      getPosition,
      getRadius: (d) => {
        const m = bloomRadiusM(d.mode);
        return 10 + m / 12;
      },
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [c[0], c[1], c[2], 48];
      },
      updateTriggers: {
        getFillColor: colorTrigger,
        getPosition: positionTrigger,
      },
    });

    // Oriented mode bodies — elongated pills / diamonds / ferry chevrons
    const bodies = new PolygonLayer<GlideVehicle>({
      id: "sydney-transit-bodies",
      data: visible,
      pickable: true,
      stroked: true,
      filled: true,
      extruded: false,
      wireframe: false,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 1,
      getPolygon: (d) =>
        shapeForVehicle(
          d.mode,
          d.displayLng,
          d.displayLat,
          d.displayBearing,
        ),
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [c[0], c[1], c[2], 210];
      },
      getLineColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [
          Math.min(255, c[0] + 60),
          Math.min(255, c[1] + 60),
          Math.min(255, c[2] + 60),
          230,
        ];
      },
      onHover: onLayerHover,
      updateTriggers: {
        getPolygon: positionTrigger,
        getFillColor: colorTrigger,
        getLineColor: colorTrigger,
      },
    });

    // Bright core nub
    const cores = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-cores",
      data: visible,
      pickable: false,
      opacity: 1,
      stroked: false,
      filled: true,
      radiusUnits: "pixels",
      radiusMinPixels: 2,
      radiusMaxPixels: 4,
      getPosition,
      getRadius: 2.5,
      getFillColor: (d) => {
        const c = colorForVehicle(d.mode, d.delaySec);
        return [
          Math.min(255, c[0] + 80),
          Math.min(255, c[1] + 80),
          Math.min(255, c[2] + 80),
          255,
        ];
      },
      updateTriggers: {
        getFillColor: colorTrigger,
        getPosition: positionTrigger,
      },
    });

    overlayRef.current.setProps({ layers: [bloom, bodies, cores] });
  }, [visible, ready, onHover]);

  return null;
}
