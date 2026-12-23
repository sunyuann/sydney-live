import type { TransitMode } from "./types";

/** TfNSW-inspired mode colours (readable on dark map). */
export const MODE_COLORS: Record<TransitMode, string> = {
  train: "#f05a28",
  nsw_train: "#d32f2f",
  metro: "#9b4dff",
  light_rail: "#e53935",
  ferry: "#1fb6ff",
  bus: "#00b3a4",
};

export const MODE_LABELS: Record<TransitMode, string> = {
  train: "Train",
  nsw_train: "NSW Train",
  metro: "Metro",
  light_rail: "Light rail",
  ferry: "Ferry",
  bus: "Bus",
};

/** Delay thresholds for amber / red wash. */
export const DELAY_AMBER_SEC = 180;
export const DELAY_RED_SEC = 480;

export function colorForVehicle(
  mode: TransitMode,
  delaySec: number,
): [number, number, number, number] {
  const hex = MODE_COLORS[mode];
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  if (delaySec >= DELAY_RED_SEC) {
    return [240, 72, 72, 245];
  }
  if (delaySec >= DELAY_AMBER_SEC) {
    // Blend toward amber while keeping mode identity
    return [
      Math.round(r * 0.35 + 255 * 0.65),
      Math.round(g * 0.35 + 180 * 0.65),
      Math.round(b * 0.35 + 50 * 0.65),
      240,
    ];
  }
  return [r, g, b, 235];
}

export function formatDelay(delaySec: number): string {
  if (delaySec <= 30) return "On time";
  const mins = Math.round(delaySec / 60);
  if (mins < 1) return `+${delaySec}s`;
  return `+${mins} min`;
}

export function delayTone(delaySec: number): "ok" | "amber" | "red" {
  if (delaySec >= DELAY_RED_SEC) return "red";
  if (delaySec >= DELAY_AMBER_SEC) return "amber";
  return "ok";
}
