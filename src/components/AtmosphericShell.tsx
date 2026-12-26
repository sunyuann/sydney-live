"use client";

import {
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import type { FocusView } from "@/lib/focusView";
import { SCORE_CLOUD_TOOLTIP } from "@/lib/sky/grade";
import { RainCanvas } from "@/components/overlays/RainCanvas";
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
  scoreBadge?: string | null;
  scoreGrade?: string | null;
  liveCount: number;
  goldenLabel: string | null;
  goldenMuted?: boolean;
}

interface AtmosphericShellProps {
  visible?: boolean;
  networkHealth?: NetworkHealth;
  catchSlot?: ReactNode;
  viewSlot?: ReactNode;
  inspectorSlot?: ReactNode;
  dockSlot?: ReactNode;
  cameraSlot?: ReactNode;
  focusSlot?: ReactNode;
  focusPanelSlot?: ReactNode;
  telemetry?: HudTelemetry;
  viewHint?: string | null;
  catchEventLabel?: string;
  catchOnLeft?: boolean;
  focusView?: FocusView;
  ambientIdle?: boolean;
  followSlot?: ReactNode;
  legendSlot?: ReactNode;
  dataCredit?: string | null;
  catchOpen?: boolean;
  onCatchOpenChange?: (open: boolean) => void;
  hideFocusPanel?: boolean;
  skyScrubberSlot?: ReactNode;
  timelapseSlot?: ReactNode;
  ambientHint?: string | null;
  simulatedLabel?: string | null;
  onBackToLive?: () => void;
}

