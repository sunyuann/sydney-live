"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { FocusView } from "@/lib/focusView";
import {
  BUS_ICON_URL,
  FERRY_ICON_URL,
  LIGHT_RAIL_ICON_URL,
  METRO_ICON_URL,
  NSW_TRAIN_ICON_URL,
  PLANE_ICON_URL,
  SHIP_ICON_URL,
  TRAIN_ICON_URL,
} from "@/lib/mapIcons";
import type { LayerVisibility } from "@/components/hud/LayerPanel";

interface MapLegendProps {
  focusView: FocusView;
  layers?: LayerVisibility;
  shipsOn?: boolean;
  hubsOn?: boolean;
  radarOn?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function Glyph({ src, wide = false }: { src: string; wide?: boolean }) {
  return (
    // Legend glyphs reuse the same SVG data URLs as the map markers.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={wide ? "map-legend-glyph map-legend-glyph-wide" : "map-legend-glyph"}
    />
  );
}

function Row({
  swatch,
  label,
  hint,
}: {
  swatch: ReactNode;
  label: string;
  hint?: string;
}) {
  return (
    <li className="map-legend-row" title={hint}>
      <span className="map-legend-swatch" aria-hidden>
        {swatch}
      </span>
      <span>{label}</span>
    </li>
  );
}

export function MapLegend({
  focusView,
  layers,
  shipsOn = false,
  hubsOn = false,
  radarOn = false,
  open: openProp,
  onOpenChange,
}: MapLegendProps) {
  const [openUncontrolled, setOpenUncontrolled] = useState(false);
  const open = openProp ?? openUncontrolled;
  const setOpen = (next: boolean | ((value: boolean) => boolean)) => {
    const value = typeof next === "function" ? next(open) : next;
    if (openProp == null) setOpenUncontrolled(value);
    onOpenChange?.(value);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (openProp == null) setOpenUncontrolled(false);
      onOpenChange?.(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openProp, onOpenChange]);

  return (
    <div className="map-legend pointer-events-auto">
      <button
        type="button"
        className={`map-legend-pill ${open ? "map-legend-pill-on" : ""}`}
        aria-expanded={open}
        aria-label={open ? "Hide map key" : "Show map key"}
        onClick={() => setOpen((value) => !value)}
      >
        Key
      </button>
      {open && (
        <div className="map-legend-pop" role="dialog" aria-label="Map key">
          <p className="hud-kicker">On this view</p>
          <ul className="map-legend-list">
            {focusView === "live" && layers && (
              <>
                {layers.trains && (
                  <Row swatch={<Glyph src={TRAIN_ICON_URL} wide />} label="Trains" />
                )}
                {layers.nswTrains && (
                  <Row
                    swatch={<Glyph src={NSW_TRAIN_ICON_URL} wide />}
                    label="NSW TrainLink"
                    hint="Regional NSW TrainLink services"
                  />
                )}
                {layers.metro && (
                  <Row swatch={<Glyph src={METRO_ICON_URL} wide />} label="Metro" />
                )}
                {layers.lightRail && (
                  <Row
                    swatch={<Glyph src={LIGHT_RAIL_ICON_URL} wide />}
                    label="Light Rail"
                  />
                )}
                {layers.ferries && (
                  <Row
                    swatch={<Glyph src={FERRY_ICON_URL} />}
                    label="Ferries — boat silhouette"
                  />
                )}
                {layers.buses && (
                  <Row swatch={<Glyph src={BUS_ICON_URL} />} label="Buses" />
                )}
                {layers.flights && (
                  <Row swatch={<Glyph src={PLANE_ICON_URL} />} label="Planes" />
                )}
                {layers.sunsetSpots && (
                  <Row
                    swatch={<i className="legend-pin legend-pin-sunset" />}
                    label="Sunset spots"
                  />
                )}
                {shipsOn && (
                  <Row
                    swatch={<Glyph src={SHIP_ICON_URL} />}
                    label="Harbour ships — white arrow"
                    hint="AIS ships, distinct from ferry silhouettes"
                  />
                )}
                {hubsOn && (
                  <Row
                    swatch={<i className="legend-pin" />}
                    label="Transit hubs"
                  />
                )}
                {(layers.trains || layers.lightRail) && (
                  <>
                    <Row
                      swatch={<i className="legend-delay legend-delay-amber" />}
                      label="5+ min late"
                    />
                    <Row
                      swatch={<i className="legend-delay legend-delay-red" />}
                      label="8+ min late"
                    />
                  </>
                )}
              </>
            )}
            {focusView === "sky" && (
              <>
                <Row
                  swatch={<i className="legend-pin legend-pin-sunset" />}
                  label="Sunrise / sunset spots"
                />
                <Row
                  swatch={<i className="legend-pin legend-pin-bom" />}
                  label="BoM weather stations"
                />
                {radarOn && (
                  <Row swatch={<i className="legend-radar" />} label="Rain radar" />
                )}
              </>
            )}
            {focusView === "roads" && (
              <>
                <Row
                  swatch={<i className="legend-pin" />}
                  label="Traffic cameras"
                />
                <Row
                  swatch={<i className="legend-pin legend-pin-hazard" />}
                  label="Road hazards"
                />
              </>
            )}
            {focusView === "coast" && (
              <>
                <Row
                  swatch={<i className="legend-pin legend-pin-good" />}
                  label="Beachwatch Good water quality"
                />
                <Row
                  swatch={<i className="legend-pin legend-pin-fair" />}
                  label="Beachwatch Fair water quality"
                />
                <Row
                  swatch={<i className="legend-pin legend-pin-poor" />}
                  label="Beachwatch Poor water quality"
                />
                {shipsOn && (
                  <Row
                    swatch={<Glyph src={SHIP_ICON_URL} />}
                    label="Harbour ships — white arrow"
                  />
                )}
              </>
            )}
            {focusView === "city" && (
              <>
                <Row
                  swatch={<i className="legend-pin legend-pin-hazard" />}
                  label="Bushfire incidents"
                  hint="NSW Rural Fire Service (RFS)"
                />
                {hubsOn && (
                  <Row swatch={<i className="legend-pin" />} label="Transit hubs" />
                )}
                <Row
                  swatch={<i className="legend-pin legend-pin-park" />}
                  label="Park&Ride"
                />
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
