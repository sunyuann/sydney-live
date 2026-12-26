"use client";

import type { MarineSnapshot } from "@/lib/marine";
import type { BeachSite, BeachSnapshot } from "@/lib/beaches/types";
import type { VesselSnapshot } from "@/lib/vessels";
import { beachTone } from "@/lib/beaches/normalize";
import type { UvSnapshot } from "@/lib/uv/getUv";
import type { TideSnapshot } from "@/lib/tides/getTides";
import type { SharkSnapshot } from "@/lib/sharks/getSharks";
import { UvReadout } from "@/components/sky/UvReadout";
import { TideSparkline } from "./TideSparkline";
import { ZoomButton } from "@/components/hud/ZoomButton";

interface CoastPanelProps {
  marine: MarineSnapshot | null;
  marineLoading: boolean;
  beaches: BeachSnapshot | null;
  beachesLoading: boolean;
  vessels: VesselSnapshot | null;
  vesselsLoading: boolean;
  shipsOn: boolean;
  onToggleShips: () => void;
  selectedBeach: BeachSite | null;
  onCloseBeach: () => void;
  uv?: UvSnapshot | null;
  uvLoading?: boolean;
  tides?: TideSnapshot | null;
  sharks?: SharkSnapshot | null;
  onZoomBeach?: () => void;
}

export function CoastPanel({
  marine,
  marineLoading,
  beaches,
  beachesLoading,
  vessels,
  vesselsLoading,
  shipsOn,
  onToggleShips,
  selectedBeach,
  onCloseBeach,
  uv = null,
  uvLoading = false,
  tides = null,
  sharks = null,
  onZoomBeach,
}: CoastPanelProps) {
  const bondi = marine?.sites.find((s) => s.id === "bondi");
  const harbour = marine?.sites.find((s) => s.id === "harbour");
  const waiting =
    (marineLoading && !marine) ||
    (beachesLoading && !beaches) ||
    (vesselsLoading && !vessels);

  return (
    <div className="glass-panel pointer-events-auto w-full px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">Coast</span>
        <button
          type="button"
          className={`transit-chip ${shipsOn ? "transit-chip-on" : "transit-chip-off"}`}
          aria-pressed={shipsOn}
          onClick={onToggleShips}
        >
          Ships
        </button>
      </div>
      {waiting ? (
        <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.62rem] leading-relaxed text-[var(--text-muted)]">
          Loading coast & vessels…
        </p>
      ) : (
        <>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.62rem] leading-relaxed text-[var(--text-muted)]">
            {bondi
              ? `Bondi swell ${bondi.swellHeightM.toFixed(1)} m / ${bondi.swellPeriodS.toFixed(0)} s · ${Math.round(bondi.swellDirectionDeg)}°`
              : "Marine conditions unavailable"}
            {harbour
              ? ` · Harbour chop ${harbour.waveHeightM.toFixed(1)} m · ${harbour.seaTempC.toFixed(1)}°`
              : ""}
            {bondi ? ` · wind ${Math.round(bondi.windKmh)} / gust ${Math.round(bondi.windGustKmh)} km/h` : ""}
          </p>
          <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
            Beachwatch {beaches?.source === "live" ? `${beaches.sites.length} sites` : "unavailable"}
            {" · "}
            Harbour ships {vessels?.source === "live" ? `${vessels.vessels.length} live` : vessels?.reason ?? "offline"}
          </p>
          <div className="mt-1.5">
            <UvReadout uv={uv} loading={uvLoading} />
          </div>
          <TideSparkline hourly={marine?.hourly} tides={tides} />
          {sharks?.render && (
            <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
              SharkSmart · {sharks.detections.length} recent Sydney detections
            </p>
          )}
        </>
      )}
      <div className="mt-2 flex flex-wrap gap-2 text-[0.6rem] text-[var(--text-muted)]">
        <span className="w-full text-[0.62rem] text-[var(--text-muted)]">Beachwatch water quality</span>
        <span className="inline-flex items-center gap-1"><i className="beach-dot beach-dot-emerald" /> Good</span>
        <span className="inline-flex items-center gap-1"><i className="beach-dot beach-dot-amber" /> Fair</span>
        <span className="inline-flex items-center gap-1"><i className="beach-dot beach-dot-crimson" /> Poor</span>
      </div>
      {selectedBeach && (
        <div className="mt-2.5 border-t border-[rgba(232,211,176,0.12)] pt-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-[family-name:var(--font-display)] text-[1rem]">{selectedBeach.name}</p>
            <button type="button" className="catch-panel-close" onClick={onCloseBeach} aria-label="Close beach">
              ×
            </button>
          </div>
          <p className="mt-1 text-[0.72rem]">
            {selectedBeach.rating}
            <span className={`ml-2 beach-tone-${beachTone(selectedBeach.rating)}`}>
              {selectedBeach.forecast}
            </span>
          </p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
            {selectedBeach.sampledAt
              ? `Last sample ${selectedBeach.sampledAt.slice(0, 10)}`
              : "Sample date unavailable"}
          </p>
          <p className="mt-1 text-[0.7rem] leading-snug text-[var(--text-muted)]">
            {selectedBeach.guidance}
          </p>
          {onZoomBeach && (
            <div className="inspector-actions">
              <ZoomButton onZoom={onZoomBeach} />
            </div>
          )}
        </div>
      )}
      {vessels?.attribution && (
        <p
          className="mt-2 font-[family-name:var(--font-mono)] text-[0.55rem] text-[var(--text-muted)]"
          title={vessels.attribution}
        >
          Harbour ships · live AIS feed
          <span className="mt-0.5 block opacity-70">{vessels.attribution}</span>
        </p>
      )}
    </div>
  );
}