export function AtmosphericShell({
  visible = true,
  networkHealth,
  catchSlot,
  viewSlot,
  inspectorSlot,
  dockSlot,
  cameraSlot,
  focusSlot,
  focusPanelSlot,
  telemetry,
  viewHint = null,
  catchEventLabel = "Sunset",
  catchOnLeft = false,
  ambientIdle = false,
  followSlot,
  legendSlot,
  dataCredit = null,
  catchOpen: catchOpenProp,
  onCatchOpenChange,
  hideFocusPanel = false,
  skyScrubberSlot,
  timelapseSlot,
  ambientHint = null,
  simulatedLabel = null,
  onBackToLive,
}: AtmosphericShellProps) {
  const [mood, setMood] = useState<CityMood | null>(null);
  const [ready, setReady] = useState(false);
  const [catchOpenUncontrolled, setCatchOpenUncontrolled] = useState(false);
  const catchOpen = catchOpenProp ?? catchOpenUncontrolled;
  const setCatchOpen = (next: boolean | ((value: boolean) => boolean)) => {
    const value = typeof next === "function" ? next(catchOpen) : next;
    if (catchOpenProp == null) setCatchOpenUncontrolled(value);
    onCatchOpenChange?.(value);
  };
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
  const scoreBadge =
    telemetry?.scoreBadge ??
    `${catchEventLabel} ${score === "—" ? "—" : `${score}/100`}${
      telemetry?.scoreGrade ? ` · ${telemetry.scoreGrade}` : ""
    }`;
  const catchPanel =
    catchSlot && isValidElement(catchSlot)
      ? cloneElement(catchSlot as ReactElement<{ onClose?: () => void }>, {
          onClose: () => setCatchOpen(false),
        })
      : catchSlot;

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${
        ambientIdle ? "hud-ambient-idle" : ""
      } ${skyScrubberSlot ? "hud-has-sky-scrubber" : ""}`}
      data-time={time}
      data-weather={weather}
    >
      <div className={`scene-grade scene-grade-${time}`} aria-hidden />
      <div className="scene-haze" aria-hidden />
      {weather === "rain" && <div className="scene-rain" aria-hidden />}
      <RainCanvas active={weather === "rain"} />
      <div className="atmosphere-vignette absolute inset-0" aria-hidden />

      <header
        className={`hud-chrome hud-header absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-4 sm:px-7 sm:pt-6 transition-all duration-700 ease-out ${
          ready ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <div className="hud-brand-block flex min-w-0 items-start gap-3">
          <BrandMark className="hud-brand-mark mt-0.5 h-8 w-8 shrink-0" />
          <div className="hud-brand-copy min-w-0">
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
                  aria-label={`${scoreBadge} — open ${catchEventLabel === "Sunrise" ? "Catch the sunrise" : "Catch the sunset"}`}
                  title={`${scoreBadge}. ${SCORE_CLOUD_TOOLTIP}`}
                  onClick={() => setCatchOpen((v) => !v)}
                >
                  {scoreBadge}
                </button>
              ) : (
                <span aria-label={scoreBadge} title={SCORE_CLOUD_TOOLTIP}>
                  {scoreBadge}
                </span>
              )}
              <span className="telemetry-extra">
                {formatLiveCount(telemetry?.liveCount ?? 0)} live
              </span>
              {telemetry?.goldenLabel && (
                <span
                  className={`telemetry-golden ${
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
        <div className="hud-controls flex shrink-0 flex-col items-end gap-2">{viewSlot}</div>
      </header>

      {focusSlot && (
        <div className="hud-chrome hud-focus absolute left-1/2 top-[4.55rem] z-20 max-w-[calc(100vw-1rem)] -translate-x-1/2 sm:top-[4.35rem]">
          {focusSlot}
        </div>
      )}

      {cameraSlot && (
        <div className="hud-chrome hud-camera absolute left-1/2 top-[7.15rem] z-20 max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-x-auto sm:top-[6.55rem]">
          {cameraSlot}
        </div>
      )}

      {catchSlot && catchOpen && (
        <div
          className={`hud-chrome hud-panel pointer-events-auto absolute top-[9.55rem] right-3 left-3 z-30 max-h-[min(62vh,520px)] overflow-y-auto sm:top-[8.1rem] sm:w-[20rem] ${
            catchOnLeft ? "sm:left-7 sm:right-auto" : "sm:left-auto sm:right-7"
          }`}
        >
          {catchPanel}
        </div>
      )}

      {focusPanelSlot && !catchOpen && !hideFocusPanel && (
        <div
          className={`hud-chrome hud-panel pointer-events-auto absolute top-[9.55rem] right-3 left-3 z-20 overflow-y-auto sm:top-[8.1rem] sm:left-auto sm:right-7 sm:w-[19.5rem] ${
            skyScrubberSlot
              ? "hud-panel-sky max-h-[min(46vh,404px)] sm:max-h-[min(74vh,680px)]"
              : "max-h-[min(74vh,680px)]"
          }`}
        >
          {focusPanelSlot}
        </div>
      )}

      {inspectorSlot && (
        <div className="hud-chrome hud-inspector absolute left-3 right-3 top-[4.7rem] z-30 sm:bottom-[7.7rem] sm:left-auto sm:right-7 sm:top-auto">
          {inspectorSlot}
        </div>
      )}

      {legendSlot && (
        <div
          className={`hud-chrome hud-legend absolute left-3 z-30 sm:left-7 ${
            skyScrubberSlot
              ? "bottom-[14.55rem] sm:bottom-[6.55rem]"
              : "bottom-[4.55rem] sm:bottom-[4.85rem]"
          }`}
        >
          {legendSlot}
        </div>
      )}

      {skyScrubberSlot && (
        <div className="hud-chrome hud-sky-scrubber pointer-events-none absolute z-30">
          {skyScrubberSlot}
        </div>
      )}

      {timelapseSlot && !skyScrubberSlot && (
        <div className="hud-chrome hud-timelapse-chip absolute z-30">
          {timelapseSlot}
        </div>
      )}

      {ambientHint && (
        <p className="ambient-hint pointer-events-none absolute left-1/2 z-40 max-w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-full border border-[rgba(232,211,176,0.22)] bg-[rgba(16,14,12,0.88)] px-3 py-1.5 text-center font-[family-name:var(--font-body)] text-[0.68rem] leading-snug text-[#e8d3b0] backdrop-blur-md">
          {ambientHint}
        </p>
      )}

      {simulatedLabel && !skyScrubberSlot && (
        <div className="hud-chrome hud-simulated-float absolute z-30">
          <button
            type="button"
            className="telemetry-simulated pointer-events-auto"
            onClick={onBackToLive}
            title="Sky and sun are simulated. Return to live Sydney time."
          >
            {simulatedLabel} · Back to Live
          </button>
        </div>
      )}

      {dockSlot && (
        <div className="hud-chrome hud-dock-slot absolute inset-x-0 bottom-3 z-30 flex justify-center px-2 sm:bottom-4">
          {dockSlot}
        </div>
      )}

      {followSlot && (
        <div className="hud-follow absolute left-1/2 top-[9.7rem] z-40 -translate-x-1/2 sm:top-[9.15rem]">
          {followSlot}
        </div>
      )}

      {dataCredit && (
        <p className="data-credit-strip">{dataCredit}</p>
      )}

      {viewHint && (
        <p className="hud-view-hint pointer-events-none absolute bottom-[4.8rem] left-1/2 z-40 max-w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-full border border-[rgba(232,211,176,0.22)] bg-[rgba(16,14,12,0.88)] px-3 py-1.5 text-center font-[family-name:var(--font-body)] text-[0.68rem] leading-snug text-[#e8d3b0] backdrop-blur-md">
          {viewHint}
        </p>
      )}
    </div>
  );
}
