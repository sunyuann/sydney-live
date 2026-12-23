"use client";

import { useEffect, useState } from "react";
import type { Aircraft, FlightSnapshot } from "@/lib/flights";

const POLL_MS = 20_000;

export interface FlightsFeedState {
  aircraft: Aircraft[];
  source: FlightSnapshot["source"];
  loading: boolean;
  error: string | null;
}

export function useFlightsFeed(enabled = true): FlightsFeedState {
  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [source, setSource] = useState<FlightSnapshot["source"]>("demo");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;

    const poll = async () => {
      try {
        const res = await fetch("/api/flights", { cache: "no-store" });
        if (!res.ok) throw new Error(`Flights HTTP ${res.status}`);
        const data = (await res.json()) as FlightSnapshot;
        if (cancelled) return;
        setAircraft(data.aircraft ?? []);
        setSource(data.source);
        setError(data.error ?? null);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Flights feed failed");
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

  return { aircraft, source, loading, error };
}
