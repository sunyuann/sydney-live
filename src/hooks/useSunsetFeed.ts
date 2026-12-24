"use client";

import { useEffect, useState } from "react";
import { refreshCityMood } from "@/lib/cityMood";
import type { SunsetForecast } from "@/lib/sunset";

const POLL_MS = 10 * 60_000;

export interface SunsetFeedState {
  sunset: SunsetForecast | null;
  loading: boolean;
  error: string | null;
  /** Live-ticking remaining ms (client clock). */
  msToSunset: number | null;
  msToGoldenHour: number | null;
}

/**
 * Poll `/api/sunset` and merge into cityMood without clobbering weather/transit.
 */
export function useSunsetFeed(enabled = true): SunsetFeedState {
  const [sunset, setSunset] = useState<SunsetForecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msToSunset, setMsToSunset] = useState<number | null>(null);
  const [msToGoldenHour, setMsToGoldenHour] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let pollTimer = 0;

    const poll = async () => {
      try {
        const force =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("forceSunset")
            : null;
        const url =
          force === "epic" || force === "poor" || force === "clear"
            ? `/api/sunset?force=${force}`
            : "/api/sunset";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`Sunset HTTP ${res.status}`);
        const data = (await res.json()) as SunsetForecast;
        if (cancelled) return;

        setSunset(data);
        setError(null);
        setLoading(false);
        const now = Date.now();
        setMsToSunset(new Date(data.sunsetAt).getTime() - now);
        setMsToGoldenHour(new Date(data.goldenHourAt).getTime() - now);

        refreshCityMood({
          sunsetScore: data.score,
          sunsetNow: {
            score: data.score,
            grade: data.grade,
            reason: data.reason,
            sunsetAt: data.sunsetAt,
            goldenHourAt: data.goldenHourAt,
            msToSunset: data.msToSunset,
            msToGoldenHour: data.msToGoldenHour,
            source: data.source,
            updatedAt: data.updatedAt,
          },
        });
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Sunset feed failed");
        setLoading(false);
      }
    };

    void poll();
    pollTimer = window.setInterval(() => void poll(), POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
    };
  }, [enabled]);

  useEffect(() => {
    if (!sunset) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setMsToSunset(new Date(sunset.sunsetAt).getTime() - now);
      setMsToGoldenHour(new Date(sunset.goldenHourAt).getTime() - now);
    }, 1000);
    return () => window.clearInterval(id);
  }, [sunset]);

  return { sunset, loading, error, msToSunset, msToGoldenHour };
}
