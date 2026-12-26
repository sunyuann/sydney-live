"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import {
  IconLayer,
  PathLayer,
  ScatterplotLayer,
  TextLayer,
} from "@deck.gl/layers";
import type { Aircraft } from "@/lib/flights";
import { displayCallsign } from "@/lib/display/publicLabels";
import { SYD_RUNWAYS } from "@/lib/flights";
import {
  dashedRunwayPath,
  runwayPathsForFlow,
  type RunwayFlow,
} from "@/lib/flights/runways";
import { iconDef, PLANE_ICON_URL } from "@/lib/mapIcons";
import { metersPerPixel, planeSize, taperedTrail } from "@/lib/mapGlyphs";
import { motionStore } from "@/lib/motion/store";

interface FlightsDeckProps {
  map: MapLibreMap | null;
  aircraft: Aircraft[];
  visible: boolean;
  selectedId?: string | null;
  selectedVehicleId?: string | null;
  onHover: (craft: Aircraft | null, x: number, y: number) => void;
  onSelect?: (craft: Aircraft | null) => void;
  runwayFlow?: RunwayFlow;
  airportFocus?: boolean;
}

interface TrailSeg {
  id: string;
  path: [number, number][];
  color: [number, number, number, number];
}

export function FlightsDeck({
  map,
  aircraft,
  visible,
  selectedId = null,
  selectedVehicleId = null,
  onHover,
  onSelect,
  runwayFlow = "unknown",
  airportFocus = false,
}: FlightsDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(11);

  const data = useMemo(
    () =>
      visible
        ? (motionStore.aircraft.length ? motionStore.aircraft : aircraft).filter(
            (a) => !a.onGround,
          )
        : [],
    [aircraft, visible],
  );
  const anySelection = Boolean(selectedId || selectedVehicleId);

  useEffect(() => {
    if (!map) return;
    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;
    const onZoom = () => setZoom(map.getZoom());
    onZoom();
    map.on("zoom", onZoom);
    return () => {
      map.off("zoom", onZoom);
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

    const trailData: TrailSeg[] = [];
    for (const ac of data) {
      const heading = ac.headingDeg ?? 0;
      const lengthM = Math.max(7200, 86 * metersPerPixel(ac.lat, zoom));
      const selected = ac.id === selectedId;
      const dimmed = anySelection && !selected && ac.id !== hoveredId;
      taperedTrail(ac.lng, ac.lat, heading, lengthM, 8).forEach((seg, i) => {
        const fade = 0.32 * (1 - seg.t);
        const alpha = Math.round(255 * fade * (dimmed ? 0.4 : selected ? 1.05 : 0.85));
        trailData.push({
          id: `${ac.id}:${i}`,
          path: seg.path,
          color: selected
            ? [255, 236, 200, Math.min(230, alpha + 30)]
            : [244, 238, 227, Math.min(200, alpha)],
        });
      });
    }

    const runwayPaths = airportFocus
      ? runwayPathsForFlow(runwayFlow).flatMap((path) => dashedRunwayPath(path))
      : SYD_RUNWAYS;
    const runways = runwayPaths.map((path, i) => ({
      id: `rwy-${i}`,
      path,
    }));

    const runwayLayer = new PathLayer<{ id: string; path: [number, number][] }>({
      id: "sydney-syd-runways",
      data: visible ? runways : [],
      getPath: (d) => d.path,
      getColor: airportFocus ? [232, 220, 196, 78] : [232, 220, 196, 48],
      getWidth: airportFocus ? 1.6 : 1.4,
      widthUnits: "pixels",
    });

    const trailLayer = new PathLayer<TrailSeg>({
      id: "sydney-flight-trails",
      data: trailData,
      getPath: (d) => d.path,
      getColor: (d) => d.color,
      getWidth: 1.2,
      widthUnits: "pixels",
      capRounded: true,
    });

    const icons = new IconLayer<Aircraft>({
      id: "sydney-flight-icons",
      data,
      pickable: true,
      billboard: true,
      sizeUnits: "pixels",
      getPosition: (d) => [d.lng, d.lat],
      getIcon: () => iconDef(PLANE_ICON_URL, 64, 64),
      getSize: (d) =>
        planeSize(zoom, d.id === selectedId || d.id === hoveredId),
      getAngle: (d) => -(d.headingDeg ?? 0),
      getColor: (d) => {
        const emphasis = d.id === selectedId || d.id === hoveredId;
        const dimmed = anySelection && !emphasis;
        return [255, 255, 255, dimmed ? 115 : 255];
      },
      onHover: (info: { object?: Aircraft; x: number; y: number }) => {
        setHoveredId(info.object?.id ?? null);
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: Aircraft }) => {
        onSelect?.(info.object ?? null);
      },
      updateTriggers: {
        getSize: `${zoom}:${selectedId ?? ""}:${hoveredId ?? ""}`,
        getColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
      },
    });

    const nose = new ScatterplotLayer<Aircraft>({
      id: "sydney-flight-nose",
      data: data.filter((d) => d.id === selectedId || d.id === hoveredId),
      getPosition: (d) => [d.lng, d.lat],
      getRadius: 2.1,
      radiusUnits: "pixels",
      getFillColor: [232, 196, 122, 230],
      stroked: false,
      pickable: false,
    });

    const hitTargets = new ScatterplotLayer<Aircraft>({
      id: "sydney-flight-hit",
      data,
      pickable: true,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: 11,
      radiusUnits: "pixels",
      getFillColor: [0, 0, 0, 0],
      stroked: false,
      onHover: (info: { object?: Aircraft; x: number; y: number }) => {
        setHoveredId(info.object?.id ?? null);
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: Aircraft }) => {
        onSelect?.(info.object ?? null);
      },
    });

    const showLabels = zoom >= 11.4;
    const labels = new TextLayer<Aircraft>({
      id: "sydney-flight-labels",
      data: showLabels
        ? data
        : data.filter((d) => d.id === selectedId || d.id === hoveredId),
      pickable: false,
      getPosition: (d) => [d.lng, d.lat],
      getText: (d) => displayCallsign(d),
      getSize: 10,
      getColor: [244, 236, 220, 175],
      getPixelOffset: [0, -14],
      fontFamily: "IBM Plex Mono, monospace",
    });

    overlayRef.current.setProps({
      layers: [runwayLayer, trailLayer, icons, nose, hitTargets, labels],
    });
  }, [
    data,
    map,
    onHover,
    onSelect,
    selectedId,
    selectedVehicleId,
    hoveredId,
    visible,
    zoom,
    anySelection,
    runwayFlow,
    airportFocus,
  ]);

  return null;
}
