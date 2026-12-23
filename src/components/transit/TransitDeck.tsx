"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { IconLayer, PathLayer } from "@deck.gl/layers";
import { hexToRgba, lineColorForRoute } from "@/lib/transit/colors";
import { corridorLines, type CorridorLine } from "@/lib/transit/corridors";
import { iconDef, vehicleIconUrl } from "@/lib/mapIcons";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";

interface TransitDeckProps {
  map: MapLibreMap | null;
  vehicles: GlideVehicle[];
  visibility: ModeVisibility;
  selectedId?: string | null;
  highlightRoute?: string | null;
  onHover: (vehicle: GlideVehicle | null, x: number, y: number) => void;
  onSelect?: (vehicle: GlideVehicle | null) => void;
}

function iconSize(mode: TransitMode, selected: boolean): number {
  const base =
    mode === "bus" ? 22 : mode === "ferry" ? 34 : mode === "light_rail" ? 32 : 36;
  return selected ? base + 6 : base;
}

export function TransitDeck({
  map,
  vehicles,
  visibility,
  selectedId = null,
  highlightRoute = null,
  onHover,
  onSelect,
}: TransitDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visible = useMemo(
    () => vehicles.filter((v) => visibility[v.mode as TransitMode]),
    [vehicles, visibility],
  );
  const corridors = useMemo(() => corridorLines(visibility), [visibility]);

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

    const positionTrigger = visible
      .map(
        (v) =>
          `${v.id}:${v.displayLng.toFixed(5)},${v.displayLat.toFixed(5)}:${v.displayBearing ?? 0}`,
      )
      .join("|");

    const casing = new PathLayer<CorridorLine>({
      id: "sydney-corridor-casing",
      data: corridors,
      getPath: (d) => d.path,
      getColor: [8, 10, 12, 170],
      getWidth: (d) => d.width + 2.2,
      widthUnits: "pixels",
      capRounded: true,
      jointRounded: true,
      pickable: false,
    });

    const stroke = new PathLayer<CorridorLine>({
      id: "sydney-corridor-stroke",
      data: corridors,
      getPath: (d) => d.path,
      getColor: (d) => {
        const c = hexToRgba(d.color, highlightRoute && d.route !== highlightRoute ? 70 : 210);
        return c;
      },
      getWidth: (d) =>
        highlightRoute && d.route === highlightRoute ? d.width + 1.4 : d.width,
      widthUnits: "pixels",
      capRounded: true,
      jointRounded: true,
      pickable: false,
      updateTriggers: {
        getColor: highlightRoute,
        getWidth: highlightRoute,
      },
    });

    const icons = new IconLayer<GlideVehicle>({
      id: "sydney-transit-icons",
      data: visible,
      pickable: true,
      billboard: true,
      sizeUnits: "pixels",
      getPosition: (d) => [d.displayLng, d.displayLat],
      getIcon: (d) =>
        iconDef(vehicleIconUrl(d.mode, lineColorForRoute(d.route, d.mode))),
      getSize: (d) =>
        iconSize(d.mode, d.id === selectedId || d.id === hoveredId),
      getAngle: (d) => -(d.displayBearing ?? d.bearing ?? 0),
      getColor: [255, 255, 255, 255],
      onHover: (info: { object?: GlideVehicle; x: number; y: number }) => {
        setHoveredId(info.object?.id ?? null);
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: GlideVehicle }) => {
        onSelect?.(info.object ?? null);
      },
      updateTriggers: {
        getPosition: positionTrigger,
        getAngle: positionTrigger,
        getSize: `${selectedId ?? ""}:${hoveredId ?? ""}`,
        getColor: positionTrigger,
      },
    });

    overlayRef.current.setProps({ layers: [casing, stroke, icons] });
  }, [
    visible,
    corridors,
    map,
    onHover,
    onSelect,
    selectedId,
    hoveredId,
    highlightRoute,
  ]);

  return null;
}
