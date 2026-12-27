"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BOOT_MIN_VISIBLE_MS,
  BOOT_TIMEOUT_MS,
  bootCanDismiss,
  bootExitDurationMs,
  bootScreenMounted,
  type BootPhase,
  type BootSignals,
} from "@/lib/bootReadiness";
import { prefersReducedMotion } from "@/lib/motion/interpolate";

export interface BootGateState {
  phase: BootPhase;
  mounted: boolean;
  exiting: boolean;
  timedOut: boolean;
  reducedMotion: boolean;
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function readReducedMotion(): boolean {
  return prefersReducedMotion();
}

export function useBootGate(
  signals: Omit<BootSignals, "timedOut" | "elapsedMs">,
): BootGateState {
  const [timedOut, setTimedOut] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [dismissing, setDismissing] = useState(false);
  const [exitComplete, setExitComplete] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false,
  );

  useEffect(() => {
    const started = performance.now();
    const minVisible = window.setTimeout(() => {
      setElapsedMs(performance.now() - started);
    }, BOOT_MIN_VISIBLE_MS);
    const timeout = window.setTimeout(() => {
      setTimedOut(true);
      setElapsedMs(Math.max(performance.now() - started, BOOT_TIMEOUT_MS));
    }, BOOT_TIMEOUT_MS);
    return () => {
      window.clearTimeout(minVisible);
      window.clearTimeout(timeout);
    };
  }, []);

  const canDismiss = bootCanDismiss({ ...signals, timedOut, elapsedMs });
  if (canDismiss && !dismissing) {
    setDismissing(true);
  }

  const phase: BootPhase = exitComplete
    ? "gone"
    : dismissing
      ? "exiting"
      : "visible";

  useEffect(() => {
    if (!dismissing || exitComplete) return;
    const id = window.setTimeout(() => {
      setExitComplete(true);
    }, bootExitDurationMs(reducedMotion));
    return () => window.clearTimeout(id);
  }, [dismissing, exitComplete, reducedMotion]);

  return {
    phase,
    mounted: bootScreenMounted(phase),
    exiting: phase === "exiting",
    timedOut,
    reducedMotion,
  };
}
