"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { IconLayer, PathLayer, TextLayer } from "@deck.gl/layers";
import type { Aircraft } from "@/lib/flights";
import { SYD_RUNWAYS } from "@/lib/flights";
import { iconDef, PLANE_ICON_URL } from "@/lib/mapIcons";

interface FlightsDeckProps {
  map: MapLibreMap | null;
  aircraft: Aircraft[];
  visible: boolean;
  selectedId?: string | null;
  onHover: (craft: Aircraft | null, x: number, y: number) => void;
  onSelect?: (craft: Aircraft | null) => void;
}

interface Trail {
  id: string;
  path: [number, number][];
}

/** Short heading-aligned contrail so trails read on first paint. */
function headingTrail(ac: Aircraft, km = 3.8): [number, number][] {
  const heading = ((ac.headingDeg ?? 0) * Math.PI) / 180;
  const dLat = (Math.cos(heading) * km) / 110.54;
  const cosLat = Math.cos((ac.lat * Math.PI) / 180);
  const dLng = (Math.sin(heading) * km) / (111.32 * Math.max(0.2, cosLat));
  return [
    [ac.lng - dLng, ac.lat - dLat],
    [ac.lng, ac.lat],
  ];
}

export function FlightsDeck({
  map,
  aircraft,
  visible,
  selectedId = null,
  onHover,
  onSelect,
}: FlightsDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const trailsRef = useRef(new Map<string, [number, number][]>());
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(11);

  const data = useMemo(
    () => (visible ? aircraft.filter((a) => !a.onGround) : []),
    [aircraft, visible],
  );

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

    const trails = trailsRef.current;
    const liveIds = new Set(data.map((a) => a.id));
    for (const ac of data) {
      const prev = trails.get(ac.id) ?? [];
      const last = prev[prev.length - 1];
      if (!last || last[0] !== ac.lng || last[1] !== ac.lat) {
        trails.set(ac.id, [...prev, [ac.lng, ac.lat] as [number, number]].slice(-8));
      }
    }
    for (const id of [...trails.keys()]) {
      if (!liveIds.has(id)) trails.delete(id);
    }

    const trailData: Trail[] = data.map((ac) => {
      const history = trails.get(ac.id) ?? [];
      return {
        id: ac.id,
        path: history.length >= 2 ? history : headingTrail(ac),
      };
    });

    const runways = SYD_RUNWAYS.map((path, i) => ({
      id: `rwy-${i}`,
      path,
    }));

    const runwayLayer = new PathLayer<{ id: string; path: [number, number][] }>({
      id: "sydney-syd-runways",
      data: visible ? runways : [],
      getPath: (d) => d.path,
      getColor: [232, 220, 196, 70],
      getWidth: 2,
      widthUnits: "pixels",
    });

    const trailLayer = new PathLayer<Trail>({
      id: "sydney-flight-trails",
      data: trailData,
      getPath: (d) => d.path,
      getColor: (d) =>
        d.id === selectedId ? [255, 236, 200, 240] : [244, 232, 210, 210],
      getWidth: (d) => (d.id === selectedId ? 3.1 : 2.3),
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
      getIcon: () => iconDef(PLANE_ICON_URL),
      getSize: (d) =>
        d.id === selectedId || d.id === hoveredId ? 48 : 40,
      getAngle: (d) => -(d.headingDeg ?? 0),
      getColor: [255, 255, 255, 255],
      onHover: (info: { object?: Aircraft; x: number; y: number }) => {
        setHoveredId(info.object?.id ?? null);
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: Aircraft }) => {
        onSelect?.(info.object ?? null);
      },
      updateTriggers: { getSize: `${selectedId ?? ""}:${hoveredId ?? ""}` },
    });

    const showLabels = zoom >= 11.4;
    const labels = new TextLayer<Aircraft>({
      id: "sydney-flight-labels",
      data: showLabels
        ? data
        : data.filter((d) => d.id === selectedId || d.id === hoveredId),
      pickable: false,
      getPosition: (d) => [d.lng, d.lat],
      getText: (d) => d.callsign,
      getSize: 10,
      getColor: [244, 236, 220, 190],
      getPixelOffset: [0, -16],
      fontFamily: "IBM Plex Mono, monospace",
    });

    overlayRef.current.setProps({
      layers: [runwayLayer, trailLayer, icons, labels],
    });
  }, [data, map, onHover, onSelect, selectedId, hoveredId, visible, zoom]);

  return null;
}
