"use client";

import { useEffect, useState } from "react";
import type { MarineSnapshot } from "@/lib/marine";

const POLL_MS = 10 * 60_000;

export interface MarineFeedState {
  marine: MarineSnapshot | null;
  loading: boolean;
  error: string | null;
}

export function useMarineFeed(enabled = true): MarineFeedState {
  const [marine, setMarine] = useState<MarineSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;

    const poll = async () => {
      try {
        const res = await fetch("/api/marine", { cache: "no-store" });
        if (!res.ok) throw new Error(`Marine HTTP ${res.status}`);
        const data = (await res.json()) as MarineSnapshot;
        if (cancelled) return;
        setMarine(data);
        setError(null);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Marine feed failed");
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

  return { marine, loading, error };
}
