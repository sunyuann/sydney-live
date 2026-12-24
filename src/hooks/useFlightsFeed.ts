"use client";

import { useEffect, useState } from "react";
import type { Aircraft, FlightSnapshot } from "@/lib/flights";
import { documentHidden, prefersReducedMotion } from "@/lib/motion/interpolate";
import { motionStore } from "@/lib/motion/store";
import { pollIntervalMs } from "./usePageVisibility";

const POLL_MS = 20_000;
const HUD_MS = 500;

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
    let raf = 0;
    let lastHud = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      if (!documentHidden()) {
        const sampled = prefersReducedMotion()
          ? motionStore.sampleAircraft(now + POLL_MS)
          : motionStore.sampleAircraft(now);
        if (now - lastHud >= HUD_MS) {
          lastHud = now;
          setAircraft(sampled);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const poll = async () => {
      try {
        const res = await fetch("/api/flights", { cache: "no-store" });
        if (!res.ok) throw new Error(`Flights HTTP ${res.status}`);
        const data = (await res.json()) as FlightSnapshot;
        if (cancelled) return;
        motionStore.pushAircraft(data.aircraft ?? [], performance.now());
        setSource(data.source);
        setError(data.error ?? null);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Flights feed failed");
        setLoading(false);
      }
    };

    const schedule = () => {
      window.clearInterval(timer);
      timer = window.setInterval(
        () => void poll(),
        pollIntervalMs(POLL_MS, !document.hidden),
      );
    };

    void poll();
    schedule();
    const onVis = () => {
      schedule();
      if (!document.hidden) void poll();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [enabled]);

  return { aircraft, source, loading, error };
}
