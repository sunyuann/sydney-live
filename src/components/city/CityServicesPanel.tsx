"use client";

import { useState } from "react";
import type { AlertsSnapshot } from "@/lib/alerts/normalize";
import {
  ALERT_MODE_LABEL,
  ALERT_MODES,
  interleaveAlertsByMode,
  plainAlertText,
  type AlertMode,
} from "@/lib/alerts/normalize";
import type { AirSnapshot } from "@/lib/air/normalize";
import type { ParkRideSnapshot } from "@/lib/parkride/normalize";
import type { RfsSnapshot } from "@/lib/rfs/normalize";
import { rfsIncidentMeta } from "@/lib/rfs/normalize";
import type { GridSnapshot } from "@/lib/grid/types";
import { GridPulseCard } from "./GridPulseCard";
import { formatPm25 } from "@/lib/air/clamp";
import { ZoomButton } from "@/components/hud/ZoomButton";
import type { RfsIncident } from "@/lib/rfs/normalize";

interface CityServicesPanelProps {
  alerts: AlertsSnapshot | null;
  parkride: ParkRideSnapshot | null;
  air: AirSnapshot | null;
  rfs: RfsSnapshot | null;
  grid?: GridSnapshot | null;
  onTime?: number;
  delayed?: number;
  hubsOn?: boolean;
  onToggleHubs?: () => void;
  selectedIncident?: RfsIncident | null;
  onSelectIncident?: (incident: RfsIncident | null) => void;
  onZoomIncident?: () => void;
}

