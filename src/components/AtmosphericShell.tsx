"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  subscribeCityMood,
  startCityMoodClock,
  type CityMood,
  type NetworkHealth,
} from "@/lib/cityMood";

function formatLocalTime(date: Date): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatMoodLabel(mood: CityMood): string {
  return mood.atmosphere.label;
}

function networkLabel(h: NetworkHealth): string | null {
  switch (h) {
    case "healthy":
      return "Network healthy";
    case "degraded":
      return "Network degraded";
    case "offline":
      return "Network offline";
    case "demo":
      return null;
    default:
      return null;
  }
}

interface AtmosphericShellProps {
  visible?: boolean;
  networkHealth?: NetworkHealth;
  sunsetSlot?: ReactNode;
  weatherSlot?: ReactNode;
  transitSlot?: ReactNode;
  /** Stage 5 Catch-the-sunset panel (right stack). */
  catchSlot?: ReactNode;
  viewSlot?: ReactNode;
  hudSlot?: ReactNode;
}

export function AtmosphericShell({
  visible = true,
  networkHealth,
  sunsetSlot,
  weatherSlot,
  transitSlot,
  catchSlot,
  viewSlot,
  hudSlot,
}: AtmosphericShellProps) {
  const [mood, setMood] = useState<CityMood | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const stop = startCityMoodClock(15_000);
    const unsub = subscribeCityMood(setMood);
    const t = requestAnimationFrame(() => setReady(true));
    return () => {
      stop();
      unsub();
      cancelAnimationFrame(t);
    };
  }, [visible]);

  if (!visible) return null;

  const overlayTint = mood?.atmosphere.overlayTint ?? "rgba(40, 18, 8, 0.22)";
  const horizonTint = mood?.atmosphere.horizonTint ?? "#ff9a4a";
  const health = networkHealth ?? mood?.networkHealth ?? "demo";
  const netLine = networkLabel(health);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        className="absolute inset-0 transition-[background] duration-[1600ms] ease-out"
        style={{
          background: `
            radial-gradient(120% 80% at 50% -10%, ${horizonTint}30 0%, transparent 55%),
            linear-gradient(180deg, ${overlayTint} 0%, transparent 42%, ${overlayTint} 100%)
          `,
        }}
        aria-hidden
      />

      <div className="city-color-grade absolute inset-0" aria-hidden />
      <div className="atmosphere-vignette absolute inset-0" aria-hidden />
      <div className="atmosphere-grain absolute inset-0 opacity-[0.05]" aria-hidden />

      <header
        className={`absolute inset-x-0 top-0 flex flex-col items-start gap-2.5 px-6 pt-8 sm:px-10 sm:pt-12 md:px-14 md:pt-14 transition-all duration-1000 ease-out ${
          ready ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"
        }`}
      >
        <p className="brand-mark font-[family-name:var(--font-display)] text-[clamp(2.2rem,5.5vw,3.8rem)] leading-[0.95] tracking-[-0.04em] text-[var(--text-primary)]">
          Sydney{" "}
          <span className="brand-live text-[var(--accent-live)]">Live</span>
        </p>
        <p className="max-w-[32ch] font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)] sm:text-[0.95rem]">
          Whole-of-Sydney, lit by the real sun.
        </p>
      </header>

      {viewSlot && (
        <div
          className={`absolute top-8 right-6 z-30 sm:top-10 sm:right-10 md:right-14 transition-all duration-1000 ease-out ${
            ready ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"
          }`}
        >
          {viewSlot}
        </div>
      )}

      <aside
        className={`absolute bottom-4 left-4 right-4 flex max-h-[min(62vh,560px)] max-w-sm flex-col gap-2 overflow-y-auto sm:bottom-8 sm:left-10 sm:right-auto sm:max-h-[calc(100dvh-12.5rem)] md:left-14 transition-all delay-200 duration-1000 ease-out ${
          ready ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {catchSlot && <div className="sm:hidden">{catchSlot}</div>}
        {sunsetSlot}
        {weatherSlot}

        <div className="glass-panel pointer-events-auto px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="status-pulse" aria-hidden />
              <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.18em] text-[var(--text-muted)]">
                {mood ? formatMoodLabel(mood) : "Syncing"}
              </span>
            </div>
            <time
              dateTime={mood?.at.toISOString()}
              className="font-[family-name:var(--font-mono)] text-[0.8rem] tabular-nums text-[var(--text-primary)]/85"
            >
              {mood ? formatLocalTime(mood.at) : "--:--:--"}
            </time>
          </div>
          {mood && (
            <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums text-[var(--text-muted)]">
              Sun {mood.solarElevationDeg.toFixed(1)}° · az{" "}
              {Math.round(mood.solarAzimuthDeg)}°
              {netLine ? ` · ${netLine}` : ""}
            </p>
          )}
        </div>
        {hudSlot}
        {transitSlot}
      </aside>

      {catchSlot && (
        <aside
          className={`pointer-events-auto absolute top-32 right-10 z-20 hidden max-w-sm flex-col gap-2 sm:flex md:right-14 transition-all delay-300 duration-1000 ease-out ${
            ready ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"
          }`}
        >
          {catchSlot}
        </aside>
      )}
    </div>
  );
}
