"use client";

import {
  MODE_COLORS,
  MODE_LABELS,
} from "@/lib/transit/colors";
import {
  TRANSIT_MODES,
  type ModeVisibility,
  type TransitMode,
  type TransitSnapshot,
  type TransitSourceReport,
} from "@/lib/transit/types";
import type { GlideVehicle } from "@/lib/transit/interpolate";

interface TransitPanelProps {
  visibility: ModeVisibility;
  onToggle: (mode: TransitMode) => void;
  vehicles: GlideVehicle[];
  sources: TransitSourceReport[];
  networkHealth: TransitSnapshot["networkHealth"];
  feedMode: TransitSnapshot["mode"];
  keyed?: boolean;
  alerts?: TransitSnapshot["alerts"];
  loading: boolean;
  error: string | null;
}

function healthLabel(h: TransitSnapshot["networkHealth"]): string {
  switch (h) {
    case "healthy":
      return "Live · healthy";
    case "degraded":
      return "Live · degraded";
    case "offline":
      return "Offline";
    case "demo":
    default:
      return "Demo feed";
  }
}

function healthDot(h: TransitSnapshot["networkHealth"]): string {
  switch (h) {
    case "healthy":
      return "bg-[var(--accent-live)]";
    case "degraded":
      return "bg-[#ffb347]";
    case "offline":
      return "bg-[#ff6b6b]";
    default:
      return "bg-[var(--accent-live)]/70";
  }
}

export function TransitPanel({
  visibility,
  onToggle,
  vehicles,
  sources,
  networkHealth,
  feedMode,
  keyed = false,
  alerts = [],
  loading,
  error,
}: TransitPanelProps) {
  const counts = TRANSIT_MODES.reduce(
    (acc, mode) => {
      acc[mode] = vehicles.filter((v) => v.mode === mode).length;
      return acc;
    },
    {} as Record<TransitMode, number>,
  );

  const total = vehicles.filter((v) => visibility[v.mode]).length;
  const late = vehicles.filter(
    (v) => visibility[v.mode] && v.delaySec >= 180,
  ).length;

  return (
    <div className="glass-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${healthDot(networkHealth)}`}
            aria-hidden
          />
          <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Transit
          </span>
        </div>
        <span className="font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums text-[var(--text-primary)]/85">
          {loading ? "…" : `${total} live`}
        </span>
      </div>

      <p className="mt-1 font-[family-name:var(--font-body)] text-[0.7rem] text-[var(--text-muted)]">
        {!keyed ? "Needs key · demo fallback" : healthLabel(networkHealth)}
        {feedMode === "mixed" ? " · partial" : ""}
        {late > 0 ? ` · ${late} late` : ""}
      </p>
      {alerts[0] && (
        <p className="mt-1 font-[family-name:var(--font-body)] text-[0.68rem] leading-snug text-[var(--text-muted)]">
          {alerts[0].header}
        </p>
      )}

      {error && (
        <p className="mt-1 font-[family-name:var(--font-body)] text-[0.7rem] text-[#ff8a7a]">
          {error}
        </p>
      )}

      <div className="mt-3 hidden flex-wrap gap-1.5">
        {TRANSIT_MODES.map((mode) => {
          const on = visibility[mode];
          const src = sources.find((s) => s.mode === mode);
          const failed = src?.status === "error";
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onToggle(mode)}
              className={`transit-chip font-[family-name:var(--font-body)] ${
                on ? "transit-chip-on" : "transit-chip-off"
              }`}
              style={
                on
                  ? {
                      borderColor: `${MODE_COLORS[mode]}88`,
                      boxShadow: `inset 0 0 0 1px ${MODE_COLORS[mode]}33`,
                    }
                  : undefined
              }
              aria-pressed={on}
              title={
                failed
                  ? `${MODE_LABELS[mode]} feed error`
                  : MODE_LABELS[mode]
              }
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{
                  background: on ? MODE_COLORS[mode] : "#666",
                  opacity: failed ? 0.4 : 1,
                }}
                aria-hidden
              />
              {MODE_LABELS[mode]}
              <span className="tabular-nums opacity-70">{counts[mode]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
