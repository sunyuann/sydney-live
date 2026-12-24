"use client";

import { useState } from "react";
import type { AlertsSnapshot } from "@/lib/alerts/normalize";
import { ALERT_MODE_LABEL, plainAlertText } from "@/lib/alerts/normalize";
import type { AirSnapshot } from "@/lib/air/normalize";
import type { ParkRideSnapshot } from "@/lib/parkride/normalize";
import type { RfsSnapshot } from "@/lib/rfs/normalize";
import { rfsIncidentMeta } from "@/lib/rfs/normalize";

interface CityServicesPanelProps {
  alerts: AlertsSnapshot | null;
  parkride: ParkRideSnapshot | null;
  air: AirSnapshot | null;
  rfs: RfsSnapshot | null;
}

export function CityServicesPanel({
  alerts,
  parkride,
  air,
  rfs,
}: CityServicesPanelProps) {
  const [open, setOpen] = useState<"alerts" | "park" | "air" | "rfs">("alerts");
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);

  return (
    <div className="glass-panel pointer-events-auto w-full px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">City</span>
        <span className="font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
          {rfs ? `${rfs.nearSydney} RFS` : "RFS —"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(
          [
            ["alerts", "Alerts"],
            ["park", "Park&Ride"],
            ["air", "Air"],
            ["rfs", "RFS"],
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
          {alerts?.alerts.slice(0, 6).map((alert) => {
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
                {region.pm25 != null ? `${region.pm25} µg` : "—"} · {region.category}
              </span>
            </p>
          ))}
        </div>
      )}

      {open === "rfs" && (
        <div className="mt-2 space-y-1">
          {rfs?.source !== "live" && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">
              {rfs?.reason ?? "RFS feed unavailable."}
            </p>
          )}
          {rfs?.incidents.slice(0, 5).map((incident) => {
            const meta = rfsIncidentMeta(incident);
            return (
              <p key={incident.id} className="text-[0.68rem] leading-snug">
                {incident.title}
                {meta ? (
                  <span className="ml-1 text-[var(--text-muted)]">· {meta}</span>
                ) : null}
              </p>
            );
          })}
          {rfs?.source === "live" && rfs.incidents.length === 0 && (
            <p className="text-[0.7rem] text-[var(--text-muted)]">No incidents near Sydney metro.</p>
          )}
        </div>
      )}
    </div>
  );
}
