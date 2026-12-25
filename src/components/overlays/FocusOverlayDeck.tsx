"use client";

import { useEffect, useRef } from "react";
import type { IControl, Map as MapLibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { IconLayer, ScatterplotLayer } from "@deck.gl/layers";
import { iconDef, SHIP_ICON_URL } from "@/lib/mapIcons";
import { beachTone } from "@/lib/beaches/normalize";
import { hazardTone } from "@/lib/traffic/normalize";
import { rfsTone } from "@/lib/rfs/normalize";
import { vesselSizePx } from "@/lib/vessels";
import type { BeachSite } from "@/lib/beaches/types";
import type { TrafficCamera, TrafficHazard } from "@/lib/traffic/types";
import type { RfsIncident } from "@/lib/rfs/normalize";
import type { HarbourVessel } from "@/lib/vessels";
import type { StationObservation } from "@/lib/stations/parse";

interface FocusOverlayDeckProps {
  map: MapLibreMap | null;
  ships: HarbourVessel[];
  shipsVisible: boolean;
  cameras: TrafficCamera[];
  hazards: TrafficHazard[];
  beaches: BeachSite[];
  incidents: RfsIncident[];
  stations?: StationObservation[];
  selectedShipId: number | null;
  onSelectShip: (vessel: HarbourVessel | null) => void;
  onSelectCamera: (camera: TrafficCamera | null) => void;
  onSelectHazard: (hazard: TrafficHazard | null) => void;
  onSelectBeach: (beach: BeachSite | null) => void;
  onHoverStation?: (
    station: StationObservation | null,
    x: number,
    y: number,
  ) => void;
  onSelectStation?: (station: StationObservation | null) => void;
  onSelectIncident?: (incident: RfsIncident | null) => void;
  onZoomFeature?: () => void;
}

function beachColor(site: BeachSite): [number, number, number, number] {
  const tone = beachTone(site.rating);
  if (tone === "emerald") return [90, 196, 150, 210];
  if (tone === "amber") return [214, 164, 90, 210];
  return [196, 92, 86, 210];
}

function hazardColor(hazard: TrafficHazard): [number, number, number, number] {
  const tone = hazardTone(hazard.kind);
  if (tone === "crimson") return [196, 92, 86, 220];
  if (tone === "amber") return [214, 164, 90, 220];
  return [150, 154, 162, 210];
}

export function FocusOverlayDeck({
  map,
  ships,
  shipsVisible,
  cameras,
  hazards,
  beaches,
  incidents,
  stations = [],
  selectedShipId,
  onSelectShip,
  onSelectCamera,
  onSelectHazard,
  onSelectBeach,
  onHoverStation,
  onSelectStation,
  onSelectIncident,
  onZoomFeature,
}: FocusOverlayDeckProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const zoom = map?.getZoom() ?? 13;

  useEffect(() => {
    if (!map) return;
    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;
    return () => {
      try {
        map.removeControl(overlay as unknown as IControl);
      } catch {
        /* map already gone */
      }
      overlayRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (!overlayRef.current) return;
    const visibleShips = shipsVisible
      ? ships.filter((ship) =>
          zoom >= 14.15
            ? true
            : (ship.lengthM ?? 0) >= 28 ||
              ship.kind === "cargo" ||
              ship.kind === "tug" ||
              ship.kind === "passenger",
        )
      : [];
    const shipLayer = new IconLayer<HarbourVessel>({
      id: "harbour-ships",
      data: visibleShips,
      pickable: true,
      billboard: true,
      getIcon: () => iconDef(SHIP_ICON_URL, 28, 28),
      getPosition: (d) => [d.lon, d.lat],
      getSize: (d) => vesselSizePx(d.lengthM) + (d.mmsi === selectedShipId ? 3 : 0),
      getAngle: (d) => -(d.headingDeg ?? 0),
      sizeUnits: "pixels",
      onClick: (info) => {
        onSelectShip(info.object ?? null);
      },
    });
    const cameraLayer = new ScatterplotLayer<TrafficCamera>({
      id: "traffic-cameras",
      data: cameras,
      pickable: true,
      radiusUnits: "pixels",
      getRadius: 4.2,
      getFillColor: [232, 211, 176, 200],
      getPosition: (d) => [d.lng, d.lat],
      onClick: (info) => onSelectCamera(info.object ?? null),
    });
    const hazardLayer = new ScatterplotLayer<TrafficHazard>({
      id: "traffic-hazards",
      data: hazards,
      pickable: true,
      radiusUnits: "pixels",
      getRadius: 5,
      getFillColor: hazardColor,
      getPosition: (d) => [d.lng, d.lat],
      onClick: (info) => onSelectHazard(info.object ?? null),
    });
    const beachLayer = new ScatterplotLayer<BeachSite>({
      id: "beachwatch-sites",
      data: beaches,
      pickable: true,
      radiusUnits: "pixels",
      getRadius: 4,
      getFillColor: beachColor,
      getPosition: (d) => [d.lng, d.lat],
      onClick: (info) => onSelectBeach(info.object ?? null),
    });
    const stationLayer = new ScatterplotLayer<StationObservation>({
      id: "bom-stations",
      data: stations.filter((station) => station.source === "live"),
      pickable: true,
      radiusUnits: "pixels",
      getRadius: 4.4,
      getFillColor: [158, 196, 212, 200],
      getLineColor: [232, 211, 176, 160],
      stroked: true,
      lineWidthUnits: "pixels",
      getLineWidth: 1,
      getPosition: (d) => [d.lon, d.lat],
      onHover: (info) =>
        onHoverStation?.(info.object ?? null, info.x ?? 0, info.y ?? 0),
      onClick: (info) => {
        onSelectStation?.(info.object ?? null);
        onHoverStation?.(info.object ?? null, info.x ?? 0, info.y ?? 0);
      },
    });
    const rfsLayer = new ScatterplotLayer<RfsIncident>({
      id: "rfs-incidents",
      data: incidents,
      pickable: true,
      onClick: (info) => onSelectIncident?.(info.object ?? null),
      radiusUnits: "pixels",
      getRadius: 5.5,
      getFillColor: (d) => {
        const tone = rfsTone(d.category);
        if (tone === "crimson") return [196, 92, 86, 200];
        if (tone === "amber") return [214, 164, 90, 200];
        return [168, 156, 140, 190];
      },
      getPosition: (d) => [d.lng, d.lat],
    });
    overlayRef.current.setProps({
      layers: [beachLayer, rfsLayer, stationLayer, hazardLayer, cameraLayer, shipLayer],
    });
  }, [
    ships,
    shipsVisible,
    cameras,
    hazards,
    beaches,
    incidents,
    stations,
    selectedShipId,
    zoom,
    onSelectShip,
    onSelectCamera,
    onSelectHazard,
    onSelectBeach,
    onHoverStation,
    onSelectStation,
    onSelectIncident,
    onZoomFeature,
  ]);

  return null;
}
