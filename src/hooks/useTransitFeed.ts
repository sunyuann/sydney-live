"use client";

import { useEffect, useRef, useState } from "react";
import { refreshCityMood } from "@/lib/cityMood";
import { documentHidden, prefersReducedMotion } from "@/lib/motion/interpolate";
import { motionStore } from "@/lib/motion/store";
import { VehicleGlider, type GlideVehicle } from "@/lib/transit/interpolate";
import type { TransitSnapshot, TransitSourceReport } from "@/lib/transit/types";
import { pollIntervalMs } from "./usePageVisibility";

const POLL_MS = 15_000;
const HUD_MS = 400;

export interface TransitFeedState {
  vehicles: GlideVehicle[];
  sources: TransitSourceReport[];
  networkHealth: TransitSnapshot["networkHealth"];
  feedMode: TransitSnapshot["mode"];
  alerts: TransitSnapshot["alerts"];
  keyed: boolean;
  loading: boolean;
  error: string | null;
  lastAt: number | null;
}

export function useTransitFeed(enabled = true): TransitFeedState {
  const [vehicles, setVehicles] = useState<GlideVehicle[]>([]);
  const [sources, setSources] = useState<TransitSourceReport[]>([]);
  const [networkHealth, setNetworkHealth] =
    useState<TransitSnapshot["networkHealth"]>("demo");
  const [feedMode, setFeedMode] =
    useState<TransitSnapshot["mode"]>("demo");
  const [alerts, setAlerts] = useState<TransitSnapshot["alerts"]>([]);
  const [keyed, setKeyed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastAt, setLastAt] = useState<number | null>(null);

  const gliderRef = useRef(new VehicleGlider(POLL_MS + 500));
  const rafRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let pollTimer = 0;
    let lastHud = 0;

    const tickDraw = (now: number) => {
      if (cancelled) return;
      if (!documentHidden()) {
        const sampled = prefersReducedMotion()
          ? gliderRef.current.sample(now + POLL_MS)
          : gliderRef.current.sample(now);
        motionStore.setVehicles(sampled);
        if (now - lastHud >= HUD_MS) {
          lastHud = now;
          setVehicles(sampled);
        }
      }
      rafRef.current = requestAnimationFrame(tickDraw);
    };
    rafRef.current = requestAnimationFrame(tickDraw);

    const poll = async () => {
      try {
        const res = await fetch("/api/transit", { cache: "no-store" });
        if (!res.ok) throw new Error(`Transit HTTP ${res.status}`);
        const data = (await res.json()) as TransitSnapshot;
        if (cancelled) return;

        gliderRef.current.push(data.vehicles, performance.now());
        setSources(data.sources);
        setNetworkHealth(data.networkHealth);
        setFeedMode(data.mode);
        setAlerts(data.alerts ?? []);
        setKeyed(Boolean(data.keyed));
        setLastAt(data.at);
        setError(null);
        setLoading(false);
        refreshCityMood({ networkHealth: data.networkHealth });
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Transit feed failed");
        setLoading(false);
        refreshCityMood({ networkHealth: "offline" });
      }
    };

    const schedule = () => {
      window.clearInterval(pollTimer);
      pollTimer = window.setInterval(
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
    const glider = gliderRef.current;

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      cancelAnimationFrame(rafRef.current);
      document.removeEventListener("visibilitychange", onVis);
      glider.clear();
    };
  }, [enabled]);

  return {
    vehicles,
    sources,
    networkHealth,
    feedMode,
    alerts,
    keyed,
    loading,
    error,
    lastAt,
  };
}
