"use client";

import type { SkyForecast } from "@/lib/sky";
import { formatSkyClock } from "@/lib/sky";
import type { TimePreviewState } from "@/lib/timePreview";
import { skyPreviewMinutes } from "@/lib/sky";
import type { UvSnapshot } from "@/lib/uv/getUv";
import type { RadarSnapshot } from "@/lib/radar/select";
import type { RunwayInference } from "@/lib/flights/runways";
import { UvReadout } from "./UvReadout";
import { RadarPlaybackBar } from "./RadarPlaybackBar";
import { RunwayReadout } from "@/components/hud/RunwayReadout";
import { FeedDegraded } from "@/components/FeedDegraded";
import type { StationsSnapshot } from "@/lib/stations/getStations";
import { BomStationsReadout } from "./BomStationsReadout";
import { gradeToneClass, SCORE_CLOUD_TOOLTIP } from "@/lib/sky/grade";
import { CopyViewLink } from "@/components/hud/CopyViewLink";
import { skyReadoutAt } from "@/lib/sky/scrubber";
import { sydneyMinutesNow } from "@/lib/timePreview";

interface SkyPanelProps {
  sky: SkyForecast | null;
  loading: boolean;
  error: string | null;
  timePreview: TimePreviewState;
  onPreview: (next: TimePreviewState) => void;
  uv?: UvSnapshot | null;
  uvLoading?: boolean;
  radar?: RadarSnapshot | null;
  radarOn?: boolean;
  onToggleRadar?: () => void;
  radarIn3d?: boolean;
  onSwitchTo2d?: () => void;
  radarFrameIndex?: number;
  radarPlaying?: boolean;
  onToggleRadarPlay?: () => void;
  onRadarScrub?: (index: number) => void;
  runway?: RunwayInference | null;
  stations?: StationsSnapshot | null;
  viewHref?: string;
}

function gradeTone(grade: string): string {
  return gradeToneClass(grade);
}

