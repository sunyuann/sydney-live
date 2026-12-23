"use client";

import { windCompass } from "@/lib/weather";
import type { WeatherSnapshot } from "@/lib/weather";

interface WeatherPanelProps {
  weather: WeatherSnapshot | null;
  loading: boolean;
  error: string | null;
}

export function WeatherPanel({ weather, loading, error }: WeatherPanelProps) {
  const sourceLabel =
    weather?.source === "live"
      ? "Open-Meteo"
      : weather?.source === "demo"
        ? "Demo"
        : "…";

  return (
    <div className="glass-panel weather-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              weather?.source === "live"
                ? "bg-[var(--accent-live)]"
                : "bg-[var(--accent-live)]/60"
            }`}
            aria-hidden
          />
          <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Weather
          </span>
        </div>
        <span className="font-[family-name:var(--font-mono)] text-[0.65rem] uppercase tracking-wider text-[var(--text-muted)]">
          {loading && !weather ? "…" : sourceLabel}
        </span>
      </div>

      {error && !weather && (
        <p className="mt-2 font-[family-name:var(--font-body)] text-[0.7rem] text-[#ff8a7a]">
          {error}
        </p>
      )}

      {weather && (
        <div className="mt-2.5 flex items-end justify-between gap-3">
          <div>
            <p className="font-[family-name:var(--font-display)] text-[1.85rem] leading-none tracking-[-0.03em] text-[var(--text-primary)]">
              {Math.round(weather.tempC)}
              <span className="ml-0.5 text-[1rem] text-[var(--text-muted)]">
                °C
              </span>
            </p>
            <p className="mt-1.5 font-[family-name:var(--font-body)] text-xs text-[var(--text-primary)]/90">
              {weather.label}
            </p>
          </div>
          <div className="text-right font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums text-[var(--text-muted)]">
            <p>Feels {Math.round(weather.feelsLikeC)}°</p>
            <p className="mt-1">
              Wind {weather.windKmh} km/h {windCompass(weather.windDirDeg)}
            </p>
            <p className="mt-1">
              Cloud {weather.cloudCover ?? 0}% · UV {weather.uvIndex ?? 0}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
