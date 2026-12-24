"use client";

import { useEffect, useState } from "react";
import { refreshCityMood } from "@/lib/cityMood";
import type { WeatherSnapshot } from "@/lib/weather";

const POLL_MS = 5 * 60_000;

export interface WeatherFeedState {
  weather: WeatherSnapshot | null;
  loading: boolean;
  error: string | null;
}

/**
 * Poll `/api/weather` and merge into cityMood without clobbering transit
 * networkHealth (clock options are shallow-merged).
 */
export function useWeatherFeed(enabled = true): WeatherFeedState {
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let timer = 0;

    const poll = async () => {
      try {
        const force =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("forceWeather")
            : null;
        const url =
          force === "rain" || force === "cloud" || force === "clear"
            ? `/api/weather?force=${force}`
            : "/api/weather";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
        const data = (await res.json()) as WeatherSnapshot;
        if (cancelled) return;

        setWeather(data);
        setError(null);
        setLoading(false);

        refreshCityMood({
          weather: data.condition,
          weatherNow: {
            condition: data.condition,
            label: data.label,
            tempC: data.tempC,
            feelsLikeC: data.feelsLikeC,
            windKmh: data.windKmh,
            windDirDeg: data.windDirDeg,
            cloudCover: data.cloudCover,
            cloudCoverLow: data.cloudCoverLow,
            cloudCoverMid: data.cloudCoverMid,
            cloudCoverHigh: data.cloudCoverHigh,
            precipitationMm: data.precipitationMm,
            visibilityM: data.visibilityM,
            uvIndex: data.uvIndex,
            source: data.source,
            updatedAt: data.updatedAt,
          },
        });
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Weather feed failed");
        setLoading(false);
      }
    };

    void poll();
    timer = window.setInterval(() => void poll(), POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled]);

  return { weather, loading, error };
}