export function CityServicesPanel({
  alerts,
  parkride,
  air,
  rfs,
  grid = null,
  onTime = 0,
  delayed = 0,
  hubsOn = false,
  onToggleHubs,
  selectedIncident = null,
  onSelectIncident,
  onZoomIncident,
}: CityServicesPanelProps) {
  const [open, setOpen] = useState<"alerts" | "park" | "air" | "rfs">("alerts");
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const [alertMode, setAlertMode] = useState<AlertMode | "all">("all");
  const liveAlerts = alerts?.alerts ?? [];
  const modeCounts = Object.fromEntries(
    ALERT_MODES.map((mode) => [
      mode,
      liveAlerts.filter((alert) => alert.mode === mode).length,
    ]),
  ) as Record<AlertMode, number>;
  const visibleAlerts = interleaveAlertsByMode(
    alertMode === "all"
      ? liveAlerts
      : liveAlerts.filter((alert) => alert.mode === alertMode),
  );

  return (
    <div className="glass-panel pointer-events-auto w-full px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">City</span>
        <span className="flex items-center gap-2">
          {onToggleHubs && (
            <button
              type="button"
              className={`transit-chip ${hubsOn ? "transit-chip-on" : "transit-chip-off"}`}
              aria-pressed={hubsOn}
              onClick={onToggleHubs}
            >
              Hubs
            </button>
          )}
          <span className="font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
            <span title="NSW Rural Fire Service incidents near Sydney">
              {rfs ? `${rfs.nearSydney} bushfire` : "Bushfire unavailable"}
            </span>
          </span>
        </span>
      </div>
      <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
        {onTime + delayed > 0
          ? `${onTime} on time · ${delayed} delayed ≥5 min`
          : "Delay summary waits for live trip updates"}
      </p>
      <div className="mt-2">
        <GridPulseCard grid={grid} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(
          [
            ["alerts", "Alerts"],
            ["park", "Park&Ride"],
            ["air", "Air"],
            ["rfs", "Bushfire"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`transit-chip ${open === id ? "transit-chip-on" : "transit-chip-off"}`}
            onClick={() => setOpen(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {open === "alerts" && (
        <div className="city-alert-list mt-2">
          {alerts?.source !== "live" && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">
              {alerts?.reason ?? "Service alerts unavailable."}
            </p>
          )}
          {alerts?.source === "live" && liveAlerts.length > 0 && (
            <div className="city-alert-filters">
              <button
                type="button"
                className={`transit-chip ${alertMode === "all" ? "transit-chip-on" : "transit-chip-off"}`}
                onClick={() => setAlertMode("all")}
              >
                All {liveAlerts.length}
              </button>
              {ALERT_MODES.filter((mode) => modeCounts[mode] > 0).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`transit-chip ${alertMode === mode ? "transit-chip-on" : "transit-chip-off"}`}
                  onClick={() => setAlertMode(mode)}
                >
                  {ALERT_MODE_LABEL[mode]} {modeCounts[mode]}
                </button>
              ))}
            </div>
          )}
          {visibleAlerts.map((alert) => {
            const expanded = expandedAlert === alert.id;
            return (
              <button
                key={alert.id}
                type="button"
                className="city-alert-item"
                onClick={() =>
                  setExpandedAlert((current) => (current === alert.id ? null : alert.id))
                }
              >
                <p className="text-[0.72rem] leading-snug">
                  <span className="city-alert-mode">{ALERT_MODE_LABEL[alert.mode]}</span>
                  {" "}
                  {alert.header}
                </p>
                <p
                  className={`mt-0.5 text-[0.66rem] leading-snug text-[var(--text-muted)] ${
                    expanded ? "" : "city-alert-clamp"
                  }`}
                >
                  {plainAlertText(alert)}
                </p>
              </button>
            );
          })}
          {alerts?.source === "live" && alerts.alerts.length === 0 && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">No active disruptions.</p>
          )}
        </div>
      )}

      {open === "park" && (
        <div className="mt-2 space-y-1.5">
          {parkride?.source !== "live" && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">
              {parkride?.reason ?? "Park&Ride unavailable."}
            </p>
          )}
          {parkride?.facilities.slice(0, 6).map((facility) => (
            <div key={facility.id}>
              <div className="flex justify-between gap-2 text-[0.68rem]">
                <span className="truncate">{facility.name}</span>
                <span className="font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
                  {facility.free} free
                </span>
              </div>
              <div className="park-bar">
                <span style={{ width: `${Math.min(100, facility.occupancyPct)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {open === "air" && (
        <div className="mt-2 space-y-1">
          {air?.source !== "live" && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">
              {air?.reason ?? "Air quality unavailable."}
            </p>
          )}
          {air?.regions.map((region) => (
            <p key={region.id} className="flex justify-between gap-2 text-[0.7rem]">
              <span>{region.label}</span>
              <span className="font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
                {formatPm25(region.pm25)} · {region.category}
              </span>
            </p>
          ))}
        </div>
      )}

      {open === "rfs" && (
        <div className="mt-2 space-y-1">
          {rfs?.source !== "live" && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">
              {rfs?.reason ?? "Bushfire incident feed unavailable."}
            </p>
          )}
          {rfs?.incidents.slice(0, 5).map((incident) => {
            const meta = rfsIncidentMeta(incident);
            return (
              <button
                key={incident.id}
                type="button"
                className="city-alert-item"
                onClick={() => onSelectIncident?.(incident)}
              >
                <p className="text-[0.68rem] leading-snug">
                  {incident.title}
                  {meta ? (
                    <span className="ml-1 text-[var(--text-muted)]">· {meta}</span>
                  ) : null}
                </p>
              </button>
            );
          })}
          {rfs?.source === "live" && rfs.incidents.length === 0 && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">No incidents near Sydney metro.</p>
          )}
          {selectedIncident && (
            <div className="mt-2 border-t border-[rgba(232,211,176,0.12)] pt-2">
              <p className="text-[0.72rem]">{selectedIncident.title}</p>
              <p className="mt-1 text-[0.66rem] text-[var(--text-muted)]">
                {selectedIncident.location || selectedIncident.council || "Near Sydney"}
              </p>
              {onZoomIncident && (
                <div className="inspector-actions">
                  <ZoomButton onZoom={onZoomIncident} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
