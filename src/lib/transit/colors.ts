import { canonicalRouteId, ROUTE_PREFIX_LINE } from "./labels";
import type { TransitMode } from "./types";

/** Official TfNSW line colours. */
export const TRAIN_LINE_COLORS: Record<string, string> = {
  T1: "#F99D1C",
  T2: "#0098CD",
  T3: "#F37021",
  T4: "#005AA3",
  T5: "#C4258F",
  T7: "#6F818E",
  T8: "#00954C",
  T9: "#D11F2F",
};

export const MODE_COLORS: Record<TransitMode, string> = {
  train: "#F99D1C",
  nsw_train: "#C45B6A",
  metro: "#168388",
  light_rail: "#E4022D",
  ferry: "#5AB031",
  bus: "#00B5EF",
};

export function lineColorForRoute(route: string, mode: TransitMode): string {
  const line = canonicalRouteId(route, mode);
  if (TRAIN_LINE_COLORS[line]) return TRAIN_LINE_COLORS[line]!;
  const prefix = route.toUpperCase().split(/[_:\s-]/)[0] ?? "";
  const mapped = ROUTE_PREFIX_LINE[prefix];
  if (mapped && TRAIN_LINE_COLORS[mapped]) return TRAIN_LINE_COLORS[mapped]!;
  const upper = route.toUpperCase();
  const tMatch = upper.match(/\bT([1-9])\b/) ?? upper.match(/T([1-9])/);
  if (tMatch) {
    const key = `T${tMatch[1]}`;
    if (TRAIN_LINE_COLORS[key]) return TRAIN_LINE_COLORS[key]!;
  }
  if (mode === "metro" || upper === "M" || /^M\d/.test(upper)) {
    return MODE_COLORS.metro;
  }
  if (mode === "light_rail" || /^L[1-3]/.test(upper)) return MODE_COLORS.light_rail;
  if (mode === "ferry" || /^F\d/.test(upper)) return MODE_COLORS.ferry;
  if (mode === "bus") return MODE_COLORS.bus;
  if (mode === "nsw_train") return MODE_COLORS.nsw_train;
  return MODE_COLORS[mode];
}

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

export function hexToRgba(
  hex: string,
  alpha = 235,
): [number, number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
    alpha,
  ];
}

export function colorForVehicle(
  mode: TransitMode,
  delaySec: number,
  route?: string,
): [number, number, number, number] {
  const hex = route ? lineColorForRoute(route, mode) : MODE_COLORS[mode];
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
  if (delaySec <= 30 && delaySec >= -30) return "On time";
  const mins = Math.round(Math.abs(delaySec) / 60);
  if (delaySec < 0) {
    if (mins < 1) return `${delaySec}s early`;
    return `-${mins}m early`;
  }
  if (mins < 1) return `+${delaySec}s`;
  return `+${mins}m late`;
}

export function delayTone(delaySec: number): "ok" | "amber" | "red" {
  if (delaySec >= DELAY_RED_SEC) return "red";
  if (delaySec >= DELAY_AMBER_SEC) return "amber";
  return "ok";
}
