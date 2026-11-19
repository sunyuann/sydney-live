"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  SpotReachability,
  SpotsPayload,
  SunsetSpot,
} from "@/lib/spots";
import { rankSpots } from "@/lib/spots";
import type { NetworkHealth } from "@/lib/cityMood";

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
  } = options;

  const [payload, setPayload] = useState<SpotsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forceCatch, setForceCatch] = useState<"make" | "miss" | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("forceCatch");
    setForceCatch(v === "make" || v === "miss" ? v : null);
  }, []);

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
        // Prefer first golden/sunset catch
        const best = data.reachability.find(
          (r) => r.verdict === "golden" || r.verdict === "sunset",
        );
        return best?.spotId ?? data.spots[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Spots feed failed");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void load();
    const id = window.setInterval(() => void load(), 10 * 60_000);
    return () => window.clearInterval(id);
  }, [enabled, load]);

  const reachability = useMemo(() => {
    if (!payload) return [];
    // When forceCatch is set, trust server ranking (already forced).
    if (forceCatch === "make" || forceCatch === "miss") {
      return payload.reachability;
    }
    // Re-rank as countdowns tick so verdicts stay honest.
    return rankSpots(payload.spots, {
      msToGoldenHour,
      msToSunset,
      networkHealth,
      source: payload.source,
    });
  }, [payload, msToGoldenHour, msToSunset, networkHealth, forceCatch]);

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
