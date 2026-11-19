"use client";

import { useEffect, useState } from "react";
import {
  subscribeCityMood,
  startCityMoodClock,
  type CityMood,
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

interface AtmosphericShellProps {
  visible?: boolean;
}

export function AtmosphericShell({ visible = true }: AtmosphericShellProps) {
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

  const overlayTint = mood?.atmosphere.overlayTint ?? "rgba(2, 8, 18, 0.45)";
  const horizonTint = mood?.atmosphere.horizonTint ?? "#102038";

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        className="absolute inset-0 transition-[background] duration-[1600ms] ease-out"
        style={{
          background: `
            radial-gradient(120% 80% at 50% -10%, ${horizonTint}35 0%, transparent 55%),
            linear-gradient(180deg, ${overlayTint} 0%, transparent 42%, ${overlayTint} 100%)
          `,
        }}
        aria-hidden
      />

      <div className="city-color-grade absolute inset-0" aria-hidden />
      <div className="atmosphere-vignette absolute inset-0" aria-hidden />
      <div className="atmosphere-grain absolute inset-0 opacity-[0.05]" aria-hidden />

      <header
        className={`absolute inset-x-0 top-0 flex flex-col items-start gap-3 px-6 pt-8 sm:px-10 sm:pt-12 md:px-14 md:pt-14 transition-all duration-1000 ease-out ${
          ready ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"
        }`}
      >
        <p className="brand-mark font-[family-name:var(--font-display)] text-[clamp(2.6rem,7vw,5.5rem)] leading-[0.92] tracking-[-0.04em] text-[var(--text-primary)]">
          Sydney{" "}
          <span className="brand-live text-[var(--accent-live)]">Live</span>
        </p>
        <h1 className="max-w-[18ch] font-[family-name:var(--font-display)] text-[clamp(1.15rem,2.4vw,1.75rem)] font-medium leading-snug tracking-[-0.02em] text-[var(--text-primary)]/90">
          The city, lit by the real sun.
        </h1>
        <p className="max-w-[36ch] font-[family-name:var(--font-body)] text-[0.95rem] leading-relaxed text-[var(--text-muted)] sm:text-base">
          Soft harbour massing, landmark glow, solar atmosphere — demo mode,
          zero API keys.
        </p>
      </header>

      <aside
        className={`absolute bottom-6 left-6 right-6 flex max-w-md flex-col gap-2 sm:bottom-8 sm:left-10 md:left-14 transition-all delay-200 duration-1000 ease-out ${
          ready ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        <div className="glass-panel pointer-events-auto px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="status-pulse" aria-hidden />
              <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Demo · {mood ? formatMoodLabel(mood) : "Syncing"}
              </span>
            </div>
            <time
              dateTime={mood?.at.toISOString()}
              className="font-[family-name:var(--font-mono)] text-[0.8rem] tabular-nums text-[var(--text-primary)]/85"
            >
              {mood ? formatLocalTime(mood.at) : "--:--:--"}
            </time>
          </div>
          <p className="mt-2 font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)]">
            {mood
              ? `Sun ${mood.solarElevationDeg.toFixed(1)}° · az ${Math.round(mood.solarAzimuthDeg)}° · network ${mood.networkHealth}`
              : "Reading Sydney solar position…"}
          </p>
        </div>
      </aside>
    </div>
  );
}
