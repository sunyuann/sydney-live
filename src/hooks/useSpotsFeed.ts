"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  SpotReachability,
  SpotsPayload,
  SunsetSpot,
} from "@/lib/spots";
import { rankSpots } from "@/lib/spots";
import type { NetworkHealth } from "@/lib/cityMood";
import type { CatchOrigin } from "@/lib/spots/origin";

export interface SpotsFeedState {
  spots: SunsetSpot[];
  reachability: SpotReachability[];
  byId: Map<string, SpotReachability>;
  origin: SpotsPayload["origin"] | null;
  loading: boolean;
  error: string | null;
  source: "demo" | "live" | null;
  selectedId: string | null;
  select: (id: string | null) => void;
  refresh: () => void;
}

interface UseSpotsFeedOptions {
  enabled?: boolean;
  msToGoldenHour?: number | null;
  msToSunset?: number | null;
  networkHealth?: NetworkHealth;
  origin?: CatchOrigin | null;
  eventKind?: "sunrise" | "sunset";
  eventAt?: string | null;
  eventTomorrow?: boolean;
}

/**
 * Fetch curated Catch spots; re-rank client-side as sunset countdowns tick.
 */
export function useSpotsFeed(options: UseSpotsFeedOptions = {}): SpotsFeedState {
  const {
    enabled = true,
    msToGoldenHour = null,
    msToSunset = null,
    networkHealth = "demo",
    origin = null,
    eventKind = "sunset",
    eventAt = null,
    eventTomorrow = false,
  } = options;

  const [payload, setPayload] = useState<SpotsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forceCatch] = useState<"make" | "miss" | null>(() => {
    if (typeof window === "undefined") return null;
    const v = new URLSearchParams(window.location.search).get("forceCatch");
    return v === "make" || v === "miss" ? v : null;
  });

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const force = params.get("forceCatch");
      const spotParam = params.get("spot");
      const url =
        force === "make" || force === "miss"
          ? `/api/spots?force=${force}`
          : "/api/spots";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`Spots HTTP ${res.status}`);
      const data = (await res.json()) as SpotsPayload;
      setPayload(data);
      setError(null);
      setLoading(false);
      setSelectedId((prev) => {
        if (prev && data.spots.some((s) => s.id === prev)) return prev;
        if (spotParam && data.spots.some((s) => s.id === spotParam)) {
          return spotParam;
        }
        // Stage 6 landing stays on the whole-of-Sydney hero until a pin is chosen.
        return prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Spots feed failed");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const kick = window.setTimeout(() => void load(), 0);
    const id = window.setInterval(() => void load(), 10 * 60_000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(id);
    };
  }, [enabled, load]);

  const reachability = useMemo(() => {
    if (!payload) return [];
    // Re-rank as countdowns tick so verdicts stay honest.
    return rankSpots(payload.spots, {
      msToGoldenHour,
      msToSunset,
      networkHealth,
      source: payload.source,
      origin,
      eventKind,
      eventAt,
      eventTomorrow,
      force: forceCatch,
    });
  }, [payload, msToGoldenHour, msToSunset, networkHealth, forceCatch, origin, eventKind, eventAt, eventTomorrow]);

  const byId = useMemo(() => {
    const m = new Map<string, SpotReachability>();
    for (const r of reachability) m.set(r.spotId, r);
    return m;
  }, [reachability]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (typeof window === "undefined" || !id) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("spot", id);
      window.history.replaceState({}, "", url.toString());
    } catch {
      /* ignore */
    }
  }, []);

  return {
    spots: payload?.spots ?? [],
    reachability,
    byId,
    origin: payload?.origin ?? null,
    loading,
    error,
    source: payload?.source ?? null,
    selectedId,
    select,
    refresh: () => void load(),
  };
}
