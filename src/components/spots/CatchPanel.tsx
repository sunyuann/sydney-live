"use client";

import type {
  ReachVerdict,
  SpotReachability,
  SunsetSpot,
} from "@/lib/spots";
import { formatDurationMinutes } from "@/lib/format/duration";
import { formatHm } from "@/lib/format/clock";
import { googleMapsDirectionsUrl, type CatchOrigin } from "@/lib/spots/origin";
import { ZoomButton } from "@/components/hud/ZoomButton";

interface CatchPanelProps {
  spots: SunsetSpot[];
  reachability: SpotReachability[];
  byId: Map<string, SpotReachability>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
  error: string | null;
  source: "demo" | "live" | null;
  origin?: CatchOrigin | null;
  originNote?: string | null;
  onUseLocation?: () => void;
  locating?: boolean;
  onClose?: () => void;
  eventLabel?: "sunset" | "sunrise";
  eventLine?: string | null;
  onZoom?: () => void;
}

function verdictLabel(v: ReachVerdict, eventLabel: "sunset" | "sunrise"): string {
  switch (v) {
    case "golden":
      return "Make golden hour";
    case "sunset":
      return eventLabel === "sunrise" ? "Make sunrise" : "Make sunset";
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
  origin,
  originNote = null,
  onUseLocation,
  locating = false,
  onClose,
  eventLabel = "sunset",
  eventLine = null,
  onZoom,
}: CatchPanelProps) {
  const selected = spots.find((s) => s.id === selectedId) ?? null;
  const selectedReach = selected ? byId.get(selected.id) : null;
  const fromUser = origin?.source === "user";

  const ordered = reachability
    .map((r) => spots.find((s) => s.id === r.spotId))
    .filter((s): s is SunsetSpot => Boolean(s));

  const mapsHref = selected
    ? googleMapsDirectionsUrl({
        destLat: selected.lat,
        destLng: selected.lng,
        originLat: fromUser ? origin?.lat : null,
        originLng: fromUser ? origin?.lng : null,
      })
    : null;

  return (
    <div className="glass-panel catch-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full bg-[#ffb060]"
            aria-hidden
          />
          <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {eventLabel === "sunrise" ? "Catch the sunrise" : "Catch the sunset"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="font-[family-name:var(--font-mono)] text-[0.65rem] uppercase tracking-wider text-[var(--text-muted)]"
            title={
              fromUser && selectedReach?.routingSource === "tfnsw"
                ? "Live TfNSW public transport routing from your location"
                : fromUser
                  ? "Rough estimate with a Sydney detour factor, not live TfNSW routing"
                  : source === "live"
                    ? "Live timing from the sun clocks"
                    : "Estimated travel times from the demo clocks"
            }
          >
            {loading && !spots.length
              ? "…"
              : fromUser && selectedReach?.routingSource === "tfnsw"
                ? "Live TfNSW"
                : fromUser
                  ? "Rough estimate"
                  : source === "live"
                    ? "Live timing"
                    : "Estimated travel times"}
          </span>
          {onClose && (
            <button
              type="button"
              className="catch-panel-close"
              aria-label={eventLabel === "sunrise" ? "Close Catch the sunrise" : "Close Catch the sunset"}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {eventLine && (
        <p className="mt-1.5 font-[family-name:var(--font-body)] text-[0.72rem] leading-snug text-[var(--text-primary)]/85">
          {eventLine}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="font-[family-name:var(--font-body)] text-[0.7rem] text-[var(--text-muted)]">
          From {origin?.name ?? "Circular Quay / CBD"}
        </span>
        {onUseLocation && origin?.source !== "user" && (
          <button
            type="button"
            className="transit-chip transit-chip-off"
            onClick={onUseLocation}
            disabled={locating}
          >
            {locating ? "Locating…" : "Use my location"}
          </button>
        )}
      </div>
      {originNote && (
        <p className="mt-1 font-[family-name:var(--font-body)] text-[0.64rem] leading-snug text-[var(--text-muted)]">
          {originNote}
        </p>
      )}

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
              {verdictLabel(selectedReach.verdict, eventLabel)}
            </span>
            <span className="font-[family-name:var(--font-mono)] text-[0.68rem] tabular-nums text-[var(--text-muted)]">
              {selectedReach.routingSource === "tfnsw" ? "" : "~"}
              {formatDurationMinutes(selectedReach.totalMinutes)} trip
            </span>
          </div>
          {selectedReach.routingSource === "tfnsw" && (
            <p className="mt-1 font-[family-name:var(--font-body)] text-[0.66rem] leading-snug text-[#f0d2a0]">
              Live TfNSW public transport
              {selectedReach.modesSummary ? ` · ${selectedReach.modesSummary}` : ""}
              {selectedReach.arrivalAt
                ? ` · arrive ${formatHm(selectedReach.arrivalAt)}`
                : ""}
            </p>
          )}
          {selectedReach.roughEstimate && (
            <p className="mt-1 font-[family-name:var(--font-body)] text-[0.66rem] leading-snug text-[var(--text-muted)]">
              {selectedReach.distanceKm != null
                ? `${selectedReach.distanceKm.toFixed(1)} km with a Sydney detour factor · rough estimate, not live TfNSW routing.`
                : "Rough estimate, not live TfNSW routing."}
            </p>
          )}
          <p className="mt-1.5 font-[family-name:var(--font-body)] text-[0.7rem] leading-snug text-[var(--text-muted)]">
            {selectedReach.summary}
          </p>
          {selectedReach.routingSource === "tfnsw" && selectedReach.liveLegs?.length ? (
            <ul className="mt-2 space-y-1">
              {selectedReach.liveLegs.map((leg, i) => (
                <li
                  key={`${selected.id}-live-leg-${i}`}
                  className="flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[0.65rem] text-[var(--text-muted)]"
                >
                  <span className="truncate text-[var(--text-primary)]/80">
                    {leg.label}
                  </span>
                  <span className="tabular-nums">{formatDurationMinutes(leg.minutes)}</span>
                </li>
              ))}
            </ul>
          ) : !selectedReach.roughEstimate && selectedReach.routingSource !== "tfnsw" ? (
            <ul className="mt-2 space-y-1">
              {selected.legs.map((leg, i) => (
                <li
                  key={`${selected.id}-leg-${i}`}
                  className="flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[0.65rem] text-[var(--text-muted)]"
                >
                  <span className="truncate text-[var(--text-primary)]/80">
                    {leg.label}
                  </span>
                  <span className="tabular-nums">{formatDurationMinutes(leg.minutes)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[0.65rem] text-[var(--text-muted)]">
                <span>Waiting & transfer time</span>
                <span className="tabular-nums">
                  {formatDurationMinutes(selectedReach.bufferMinutes)}
                </span>
              </li>
            </ul>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {onZoom && <ZoomButton onZoom={onZoom} />}
            {mapsHref && (
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="follow-btn"
              >
                Google Maps directions
              </a>
            )}
          </div>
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
                  {r ? `${formatDurationMinutes(r.totalMinutes)} · ${shortVerdict(r.verdict, eventLabel)}` : "—"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function shortVerdict(v: ReachVerdict, eventLabel: "sunset" | "sunrise"): string {
  switch (v) {
    case "golden":
      return "makes golden";
    case "sunset":
      return eventLabel === "sunrise" ? "makes sunrise" : "makes sunset";
    case "miss":
      return "too late";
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
