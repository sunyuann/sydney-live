"use client";

import { formatMinutesHm, sydneyMinutesNow } from "@/lib/timePreview";
import { sydneyZoneLabel } from "@/lib/nemTime";
import type { SkyForecast } from "@/lib/sky";
import {
  formatScrubbedSkyScore,
  formatSimulatedStamp,
  skyPhaseLabel,
  skyReadoutAt,
  sunAnglesAt,
} from "@/lib/sky/scrubber";
import type { TimelapseSpeed } from "@/lib/sky/timelapse";
import { skyWindowsFor } from "@/lib/sky/windows";
import { sydneyDateAtMinutes } from "@/lib/timePreview";

interface SkyScrubberProps {
  live: boolean;
  minutes: number;
  playing: boolean;
  loop: boolean;
  speed: TimelapseSpeed;
  sky: SkyForecast | null;
  onScrub: (minutes: number) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onCycleSpeed: () => void;
  onBackToLive: () => void;
  onClose?: () => void;
}

const MARKS = [
  ["Night", 0],
  ["Sunrise", 6 * 60],
  ["Midday", 12 * 60],
  ["Sunset", 19 * 60 + 40],
] as const;

export function SkyScrubber({
  live,
  minutes,
  playing,
  loop,
  speed,
  sky,
  onScrub,
  onTogglePlay,
  onToggleLoop,
  onCycleSpeed,
  onBackToLive,
  onClose,
}: SkyScrubberProps) {
  const shown = live ? sydneyMinutesNow() : minutes;
  const at = live ? new Date() : sydneyDateAtMinutes(shown);
  const windows = sky?.today ?? skyWindowsFor(at);
  const phase = skyPhaseLabel(at, windows);
  const sun = sunAnglesAt(at);
  const readout = skyReadoutAt(sky, shown);
  const zone = sydneyZoneLabel(at.getTime());
  const elev = `${sun.elevationDeg >= 0 ? "+" : ""}${sun.elevationDeg.toFixed(0)}°`;

  return (
    <div className="sky-scrubber glass-panel pointer-events-auto">
      <div className="sky-scrubber-top">
        <div className="sky-scrubber-meta">
          <span className="hud-kicker">Sky day</span>
          {live ? (
            <span className="sky-scrubber-live">Live · {formatMinutesHm(shown)} {zone}</span>
          ) : (
            <span className="sky-scrubber-sim">{formatSimulatedStamp(shown)}</span>
          )}
        </div>
        <div className="sky-scrubber-actions">
          <button
            type="button"
            className={`transit-chip ${playing ? "transit-chip-on" : "transit-chip-off"}`}
            aria-pressed={playing}
            aria-label={playing ? "Pause sky timelapse" : "Play sky timelapse"}
            onClick={onTogglePlay}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className={`transit-chip ${loop ? "transit-chip-on" : "transit-chip-off"}`}
            aria-pressed={loop}
            onClick={onToggleLoop}
          >
            Loop
          </button>
          <button
            type="button"
            className="transit-chip transit-chip-off sky-scrubber-speed"
            aria-label={`Timelapse speed ${speed}×`}
            onClick={onCycleSpeed}
          >
            {speed}×
          </button>
          {!live && (
            <button
              type="button"
              className="transit-chip transit-chip-on sky-scrubber-back"
              onClick={onBackToLive}
            >
              Back to Live
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="transit-chip transit-chip-off"
              aria-label="Close sky timelapse"
              onClick={onClose}
            >
              Close
            </button>
          )}
        </div>
      </div>

      <div className="sky-scrubber-track">
        <div className="sky-scrubber-slider">
          <input
            type="range"
            min={0}
            max={1439}
            step={1}
            value={Math.round(shown)}
            aria-label="Scrub Sydney time of day"
            className="time-scrubber"
            onChange={(event) => onScrub(Number(event.target.value))}
          />
          <div className="sky-scrubber-marks" aria-hidden>
            {MARKS.map(([label, mins], index) => (
              <span
                key={label}
                className={
                  index === 0
                    ? "sky-scrubber-mark sky-scrubber-mark-start"
                    : "sky-scrubber-mark"
                }
                style={{ left: `${(mins / 1439) * 100}%` }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
        <span className="sky-scrubber-clock">
          {formatMinutesHm(shown)}
        </span>
      </div>

      <p className="sky-scrubber-readout">
        {phase}
        {" · "}
        Sun {elev}
        {" · "}
        Cloud {readout.cloudCover}%
        {readout.score != null
          ? ` · ${formatScrubbedSkyScore(shown, readout.score, readout.grade)}`
          : ""}
      </p>
      {!live && (
        <p className="sky-scrubber-note">
          Sky and sun are simulated. Flights, transit, and ships stay live.
        </p>
      )}
    </div>
  );
}
