/** Initial window readiness — scene + core live feeds, with a hard timeout. */

export const BOOT_TIMEOUT_MS = 12_000;
export const BOOT_MIN_VISIBLE_MS = 720;
export const BOOT_EXIT_MS = 880;
export const BOOT_EXIT_REDUCED_MS = 160;

export const BOOT_COORDINATES = "33.8568° S  ·  151.2153° E";
export const BOOT_SUBTITLE = "A living window onto the harbour";

export type BootPhase = "visible" | "exiting" | "gone";

export interface BootFeedSignals {
  capsSettled: boolean;
  weatherReady: boolean;
  transitReady: boolean;
  sunsetReady: boolean;
  skyReady: boolean;
  marineReady: boolean;
  flightsReady: boolean;
}

export interface BootSignals extends BootFeedSignals {
  sceneReady: boolean;
  timedOut: boolean;
  elapsedMs: number;
}

export interface BootMilestone {
  id: "scene" | "feeds";
  label: string;
  ready: boolean;
}

export function coreFeedsReady(signals: BootFeedSignals): boolean {
  return (
    signals.capsSettled &&
    signals.weatherReady &&
    signals.transitReady &&
    signals.sunsetReady &&
    signals.skyReady &&
    signals.marineReady &&
    signals.flightsReady
  );
}

export function bootCanDismiss(signals: BootSignals): boolean {
  if (signals.elapsedMs < BOOT_MIN_VISIBLE_MS) return false;
  if (signals.timedOut) return true;
  return signals.sceneReady && coreFeedsReady(signals);
}

export function nextBootPhase(phase: BootPhase, canDismiss: boolean): BootPhase {
  if (phase === "gone") return "gone";
  if (phase === "visible" && canDismiss) return "exiting";
  return phase;
}

export function bootPhaseAfterExit(phase: BootPhase): BootPhase {
  return phase === "exiting" ? "gone" : phase;
}

export function bootExitDurationMs(reducedMotion: boolean): number {
  return reducedMotion ? BOOT_EXIT_REDUCED_MS : BOOT_EXIT_MS;
}

export function bootScreenMounted(phase: BootPhase): boolean {
  return phase !== "gone";
}

export function bootMilestones(
  signals: Pick<BootSignals, "sceneReady"> & BootFeedSignals,
): BootMilestone[] {
  return [
    { id: "scene", label: "Harbour scene", ready: signals.sceneReady },
    { id: "feeds", label: "Live Sydney feeds", ready: coreFeedsReady(signals) },
  ];
}

export function bootStatusCopy(signals: BootSignals): string {
  if (signals.timedOut && !(signals.sceneReady && coreFeedsReady(signals))) {
    return "Opening the harbour";
  }
  if (!signals.sceneReady) return "Lighting the harbour";
  if (!coreFeedsReady(signals)) return "Gathering live Sydney";
  return "The window is ready";
}
