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
import { hexToRgba, lineColorForRoute } from "@/lib/transit/colors";
import {
  corridorLines,
  mergeFerryCorridors,
  type CorridorLine,
} from "@/lib/transit/corridors";
import { canonicalRouteId, corridorMatchesVehicle } from "@/lib/transit/labels";
import { subscribeCityMood, type TimeOfDay } from "@/lib/cityMood";
import { iconDef, vehicleIconUrl } from "@/lib/mapIcons";
import {
  busRadius,
  capsuleSize,
  ferrySize,
  ferryWake,
  metersPerPixel,
  offsetLngLat,
  wakeSegments,
} from "@/lib/mapGlyphs";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import { motionStore } from "@/lib/motion/store";
import { SYDNEY_HUBS, type TransitHub } from "@/lib/hubs";

interface TransitDeckProps {
  map: MapLibreMap | null;
  vehicles: GlideVehicle[];
  visibility: ModeVisibility;
  selectedId?: string | null;
  selectedFlightId?: string | null;
  highlightRoute?: string | null;
  linesVisible?: boolean;
  onHover: (vehicle: GlideVehicle | null, x: number, y: number) => void;
  onSelect?: (vehicle: GlideVehicle | null) => void;
  hubsVisible?: boolean;
  onSelectHub?: (hub: TransitHub | null) => void;
}

interface Bar {
  vehicle: GlideVehicle;
  path: [number, number][];
  color: string;
  width: number;
  halo: number;
}

interface WakeSeg {
  id: string;
  path: [number, number][];
  color: [number, number, number, number];
  width: number;
}

function dimAlpha(
  id: string,
  selectedId: string | null,
  hoveredId: string | null,
  anySelection: boolean,
  base: number,
): number {
  if (id === selectedId || id === hoveredId) return Math.min(255, base + 10);
  if (anySelection) return Math.round(base * 0.45);
  return base;
}

function capsulePath(
  v: GlideVehicle,
  lengthPx: number,
  zoom: number,
  pitchDeg: number,
): [number, number][] {
  const bearing = v.displayBearing ?? v.bearing ?? 0;
  const pitchScale = 1 + Math.max(0, pitchDeg - 20) / 180;
  const halfM = (lengthPx * pitchScale * metersPerPixel(v.displayLat, zoom)) / 2;
  return [
    offsetLngLat(v.displayLng, v.displayLat, (bearing + 180) % 360, halfM),
    offsetLngLat(v.displayLng, v.displayLat, bearing, halfM),
  ];
}

