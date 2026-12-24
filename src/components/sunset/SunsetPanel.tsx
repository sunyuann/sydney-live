"use client";

import type { SunsetForecast } from "@/lib/sunset";

interface SunsetPanelProps {
  sunset: SunsetForecast | null;
  loading: boolean;
  error: string | null;
  msToSunset: number | null;
  msToGoldenHour: number | null;
}

function formatCountdown(ms: number | null): string {
  if (ms == null) return "—";
  if (ms <= 0) return "now";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}

function formatLocalHm(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function gradeTone(grade: string): string {
  switch (grade) {
    case "Epic":
      return "text-[#ffb060]";
    case "Great":
      return "text-[#ffc878]";
    case "Good":
      return "text-[var(--accent-live)]";
    case "Fair":
      return "text-[#c8b090]";
    default:
      return "text-[var(--text-muted)]";
  }
}

export function SunsetPanel({
  sunset,
  loading,
  error,
  msToSunset,
  msToGoldenHour,
}: SunsetPanelProps) {
  const sourceLabel =
    sunset?.source === "live"
      ? "Open-Meteo"
      : sunset?.source === "demo"
        ? "Demo"
        : "…";

  return (
    <div className="glass-panel sunset-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              sunset?.source === "live"
                ? "bg-[#ffb060]"
                : "bg-[#ffb060]/60"
            }`}
            aria-hidden
          />
          <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Sunset
          </span>
        </div>
        <span className="font-[family-name:var(--font-mono)] text-[0.65rem] uppercase tracking-wider text-[var(--text-muted)]">
          {loading && !sunset ? "…" : sourceLabel}
        </span>
      </div>

      {error && !sunset && (
        <p className="mt-2 font-[family-name:var(--font-body)] text-[0.7rem] text-[#ff8a7a]">
          {error}
        </p>
      )}

      {sunset && (
        <>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <div>
              <p className="font-[family-name:var(--font-display)] text-[1.85rem] leading-none tracking-[-0.03em] text-[var(--text-primary)]">
                {sunset.score}
                <span className="ml-0.5 text-[0.95rem] text-[var(--text-muted)]">
                  /100
                </span>
              </p>
              <p
                className={`mt-1.5 font-[family-name:var(--font-body)] text-sm font-medium ${gradeTone(sunset.grade)}`}
              >
                {sunset.grade}
              </p>
            </div>
            <div className="text-right font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums text-[var(--text-muted)]">
              <p>
                Golden{" "}
                <span className="text-[var(--text-primary)]/85">
                  {formatCountdown(msToGoldenHour)}
                </span>
              </p>
              <p className="mt-1">
                Sunset{" "}
                <span className="text-[var(--text-primary)]/85">
                  {formatCountdown(msToSunset)}
                </span>
              </p>
              <p className="mt-1 opacity-70">
                {formatLocalHm(sunset.goldenHourAt)} →{" "}
                {formatLocalHm(sunset.sunsetAt)}
              </p>
            </div>
          </div>
          <p className="mt-2.5 font-[family-name:var(--font-body)] text-[0.72rem] leading-snug text-[var(--text-muted)]">
            {sunset.reason}
          </p>
        </>
      )}
    </div>
  );
}
