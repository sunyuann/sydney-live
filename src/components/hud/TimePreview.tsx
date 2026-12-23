"use client";

import {
  formatMinutesHm,
  sydneyMinutesNow,
  type TimePreviewState,
} from "@/lib/timePreview";

interface TimePreviewProps {
  value: TimePreviewState;
  onChange: (next: TimePreviewState) => void;
}

export function TimePreview({ value, onChange }: TimePreviewProps) {
  const live = value.mode === "live";
  const minutes = live ? sydneyMinutesNow() : value.minutes;

  return (
    <div className="glass-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Time of day
        </span>
        <button
          type="button"
          className={`transit-chip ${live ? "transit-chip-on" : "transit-chip-off"}`}
          aria-pressed={live}
          onClick={() =>
            onChange({ mode: "live", minutes: sydneyMinutesNow() })
          }
        >
          Live Now
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={1439}
          step={5}
          value={minutes}
          aria-label="Preview Sydney time of day"
          className="time-scrubber"
          onChange={(e) =>
            onChange({ mode: "preview", minutes: Number(e.target.value) })
          }
        />
        <span className="w-12 text-right font-[family-name:var(--font-mono)] text-[0.75rem] tabular-nums text-[var(--text-primary)]/90">
          {formatMinutesHm(minutes)}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(
          [
            ["Dawn", 6 * 60],
            ["Golden", 19 * 60 + 10],
            ["Sunset", 19 * 60 + 50],
            ["Night", 21 * 60 + 30],
          ] as const
        ).map(([label, mins]) => (
          <button
            key={label}
            type="button"
            className="transit-chip transit-chip-off"
            onClick={() => onChange({ mode: "preview", minutes: mins })}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
