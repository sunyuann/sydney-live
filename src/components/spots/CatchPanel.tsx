"use client";

import type {
  ReachVerdict,
  SpotReachability,
  SunsetSpot,
} from "@/lib/spots";

interface CatchPanelProps {
  spots: SunsetSpot[];
  reachability: SpotReachability[];
  byId: Map<string, SpotReachability>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
  error: string | null;
  source: "demo" | "live" | null;
  originName?: string | null;
  onClose?: () => void;
  eventLabel?: "sunset" | "sunrise";
}

function verdictLabel(v: ReachVerdict): string {
  switch (v) {
    case "golden":
      return "Make golden hour";
    case "sunset":
      return "Make sunset";
    case "miss":
      return "Too late";
    default:
      return "Timing…";
  }
}

function verdictClass(v: ReachVerdict): string {
  switch (v) {
    case "golden":
      return "catch-verdict-golden";
    case "sunset":
      return "catch-verdict-sunset";
    case "miss":
      return "catch-verdict-miss";
    default:
      return "catch-verdict-unknown";
  }
}

export function CatchPanel({
  spots,
  reachability,
  byId,
  selectedId,
  onSelect,
  loading,
  error,
  source,
  originName,
  onClose,
  eventLabel = "sunset",
}: CatchPanelProps) {
  const selected = spots.find((s) => s.id === selectedId) ?? null;
  const selectedReach = selected ? byId.get(selected.id) : null;

  // Keep list order from ranked reachability
  const ordered = reachability
    .map((r) => spots.find((s) => s.id === r.spotId))
    .filter((s): s is SunsetSpot => Boolean(s));

  return (
    <div className="glass-panel catch-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full bg-[#ffb060]"
            aria-hidden
          />
          <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {eventLabel === "sunrise" ? "Catch the sky" : "Catch the sunset"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-[family-name:var(--font-mono)] text-[0.65rem] uppercase tracking-wider text-[var(--text-muted)]">
            {loading && !spots.length
              ? "…"
              : source === "live"
                ? "Live clocks"
                : "Demo"}
          </span>
          {onClose && (
            <button
              type="button"
              className="catch-panel-close"
              aria-label={eventLabel === "sunrise" ? "Close Catch the Sky" : "Close Catch the Sunset"}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {error && !spots.length && (
        <p className="mt-2 font-[family-name:var(--font-body)] text-[0.7rem] text-[#ff8a7a]">
          {error}
        </p>
      )}

      {selected && selectedReach && (
        <div className="mt-2.5 border-b border-[rgba(240,170,100,0.14)] pb-2.5">
          <p className="font-[family-name:var(--font-display)] text-[1.15rem] leading-tight tracking-[-0.02em] text-[var(--text-primary)]">
            {selected.name}
          </p>
          <p className="mt-1 font-[family-name:var(--font-body)] text-[0.72rem] leading-snug text-[var(--text-muted)]">
            {selected.blurb}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`catch-verdict ${verdictClass(selectedReach.verdict)}`}
            >
              {verdictLabel(selectedReach.verdict)}
            </span>
            <span className="font-[family-name:var(--font-mono)] text-[0.68rem] tabular-nums text-[var(--text-muted)]">
              ~{selectedReach.totalMinutes} min
              {originName ? ` from ${originName}` : ""}
            </span>
          </div>
          <p className="mt-1.5 font-[family-name:var(--font-body)] text-[0.7rem] leading-snug text-[var(--text-muted)]">
            {selectedReach.summary}
          </p>
          <ul className="mt-2 space-y-1">
            {selected.legs.map((leg, i) => (
              <li
                key={`${selected.id}-leg-${i}`}
                className="flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[0.65rem] text-[var(--text-muted)]"
              >
                <span className="truncate text-[var(--text-primary)]/80">
                  {leg.label}
                </span>
                <span className="tabular-nums">{leg.minutes}m</span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[0.65rem] text-[var(--text-muted)]">
              <span>Buffer / waits</span>
              <span className="tabular-nums">
                {selectedReach.bufferMinutes}m
              </span>
            </li>
          </ul>
        </div>
      )}

      <ul className="catch-spot-list mt-2 max-h-[min(42vh,320px)] space-y-1 overflow-y-auto pr-0.5 pb-2 sm:max-h-[min(52vh,420px)]">
        {ordered.map((spot) => {
          const r = byId.get(spot.id);
          const active = spot.id === selectedId;
          return (
            <li key={spot.id}>
              <button
                type="button"
                className={`catch-spot-row ${active ? "catch-spot-row-active" : ""}`}
                onClick={() => onSelect(spot.id)}
              >
                <span className="min-w-0 flex-1 truncate text-left">
                  {spot.name}
                </span>
                <span
                  className={`shrink-0 font-[family-name:var(--font-mono)] text-[0.62rem] tabular-nums ${
                    r ? verdictTone(r.verdict) : "text-[var(--text-muted)]"
                  }`}
                >
                  {r ? `${r.totalMinutes}m · ${shortVerdict(r.verdict)}` : "—"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function shortVerdict(v: ReachVerdict): string {
  switch (v) {
    case "golden":
      return "golden";
    case "sunset":
      return "sunset";
    case "miss":
      return "miss";
    default:
      return "…";
  }
}

function verdictTone(v: ReachVerdict): string {
  switch (v) {
    case "golden":
      return "text-[#ffb060]";
    case "sunset":
      return "text-[#f0a060]";
    case "miss":
      return "text-[var(--text-muted)]";
    default:
      return "text-[var(--text-muted)]";
  }
}
