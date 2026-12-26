"use client";

import { formatDelay } from "@/lib/transit/colors";
import { cleanDestination, displayRouteName } from "@/lib/transit/labels";
import type { DepartureBoard } from "@/lib/transit/departures";
import type { TransitMode } from "@/lib/transit/types";
import type { TransitHub } from "@/lib/hubs";
import { ZoomButton } from "@/components/hud/ZoomButton";

function departureMode(mode: string | null): TransitMode {
  if (
    mode === "train" ||
    mode === "nsw_train" ||
    mode === "metro" ||
    mode === "light_rail" ||
    mode === "ferry" ||
    mode === "bus"
  ) {
    return mode;
  }
  return "train";
}

function routeHint(line: string): string {
  const code = line.trim().toUpperCase();
  if (/^T\d/.test(code)) return "Sydney Trains line";
  if (/^M\d/.test(code)) return "Metro line";
  if (/^F\d/.test(code)) return "Ferry route";
  if (/^L\d/.test(code)) return "Light Rail line";
  if (/^BMT|CCN|SCO|SHL|HUN/.test(code)) return "NSW TrainLink";
  return "Route";
}

export function HubBoard({
  hub,
  board,
  loading,
  onClose,
  onZoom,
}: {
  hub: TransitHub;
  board: DepartureBoard | null;
  loading: boolean;
  onClose: () => void;
  onZoom?: () => void;
}) {
  return (
    <div className="inspector-card pointer-events-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="inspector-kicker">Departures</p>
          <p className="inspector-title">{hub.name}</p>
        </div>
        <button type="button" className="inspector-close" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="mt-1 font-[family-name:var(--font-body)] text-[0.62rem] leading-snug text-[var(--text-muted)]">
        Live times use vehicle tracking. Scheduled is the timetable.
      </p>
      {loading && !board ? (
        <p className="inspector-meta">Loading board…</p>
      ) : board?.status !== "live" ? (
        <p className="inspector-meta">{board?.reason ?? "Departures unavailable"}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {board.departures.map((row, i) => {
            const live = Boolean(row.estimatedAt);
            const stamp = row.estimatedAt ?? row.plannedAt;
            return (
              <li
                key={`${row.line}-${row.plannedAt ?? i}`}
                className="flex items-baseline justify-between gap-3 font-[family-name:var(--font-mono)] text-[0.62rem]"
              >
                <span title={routeHint(row.line)}>
                  {displayRouteName(row.line, departureMode(row.mode))} · {cleanDestination(row.destination, row.line, departureMode(row.mode))}
                  {row.platform ? ` · ${row.platform}` : ""}
                </span>
                <span className="hub-board-status text-[var(--text-muted)]">
                  {stamp
                    ? new Date(stamp).toLocaleTimeString("en-AU", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                        timeZone: "Australia/Sydney",
                      })
                    : "Time TBA"}
                  {` · ${live ? "Live" : "Scheduled"}`}
                  {row.delaySec != null ? ` · ${formatDelay(row.delaySec)}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {onZoom && (
        <div className="inspector-actions">
          <ZoomButton onZoom={onZoom} />
        </div>
      )}
    </div>
  );
}