export function SkyPanel({
  sky,
  loading,
  error,
  timePreview,
  onPreview,
  uv = null,
  uvLoading = false,
  radar = null,
  radarOn = false,
  onToggleRadar,
  radarIn3d = false,
  onSwitchTo2d,
  radarFrameIndex = 0,
  radarPlaying = false,
  onToggleRadarPlay,
  onRadarScrub,
  runway = null,
  stations = null,
  viewHref,
}: SkyPanelProps) {
  const previewMinutes =
    timePreview.mode === "live" ? sydneyMinutesNow() : timePreview.minutes;
  const previewReadout =
    timePreview.mode === "preview" ? skyReadoutAt(sky, previewMinutes) : null;
  const windows = sky?.featuredSunset ?? sky?.today;
  const chips = [
    ["Now", null],
    ["Sunrise", "sunrise"],
    ["Golden morning", "goldenAm"],
    ["Golden evening", "goldenPm"],
    ["Sunset", "sunset"],
    ["Night", "night"],
  ] as const;

  return (
    <div className="glass-panel sunset-panel pointer-events-auto w-full px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">Sky</span>
        <span className="flex items-center gap-2">
          {onToggleRadar && (
            <button
              type="button"
              className={`transit-chip ${radarOn ? "transit-chip-on" : "transit-chip-off"}`}
              aria-pressed={radarOn}
              onClick={onToggleRadar}
            >
              Radar
            </button>
          )}
          {viewHref && <CopyViewLink href={viewHref} compact />}
          <span className="font-[family-name:var(--font-mono)] text-[0.62rem] uppercase tracking-wider text-[var(--text-muted)]">
            {loading && !sky ? "…" : sky?.source === "live" ? "Open-Meteo" : "Windows only"}
          </span>
        </span>
      </div>

      {error && !sky && (
        <p className="mt-2 text-[0.7rem] text-[var(--text-muted)]">
          <FeedDegraded unavailable />
        </p>
      )}
      <div className="mt-2">
        <UvReadout uv={uv} loading={uvLoading} />
        {radarOn && (
          <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.56rem] text-[var(--text-muted)]">
            {radar?.source === "live"
              ? `Past-2h radar · max zoom ${radar.maxZoom} · ${radar.attribution}`
              : "Radar unavailable"}
            {radarIn3d ? " · draped over 3D" : ""}
          </p>
        )}
        {radarOn && radar?.frames.length && onToggleRadarPlay && onRadarScrub && (
          <RadarPlaybackBar
            frames={radar.frames}
            index={radarFrameIndex}
            playing={radarPlaying}
            onTogglePlay={onToggleRadarPlay}
            onScrub={onRadarScrub}
          />
        )}
        {radarOn && radarIn3d && onSwitchTo2d && (
          <button
            type="button"
            className="transit-chip transit-chip-off mt-1.5"
            onClick={onSwitchTo2d}
          >
            Switch to 2D
          </button>
        )}
        {runway && (
          <div className="mt-2">
            <RunwayReadout inference={runway} compact />
          </div>
        )}
        <BomStationsReadout stations={stations} />
      </div>

      {sky && (
        <>
          <p className="mt-2 font-[family-name:var(--font-display)] text-[1.05rem] tracking-[-0.02em]">
            Next · {sky.nextEvent.tomorrow ? "Tomorrow's " : ""}
            {sky.nextEvent.label.toLowerCase()}{" "}
            <span className="font-[family-name:var(--font-mono)] text-[0.78rem] text-[var(--text-muted)]">
              {formatSkyClock(sky.nextEvent.at)}
            </span>
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div>
              <p className="hud-kicker">Sunrise</p>
              <p className="mt-1 font-[family-name:var(--font-display)] text-[1.45rem] leading-none">
                {sky.sunrise.score}
                <span className="ml-0.5 text-[0.8rem] text-[var(--text-muted)]">/100</span>
              </p>
              <p
                className={`mt-1 text-sm ${gradeTone(sky.sunrise.grade)}`}
                title={SCORE_CLOUD_TOOLTIP}
              >
                {sky.sunrise.grade}
              </p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
                {formatSkyClock(sky.featuredSunrise.sunriseAt)}
              </p>
            </div>
            <div>
              <p className="hud-kicker">Sunset</p>
              <p className="mt-1 font-[family-name:var(--font-display)] text-[1.45rem] leading-none">
                {sky.sunset.score}
                <span className="ml-0.5 text-[0.8rem] text-[var(--text-muted)]">/100</span>
              </p>
              <p
                className={`mt-1 text-sm ${gradeTone(sky.sunset.grade)}`}
                title={SCORE_CLOUD_TOOLTIP}
              >
                {sky.sunset.grade}
              </p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
                {formatSkyClock(sky.featuredSunset.sunsetAt)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[0.7rem] leading-snug text-[var(--text-muted)]">
            {sky.nextEvent.kind === "sunrise" || sky.nextEvent.kind === "firstLight" || sky.nextEvent.kind === "goldenAm"
              ? sky.sunrise.reason
              : sky.sunset.reason}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
            <span title="Low cloud sits near the horizon and can block colour.">
              Low {sky.clouds.low}%
            </span>
            <span title="Mid-level cloud often catches gold and pink if it is broken.">
              Mid {sky.clouds.mid}%
            </span>
            <span title="High cloud can light up after the sun is low, if gaps remain.">
              High {sky.clouds.high}%
            </span>
            <span>Rain {sky.atmosphere.precipitationMm.toFixed(1)} mm</span>
            <span>Vis {(sky.atmosphere.visibilityM / 1000).toFixed(1)} km</span>
            <span>Humidity {sky.atmosphere.humidity}%</span>
          </div>
          {previewReadout && (
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
              Preview cloud {previewReadout.cloudCover}%
              {previewReadout.event && previewReadout.score != null
                ? ` · ${previewReadout.event === "sunrise" ? "Sunrise" : "Sunset"} ${previewReadout.score}/100${
                    previewReadout.grade ? ` · ${previewReadout.grade}` : ""
                  }`
                : ""}
            </p>
          )}
          {windows && (
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.58rem] leading-relaxed text-[var(--text-muted)]">
              <span title="Civil dawn — the sky starts to brighten before sunrise.">
                First light {formatSkyClock(sky.featuredSunrise.firstLightAt)}
              </span>
              {" · "}
              <span title="Warm morning light after sunrise, until the sun is higher.">
                Golden morning until {formatSkyClock(sky.featuredSunrise.goldenAmEndAt)}
              </span>
              {" · "}
              <span title="Warm evening light before sunset.">
                Golden evening {formatSkyClock(windows.goldenPmAt)}
              </span>
              {" · "}
              <span title="Deep blue twilight after sunset.">
                Blue hour {formatSkyClock(windows.blueHourStartAt)}
              </span>
            </p>
          )}
        </>
      )}

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {chips.map(([label, kind]) => {
          const live = kind == null;
          const on = live ? timePreview.mode === "live" : false;
          return (
            <button
              key={label}
              type="button"
              className={`transit-chip ${on ? "transit-chip-on" : "transit-chip-off"}`}
              onClick={() => {
                if (!kind || !sky) {
                  onPreview({ mode: "live", minutes: timePreview.minutes });
                  return;
                }
                const target =
                  kind === "sunrise" || kind === "goldenAm"
                    ? sky.featuredSunrise
                    : sky.featuredSunset;
                onPreview({
                  mode: "preview",
                  minutes: skyPreviewMinutes(kind, target),
                });
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
