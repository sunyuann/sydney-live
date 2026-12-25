"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { FocusView } from "@/lib/focusView";
import { MODE_COLORS } from "@/lib/transit/colors";
import type { LayerVisibility } from "@/components/hud/LayerPanel";

interface MapLegendProps {
  focusView: FocusView;
  layers?: LayerVisibility;
  shipsOn?: boolean;
  hubsOn?: boolean;
  radarOn?: boolean;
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
}: MapLegendProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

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
                  <Row
                    swatch={<i style={{ background: MODE_COLORS.train }} />}
                    label="Trains"
                  />
                )}
                {layers.nswTrains && (
                  <Row
                    swatch={<i style={{ background: MODE_COLORS.nsw_train }} />}
                    label="NSW TrainLink"
                    hint="Regional NSW TrainLink services"
                  />
                )}
                {layers.metro && (
                  <Row
                    swatch={<i style={{ background: MODE_COLORS.metro }} />}
                    label="Metro"
                  />
                )}
                {layers.lightRail && (
                  <Row
                    swatch={<i style={{ background: MODE_COLORS.light_rail }} />}
                    label="Light Rail"
                  />
                )}
                {layers.ferries && (
                  <Row
                    swatch={<i className="legend-ferry" />}
                    label="Ferries — boat silhouette"
                  />
                )}
                {layers.buses && (
                  <Row
                    swatch={<i style={{ background: MODE_COLORS.bus }} />}
                    label="Buses"
                  />
                )}
                {layers.flights && (
                  <Row swatch={<i className="legend-plane" />} label="Planes" />
                )}
                {layers.sunsetSpots && (
                  <Row
                    swatch={<i className="legend-pin legend-pin-sunset" />}
                    label="Sunset spots"
                  />
                )}
                {shipsOn && (
                  <Row
                    swatch={<i className="legend-ship" />}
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
                    swatch={<i className="legend-ship" />}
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
