"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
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
  catchSlot?: ReactNode;
  viewSlot?: ReactNode;
  hudSlot?: ReactNode;
  inspectorSlot?: ReactNode;
  dockSlot?: ReactNode;
  viewHint?: string | null;
  flightCount?: number;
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
  inspectorSlot,
  dockSlot,
  viewHint = null,
  flightCount = 0,
}: AtmosphericShellProps) {
  const [mood, setMood] = useState<CityMood | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState({
    city: true,
    layers: false,
  });
  const [catchOpen, setCatchOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const stop = startCityMoodClock(15_000);
    const unsub = subscribeCityMood(setMood);
    const t = requestAnimationFrame(() => {
      setReady(true);
      if (window.innerWidth < 640) {
        setOpen((s) => ({ ...s, city: false }));
      }
    });
    return () => {
      stop();
      unsub();
      cancelAnimationFrame(t);
    };
  }, [visible]);

  if (!visible) return null;

  const overlayTint = mood?.atmosphere.overlayTint ?? "rgba(20, 16, 12, 0.18)";
  const horizonTint = mood?.atmosphere.horizonTint ?? "#c4a574";
  const health = networkHealth ?? mood?.networkHealth ?? "demo";
  const netLine = networkLabel(health);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        className="absolute inset-0 transition-[background] duration-[1600ms] ease-out"
        style={{
          background: `
            radial-gradient(120% 80% at 50% -10%, ${horizonTint}22 0%, transparent 55%),
            linear-gradient(180deg, ${overlayTint} 0%, transparent 42%, ${overlayTint} 100%)
          `,
        }}
        aria-hidden
      />

      <div className="city-color-grade absolute inset-0" aria-hidden />
      <div className="atmosphere-vignette absolute inset-0" aria-hidden />

      <header
        className={`absolute inset-x-0 top-0 flex items-start gap-3 px-5 pt-5 sm:px-8 sm:pt-7 md:px-10 transition-all duration-700 ease-out ${
          ready ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <BrandMark className="mt-0.5 h-9 w-9 shrink-0" />
        <div>
          <p className="brand-wordmark">
            Sydney <span>Live</span>
          </p>
          <p className="mt-1 hidden max-w-[34ch] font-[family-name:var(--font-body)] text-[0.78rem] tracking-[0.01em] text-[var(--text-muted)] sm:block">
            Whole-of-Sydney, lit by the real sun.
          </p>
        </div>
      </header>

      {viewSlot && (
        <div
          className={`absolute top-5 right-5 z-30 sm:top-7 sm:right-8 md:right-10 transition-all duration-700 ease-out ${
            ready ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
          }`}
        >
          {viewSlot}
        </div>
      )}

      <aside
        className={`hud-dock absolute bottom-[4.7rem] left-3 right-3 flex max-h-[min(46vh,420px)] max-w-[22.5rem] flex-col gap-1.5 overflow-y-auto pb-2 sm:bottom-[4.9rem] sm:left-8 sm:right-auto sm:max-h-[calc(100dvh-11.5rem)] md:left-10 transition-all delay-150 duration-700 ease-out ${
          ready ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <button
          type="button"
          className="hud-drawer-toggle pointer-events-auto"
          onClick={() => setOpen((s) => ({ ...s, city: !s.city }))}
        >
          City now
        </button>
        {open.city && (
          <>
            {sunsetSlot}
            {weatherSlot}
            <div className="glass-panel pointer-events-auto px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="status-pulse" aria-hidden />
                  <span className="hud-kicker">
                    {mood ? formatMoodLabel(mood) : "Syncing"}
                  </span>
                </div>
                <time
                  dateTime={mood?.at.toISOString()}
                  className="font-[family-name:var(--font-mono)] text-[0.75rem] tabular-nums text-[var(--text-primary)]/90"
                >
                  {mood ? formatLocalTime(mood.at) : "--:--:--"}
                </time>
              </div>
              {mood && (
                <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.65rem] tabular-nums text-[var(--text-muted)]">
                  Sun {mood.solarElevationDeg.toFixed(1)}° · az{" "}
                  {Math.round(mood.solarAzimuthDeg)}°
                  {netLine ? ` · ${netLine}` : ""}
                </p>
              )}
            </div>
            {transitSlot}
          </>
        )}

        <button
          type="button"
          className="hud-drawer-toggle pointer-events-auto"
          onClick={() => setOpen((s) => ({ ...s, layers: !s.layers }))}
        >
          Layers & time · Flights {flightCount}
        </button>
        {open.layers && hudSlot}
      </aside>

      {catchSlot && (
        <>
          <button
            type="button"
            className="hud-drawer-toggle pointer-events-auto absolute top-[4.6rem] right-3 z-20 w-auto max-w-[11.5rem] sm:hidden"
            onClick={() => setCatchOpen((v) => !v)}
          >
            {catchOpen ? "Hide sunset" : "Catch sunset"}
          </button>
          {catchOpen && (
            <div className="pointer-events-auto absolute top-[6.7rem] right-3 left-3 z-20 max-h-[38vh] overflow-y-auto sm:hidden">
              {catchSlot}
            </div>
          )}
          <aside
            className={`pointer-events-auto absolute top-[6.4rem] right-8 z-20 hidden max-h-[calc(100dvh-11.5rem)] max-w-[22.5rem] flex-col gap-2 overflow-y-auto sm:flex md:right-10 transition-all delay-200 duration-700 ease-out ${
              ready ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
            }`}
          >
            {catchSlot}
          </aside>
        </>
      )}

      {inspectorSlot && (
        <div className="absolute left-3 right-3 top-[4.7rem] z-30 sm:bottom-[4.9rem] sm:left-auto sm:right-8 sm:top-auto md:right-10">
          {inspectorSlot}
        </div>
      )}

      {dockSlot && (
        <div className="absolute inset-x-0 bottom-3 z-30 flex justify-center px-2 sm:bottom-4">
          {dockSlot}
        </div>
      )}

      {viewHint && (
        <p className="pointer-events-none absolute bottom-[4.8rem] left-1/2 z-40 max-w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-full border border-[rgba(232,211,176,0.22)] bg-[rgba(16,14,12,0.88)] px-3 py-1.5 text-center font-[family-name:var(--font-body)] text-[0.68rem] leading-snug text-[#e8d3b0] backdrop-blur-md">
          {viewHint}
        </p>
      )}
    </div>
  );
}
