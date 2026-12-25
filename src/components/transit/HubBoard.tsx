"use client";

import { formatDelay } from "@/lib/transit/colors";
import type { DepartureBoard } from "@/lib/transit/departures";
import type { TransitHub } from "@/lib/hubs";

export function HubBoard({
  hub,
  board,
  loading,
  onClose,
}: {
  hub: TransitHub;
  board: DepartureBoard | null;
  loading: boolean;
  onClose: () => void;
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
      {loading && !board ? (
        <p className="inspector-meta">Loading board…</p>
      ) : board?.status !== "live" ? (
        <p className="inspector-meta">{board?.reason ?? "unavailable"}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {board.departures.map((row, i) => (
            <li
              key={`${row.line}-${row.plannedAt ?? i}`}
              className="flex items-baseline justify-between gap-3 font-[family-name:var(--font-mono)] text-[0.62rem]"
            >
              <span>
                {row.line} · {row.destination}
                {row.platform ? ` · ${row.platform}` : ""}
              </span>
              <span className="text-[var(--text-muted)]">
                {row.estimatedAt
                  ? new Date(row.estimatedAt).toLocaleTimeString("en-AU", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                      timeZone: "Australia/Sydney",
                    })
                  : "—"}
                {row.delaySec != null ? ` · ${formatDelay(row.delaySec)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
