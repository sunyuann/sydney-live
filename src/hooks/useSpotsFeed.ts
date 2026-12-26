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
import type { ParsedTrip, SpotTripsPayload } from "@/lib/spots/tripPlanner";

export interface SpotsFeedState {
  spots: SunsetSpot[];
  reachability: SpotReachability[];
  byId: Map<string, SpotReachability>;
  origin: SpotsPayload["origin"] | null;
  loading: boolean;
  tripsLoading: boolean;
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
  const [trips, setTrips] = useState<Record<string, ParsedTrip | null> | null>(null);
  const [tripsLoading, setTripsLoading] = useState(false);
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

  useEffect(() => {
    if (!enabled || origin?.source !== "user") return;
    let cancelled = false;
    const lat = origin.lat;
    const lng = origin.lng;
    const loadTrips = async () => {
      setTripsLoading(true);
      try {
        const res = await fetch(
          `/api/spots/trips?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error(`Trips HTTP ${res.status}`);
        const data = (await res.json()) as SpotTripsPayload;
        if (cancelled) return;
        const next: Record<string, ParsedTrip | null> = {};
        for (const row of data.trips ?? []) {
          next[row.spotId] = row.source === "tfnsw" ? row.trip : null;
        }
        setTrips(next);
      } catch {
        if (!cancelled) setTrips(null);
      } finally {
        if (!cancelled) setTripsLoading(false);
      }
    };
    const kick = window.setTimeout(() => void loadTrips(), 0);
    return () => {
      cancelled = true;
      window.clearTimeout(kick);
    };
  }, [enabled, origin?.source, origin?.lat, origin?.lng]);

  const liveTrips = origin?.source === "user" ? trips : null;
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
      trips: liveTrips,
    });
  }, [payload, msToGoldenHour, msToSunset, networkHealth, forceCatch, origin, eventKind, eventAt, eventTomorrow, liveTrips]);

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
    loading: loading || tripsLoading,
    tripsLoading,
    error,
    source: payload?.source ?? null,
    selectedId,
    select,
    refresh: () => void load(),
  };
}
