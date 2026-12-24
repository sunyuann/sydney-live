"use client";

import {
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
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
    hour12: false,
  }).format(date);
}

function formatLiveCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(n);
}

export interface HudTelemetry {
  tempC: number | null;
  weatherLabel: string | null;
  sunsetScore: number | null;
  liveCount: number;
  goldenLabel: string | null;
  goldenMuted?: boolean;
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
  cameraSlot?: ReactNode;
  focusSlot?: ReactNode;
  focusPanelSlot?: ReactNode;
  telemetry?: HudTelemetry;
  viewHint?: string | null;
  flightCount?: number;
  catchEventLabel?: string;
  catchOnLeft?: boolean;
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
  cameraSlot,
  focusSlot,
  focusPanelSlot,
  telemetry,
  viewHint = null,
  flightCount = 0,
  catchEventLabel = "Sunset",
  catchOnLeft = false,
}: AtmosphericShellProps) {
  const [mood, setMood] = useState<CityMood | null>(null);
  const [ready, setReady] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [catchOpen, setCatchOpen] = useState(false);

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

  const time = mood?.timeOfDay ?? "day";
  const weather = mood?.weather ?? "clear";
  const health = networkHealth ?? mood?.networkHealth ?? "demo";
  const score =
    telemetry?.sunsetScore != null ? Math.round(telemetry.sunsetScore) : "—";
  const catchPanel =
    catchSlot && isValidElement(catchSlot)
      ? cloneElement(catchSlot as ReactElement<{ onClose?: () => void }>, {
          onClose: () => setCatchOpen(false),
        })
      : catchSlot;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      data-time={time}
      data-weather={weather}
    >
      <div className={`scene-grade scene-grade-${time}`} aria-hidden />
      <div className="scene-haze" aria-hidden />
      {weather === "rain" && <div className="scene-rain" aria-hidden />}
      <div className="atmosphere-vignette absolute inset-0" aria-hidden />

      <header
        className={`absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-4 sm:px-7 sm:pt-6 transition-all duration-700 ease-out ${
          ready ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <BrandMark className="mt-0.5 h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <p className="brand-wordmark">
              Sydney <span>Live</span>
            </p>
            <div className="telemetry-strip mt-2">
              <span>{mood ? formatLocalTime(mood.at) : "--:--"}</span>
              <span>
                {telemetry?.tempC != null ? `${Math.round(telemetry.tempC)}°` : "—"}
                {telemetry?.weatherLabel ? ` · ${telemetry.weatherLabel}` : ""}
              </span>
              {catchSlot ? (
                <button
                  type="button"
                  className="telemetry-sunset pointer-events-auto"
                  aria-expanded={catchOpen}
                  aria-label={`${catchEventLabel} score ${score} of 100 — open Catch the Sky`}
                  title={`${catchEventLabel} score ${score} of 100 — open Catch the Sky`}
                  onClick={() => setCatchOpen((v) => !v)}
                >
                  ◐ {score}
                </button>
              ) : (
                <span aria-label={`Sunset score ${score} of 100`}>◐ {score}</span>
              )}
              <span className="telemetry-extra">
                {formatLiveCount(telemetry?.liveCount ?? 0)} live
              </span>
              {telemetry?.goldenLabel && (
                <span
                  className={`telemetry-extra ${
                    telemetry.goldenMuted ? "telemetry-muted" : ""
                  }`}
                >
                  {telemetry.goldenLabel}
                </span>
              )}
              {health === "degraded" && (
                <span className="telemetry-extra">Partial</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">{viewSlot}</div>
      </header>

      {focusSlot && (
        <div className="absolute left-1/2 top-[4.55rem] z-20 max-w-[calc(100vw-1rem)] -translate-x-1/2 sm:top-[4.35rem]">
          {focusSlot}
        </div>
      )}

      {cameraSlot && (
        <div className="absolute left-1/2 top-[7.15rem] z-20 max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-x-auto sm:top-[6.55rem]">
          {cameraSlot}
        </div>
      )}

      <aside
        className={`hud-dock absolute bottom-[6.8rem] left-3 flex max-h-[min(42vh,380px)] w-[min(18.5rem,calc(100vw-1.5rem))] flex-col gap-1.5 overflow-y-auto sm:left-7 ${
          ready ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <button
          type="button"
          className="hud-drawer-toggle pointer-events-auto"
          aria-expanded={cityOpen}
          onClick={() => setCityOpen((v) => !v)}
        >
          City
        </button>
        {cityOpen && (
          <>
            <p className="city-drawer-meta pointer-events-none">
              {formatLiveCount(telemetry?.liveCount ?? 0)} live
              {telemetry?.goldenLabel ? ` · ${telemetry.goldenLabel}` : ""}
              {` · Flights ${flightCount}`}
            </p>
            {hudSlot}
            {sunsetSlot}
            {weatherSlot}
            {transitSlot}
          </>
        )}
      </aside>

      {catchSlot && catchOpen && (
        <div
          className={`pointer-events-auto absolute top-[8.6rem] right-3 left-3 z-20 max-h-[min(62vh,520px)] overflow-y-auto sm:top-[8.1rem] sm:w-[20rem] ${
            catchOnLeft ? "sm:left-7 sm:right-auto" : "sm:left-auto sm:right-7"
          }`}
        >
          {catchPanel}
        </div>
      )}

      {focusPanelSlot && (
        <div className="pointer-events-auto absolute top-[8.6rem] right-3 left-3 z-20 max-h-[min(58vh,480px)] overflow-y-auto sm:top-[8.1rem] sm:left-auto sm:right-7 sm:w-[19.5rem]">
          {focusPanelSlot}
        </div>
      )}

      {inspectorSlot && (
        <div className="absolute left-3 right-3 top-[4.7rem] z-30 sm:bottom-[6.6rem] sm:left-auto sm:right-7 sm:top-auto">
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
