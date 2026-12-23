"use client";

import { useEffect, useMemo, useRef } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import type { Aircraft } from "@/lib/flights";

interface FlightsDeckProps {
  map: MapLibreMap | null;
  aircraft: Aircraft[];
  visible: boolean;
  onHover: (craft: Aircraft | null, x: number, y: number) => void;
}

export function FlightsDeck({
  map,
  aircraft,
  visible,
  onHover,
}: FlightsDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);

  const data = useMemo(
    () => (visible ? aircraft.filter((a) => !a.onGround) : []),
    [aircraft, visible],
  );

  useEffect(() => {
    if (!map) return;
    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;
    return () => {
      try {
        map.removeControl(overlay as unknown as IControl);
      } catch {
        /* map may already be gone */
      }
      overlay.finalize();
      overlayRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (!map || !overlayRef.current) return;

    const getPosition = (d: Aircraft): [number, number] => [d.lng, d.lat];

    const bloom = new ScatterplotLayer<Aircraft>({
      id: "sydney-flights-bloom",
      data,
      pickable: false,
      radiusUnits: "pixels",
      getPosition,
      getRadius: 11,
      getFillColor: [255, 236, 200, 50],
    });

    const core = new ScatterplotLayer<Aircraft>({
      id: "sydney-flights-core",
      data,
      pickable: true,
      radiusUnits: "pixels",
      getPosition,
      getRadius: 4.5,
      getFillColor: [255, 244, 220, 235],
      getLineColor: [240, 170, 90, 220],
      stroked: true,
      lineWidthMinPixels: 1,
      onHover: (info: { object?: Aircraft; x: number; y: number }) => {
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
    });

    const labels = new TextLayer<Aircraft>({
      id: "sydney-flights-label",
      data: data.slice(0, 40),
      pickable: false,
      getPosition,
      getText: (d) => d.callsign,
      getSize: 10,
      getColor: [255, 236, 210, 200],
      getPixelOffset: [0, -12],
      fontFamily: "IBM Plex Mono, monospace",
    });

    overlayRef.current.setProps({ layers: [bloom, core, labels] });
  }, [data, map, onHover]);

  return null;
}