export function TransitDeck({
  map,
  vehicles,
  visibility,
  selectedId = null,
  selectedFlightId = null,
  highlightRoute = null,
  linesVisible = false,
  onHover,
  onSelect,
  hubsVisible = false,
  onSelectHub,
}: TransitDeckProps) {
  const liveVehicles = motionStore.vehicles.length ? motionStore.vehicles : vehicles;
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(11);
  const [pitch, setPitch] = useState(52);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");
  const [motionTick, setMotionTick] = useState(0);

  const visible = useMemo(
    () => liveVehicles.filter((v) => visibility[v.mode as TransitMode]),
    [liveVehicles, visibility],
  );
  const corridors = useMemo(() => {
    const lines = corridorLines(visibility);
    if (linesVisible) return mergeFerryCorridors(lines);
    if (!highlightRoute) return [];
    return lines.filter((line) =>
      corridorMatchesVehicle(line.route, line.mode, highlightRoute, line.mode),
    );
  }, [visibility, linesVisible, highlightRoute]);
  const anySelection = Boolean(selectedId || selectedFlightId);

  useEffect(() => {
    if (!map) return;
    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;
    const onView = () => {
      setZoom(map.getZoom());
      setPitch(map.getPitch());
    };
    onView();
    map.on("zoom", onView);
    map.on("pitch", onView);
    const unsub = subscribeCityMood((mood) => setTimeOfDay(mood.timeOfDay));
    return () => {
      unsub();
      map.off("zoom", onView);
      map.off("pitch", onView);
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

    const positionTrigger = `${visible.length}:${zoom.toFixed(2)}:${visible[0]?.updatedAt ?? 0}:${visible[0]?.displayLng.toFixed(4) ?? 0}`;
    const night = timeOfDay === "night" || timeOfDay === "dusk";
    const corridorHit = highlightRoute
      ? corridors.some((line) =>
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            visible.find((v) => v.route === highlightRoute)?.mode ?? line.mode,
          ),
        )
      : false;
    const corridorSelected = (line: CorridorLine) =>
      Boolean(
        highlightRoute &&
          corridorHit &&
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            visible.find((v) => v.route === highlightRoute)?.mode ?? line.mode,
          ),
      );

    const rails = visible.filter(
      (v) =>
        v.mode === "train" ||
        v.mode === "nsw_train" ||
        v.mode === "metro" ||
        v.mode === "light_rail",
    );
    const ferries = visible.filter((v) => v.mode === "ferry");
    const buses = visible.filter((v) => v.mode === "bus");

    const bars: Bar[] = rails
      .filter((v) => v.id === selectedId || v.id === hoveredId)
      .map((v) => {
        const size = capsuleSize(
          v.mode as "train" | "nsw_train" | "metro" | "light_rail",
          zoom,
          true,
        );
        return {
          vehicle: v,
          path: capsulePath(v, size.length, zoom, pitch),
          color: lineColorForRoute(v.route, v.mode),
          width: size.width,
          halo: size.width + 3.2,
        };
      });

    const halo = new PathLayer<CorridorLine>({
      id: "sydney-corridor-halo",
      data: corridors,
      getPath: (d) => d.path,
      getColor: (d) => {
        const selected = corridorSelected(d);
        const dimmed = Boolean(highlightRoute && corridorHit && !selected);
        return hexToRgba(
          d.mode === "ferry" && !selected ? "#5AB031" : d.color,
          selected ? 90 : dimmed ? 8 : d.mode === "ferry" ? 22 : night ? 48 : 32,
        );
      },
      getWidth: (d) => d.haloWidth,
      widthUnits: "pixels",
      capRounded: true,
      jointRounded: true,
      pickable: false,
      updateTriggers: { getColor: highlightRoute },
    });

    const stroke = new PathLayer<CorridorLine>({
      id: "sydney-corridor-stroke",
      data: corridors,
      getPath: (d) => d.path,
      getColor: (d) => {
        const selected = corridorSelected(d);
        const dimmed = Boolean(highlightRoute && corridorHit && !selected);
        const alpha = selected ? 220 : dimmed ? 18 : d.mode === "ferry" ? 48 : night ? 150 : 120;
        return hexToRgba(d.mode === "ferry" && !selected ? "#5AB031" : d.color, alpha);
      },
      getWidth: (d) =>
        corridorSelected(d) ? d.coreWidth + 0.7 : d.coreWidth,
      widthUnits: "pixels",
      capRounded: true,
      jointRounded: true,
      pickable: false,
      updateTriggers: {
        getColor: highlightRoute,
        getWidth: highlightRoute,
      },
    });

    const delayRings = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-delay-rings",
      data: visible.filter((v) => v.mode !== "bus" && v.delaySec >= 300),
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: 7.5,
      radiusUnits: "pixels",
      stroked: true,
      filled: false,
      getLineColor: (d) =>
        d.delaySec >= 480 ? [196, 92, 86, 120] : [214, 164, 90, 110],
      lineWidthUnits: "pixels",
      getLineWidth: 1.15,
      pickable: false,
      updateTriggers: { getPosition: positionTrigger },
    });

    const hubLayer = new ScatterplotLayer<TransitHub>({
      id: "sydney-hub-pins",
      data: hubsVisible ? SYDNEY_HUBS : [],
      getPosition: (d) => [d.lng, d.lat],
      getRadius: 5.4,
      radiusUnits: "pixels",
      getFillColor: [232, 211, 176, 210],
      stroked: true,
      getLineColor: [20, 16, 12, 210],
      lineWidthUnits: "pixels",
      getLineWidth: 1.2,
      pickable: true,
      onClick: (info: { object?: TransitHub }) => {
        onSelectHub?.(info.object ?? null);
      },
    });

    const hubLabels = new TextLayer<TransitHub>({
      id: "sydney-hub-labels",
      data: hubsVisible && zoom >= 13.2 ? SYDNEY_HUBS : [],
      pickable: false,
      getPosition: (d) => [d.lng, d.lat],
      getText: (d) => d.name,
      getSize: 10,
      getColor: [232, 211, 176, 200],
      getPixelOffset: [0, -11],
      fontFamily: "IBM Plex Mono, monospace",
    });

    const wakes: WakeSeg[] = [];
    for (const v of [...rails, ...ferries]) {
      const ferryWakeOn = v.mode === "ferry" && zoom >= 13.1;
      if (v.id !== selectedId && v.id !== hoveredId && !ferryWakeOn) continue;
      const bearing = v.displayBearing ?? v.bearing ?? 0;
      const color = lineColorForRoute(v.route, v.mode);
      const mpp = metersPerPixel(v.displayLat, zoom);
      const selected = v.id === selectedId;
      if (v.mode === "ferry") {
        ferryWake(
          v.displayLng,
          v.displayLat,
          bearing,
          (selected ? 34 : 20) * mpp,
        ).forEach((path, i) => {
          wakes.push({
            id: `${v.id}:fw:${i}`,
            path,
            color: hexToRgba(
              color,
              dimAlpha(v.id, selectedId, hoveredId, anySelection, selected ? 140 : 70),
            ),
            width: selected ? 1.6 : 1.1,
          });
        });
      } else {
        wakeSegments(
          v.displayLng,
          v.displayLat,
          bearing,
          (selected ? 28 : 16) * mpp,
          selected ? 5 : 3,
        ).forEach((seg, i) => {
          wakes.push({
            id: `${v.id}:w:${i}`,
            path: seg.path,
            color: hexToRgba(
              color,
              dimAlpha(
                v.id,
                selectedId,
                hoveredId,
                anySelection,
                Math.round((selected ? 170 : 110) * (1 - seg.t * 0.72)),
              ),
            ),
            width: selected ? 1.7 : 1.2,
          });
        });
      }
    }

    const wakeLayer = new PathLayer<WakeSeg>({
      id: "sydney-vehicle-wakes",
      data: wakes,
      getPath: (d) => d.path,
      getColor: (d) => d.color,
      getWidth: (d) => d.width,
      widthUnits: "pixels",
      capRounded: true,
      pickable: false,
    });

    const barHalo = new PathLayer<Bar>({
      id: "sydney-rail-halo",
      data: bars,
      getPath: (d) => d.path,
      getColor: (d) =>
        hexToRgba(
          d.color,
          dimAlpha(d.vehicle.id, selectedId, hoveredId, anySelection, 70),
        ),
      getWidth: (d) => d.halo,
      widthUnits: "pixels",
      capRounded: true,
      pickable: false,
      updateTriggers: {
        getPath: positionTrigger,
        getColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
        getWidth: zoom,
      },
    });

    const barCore = new PathLayer<Bar>({
      id: "sydney-rail-core",
      data: bars,
      getPath: (d) => d.path,
      getColor: (d) =>
        hexToRgba(
          d.color,
          dimAlpha(d.vehicle.id, selectedId, hoveredId, anySelection, 245),
        ),
      getWidth: (d) => d.width,
      widthUnits: "pixels",
      capRounded: true,
      pickable: true,
      onHover: (info: { object?: Bar; x: number; y: number }) => {
        const vehicle = info.object?.vehicle ?? null;
        setHoveredId(vehicle?.id ?? null);
        if (vehicle) onHover(vehicle, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: Bar }) => {
        onSelect?.(info.object?.vehicle ?? null);
      },
      updateTriggers: {
        getPath: positionTrigger,
        getColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
        getWidth: `${zoom}:${selectedId ?? ""}:${hoveredId ?? ""}`,
      },
    });

    const barHighlight = new PathLayer<Bar>({
      id: "sydney-rail-specular",
      data: bars.filter((d) => d.vehicle.mode === "metro" || zoom >= 13.5),
      getPath: (d) => d.path,
      getColor: [247, 243, 234, 120],
      getWidth: 1,
      widthUnits: "pixels",
      capRounded: true,
      pickable: false,
      updateTriggers: { getPath: positionTrigger },
    });

    const railDots = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-rail-dots",
      data: rails.filter((v) => v.id !== selectedId && v.id !== hoveredId),
      pickable: true,
      radiusUnits: "pixels",
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: 2.75,
      getFillColor: (d) =>
        hexToRgba(
          lineColorForRoute(d.route, d.mode),
          dimAlpha(d.id, selectedId, hoveredId, anySelection, 235),
        ),
      stroked: true,
      getLineColor: [11, 16, 22, 210],
      lineWidthUnits: "pixels",
      getLineWidth: 1.1,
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
        getFillColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
      },
    });

    const ferryIcons = new IconLayer<GlideVehicle>({
      id: "sydney-ferry-icons",
      data: ferries,
      pickable: true,
      billboard: true,
      sizeUnits: "pixels",
      getPosition: (d) => [d.displayLng, d.displayLat],
      getIcon: (d) =>
        iconDef(vehicleIconUrl("ferry", lineColorForRoute(d.route, d.mode)), 32, 20),
      getSize: (d) =>
        ferrySize(zoom, d.id === selectedId || d.id === hoveredId).width,
      getAngle: (d) => -(d.displayBearing ?? d.bearing ?? 0),
      getColor: (d) => [
        255,
        255,
        255,
        dimAlpha(d.id, selectedId, hoveredId, anySelection, 245),
      ],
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
        getSize: `${zoom}:${selectedId ?? ""}:${hoveredId ?? ""}`,
        getColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
      },
    });

    const busGlow = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-bus-glow",
      data: buses.length > 700 ? [] : buses,
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: (d) =>
        busRadius(zoom, d.id === selectedId || d.id === hoveredId) + 2.2,
      radiusUnits: "pixels",
      getFillColor: (d) =>
        hexToRgba(
          lineColorForRoute(d.route, d.mode),
          dimAlpha(d.id, selectedId, hoveredId, anySelection, 50),
        ),
      stroked: false,
      pickable: false,
      updateTriggers: {
        getPosition: positionTrigger,
        getFillColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
      },
    });

    const busDots = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-bus-dots",
      data: buses,
      pickable: true,
      radiusUnits: "pixels",
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: (d) =>
        busRadius(zoom, d.id === selectedId || d.id === hoveredId),
      getFillColor: (d) =>
        hexToRgba(
          zoom < 12.2 ? "#9eb4c4" : lineColorForRoute(d.route, d.mode),
          dimAlpha(
            d.id,
            selectedId,
            hoveredId,
            anySelection,
            zoom < 11.6 ? 70 : zoom < 12.6 ? 110 : 175,
          ),
        ),
      stroked: false,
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
        getRadius: `${zoom}:${selectedId ?? ""}:${hoveredId ?? ""}`,
        getFillColor: `${selectedId ?? ""}:${hoveredId ?? ""}:${anySelection}`,
      },
    });

    const hitTargets = new ScatterplotLayer<GlideVehicle>({
      id: "sydney-transit-hit",
      data: visible.filter((v) => v.mode !== "bus"),
      pickable: true,
      radiusUnits: "pixels",
      getPosition: (d) => [d.displayLng, d.displayLat],
      getRadius: 10,
      getFillColor: [8, 8, 8, 1],
      stroked: false,
      onHover: (info: { object?: GlideVehicle; x: number; y: number }) => {
        setHoveredId(info.object?.id ?? null);
        if (info.object) onHover(info.object, info.x, info.y);
        else onHover(null, 0, 0);
      },
      onClick: (info: { object?: GlideVehicle }) => {
        onSelect?.(info.object ?? null);
      },
      updateTriggers: { getPosition: positionTrigger },
    });

    const showPills = zoom >= 14.85;
    const labels = new TextLayer<GlideVehicle>({
      id: "sydney-route-pills",
      data: rails.filter(
        (d) => showPills || d.id === selectedId || d.id === hoveredId,
      ),
      pickable: false,
      getPosition: (d) => [d.displayLng, d.displayLat],
      getText: (d) => canonicalRouteId(d.route, d.mode),
      getSize: 9,
      getColor: [244, 239, 230, 210],
      getPixelOffset: [0, -9],
      fontFamily: "IBM Plex Mono, monospace",
      updateTriggers: { getPosition: positionTrigger },
    });

    overlayRef.current.setProps({
      layers: [
        halo,
        stroke,
        delayRings,
        hubLayer,
        hubLabels,
        wakeLayer,
        railDots,
        barHalo,
        barCore,
        barHighlight,
        ferryIcons,
        busGlow,
        busDots,
        hitTargets,
        labels,
      ],
    });
  }, [
    visible,
    corridors,
    map,
    onHover,
    onSelect,
    selectedId,
    selectedFlightId,
    hoveredId,
    highlightRoute,
    linesVisible,
    zoom,
    pitch,
    anySelection,
    timeOfDay,
    hubsVisible,
    onSelectHub,
    motionTick,
  ]);

  useEffect(() => {
    let last = 0;
    return motionStore.subscribe(() => {
      const now = performance.now();
      if (now - last < 50) return;
      last = now;
      setMotionTick(now);
    });
  }, []);

  return null;
}
