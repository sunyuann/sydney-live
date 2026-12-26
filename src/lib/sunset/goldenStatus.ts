import { getTimes } from "suncalc";
import { SYDNEY } from "@/lib/sydney";

const GOLDEN_HOLD_MS = 25 * 60_000;
const SUNSET_SPOT_LEAD_MS = 60 * 60_000;

function sydneyDayKey(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** Keep the displayed day's sunset window even if the feed has rolled to tomorrow. */
export function resolveSunsetWindow(
  at: Date,
  goldenHourAt?: string | null,
  sunsetAt?: string | null,
): { goldenHourAt: string; sunsetAt: string } | null {
  if (
    goldenHourAt &&
    sunsetAt &&
    sydneyDayKey(at) === sydneyDayKey(new Date(sunsetAt))
  ) {
    return { goldenHourAt, sunsetAt };
  }
  const times = getTimes(at, SYDNEY.lat, SYDNEY.lng);
  const sunset = times.sunset;
  const golden = times.goldenHour ?? (sunset ? new Date(sunset.getTime() - 35 * 60_000) : null);
  if (!sunset || !golden) return null;
  return {
    goldenHourAt: golden.toISOString(),
    sunsetAt: sunset.toISOString(),
  };
}

function formatSydneyHm(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}

/** Compact hours + minutes for golden-hour badges (`3h 12m`, `3h`, `45m`). */
export function formatGoldenCountdownMinutes(totalMinutes: number): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export interface GoldenTelemetry {
  text: string;
  muted: boolean;
}

/** Golden-hour label for the displayed preview instant, not the raw wall clock. */
export function goldenTelemetryLabel(
  at: Date,
  goldenHourAt: string | null | undefined,
  sunsetAt: string | null | undefined,
): GoldenTelemetry | null {
  const window = resolveSunsetWindow(at, goldenHourAt, sunsetAt);
  if (!window) return null;
  goldenHourAt = window.goldenHourAt;
  sunsetAt = window.sunsetAt;
  const goldenMs = new Date(goldenHourAt).getTime() - at.getTime();
  const sunsetMs = new Date(sunsetAt).getTime() - at.getTime();
  if (goldenMs > 0) {
    const mins = Math.max(1, Math.round(goldenMs / 60_000));
    return { text: `Golden in ${formatGoldenCountdownMinutes(mins)}`, muted: false };
  }
  if (sunsetMs + GOLDEN_HOLD_MS > 0) {
    return { text: "Golden now", muted: false };
  }
  return { text: `at ${formatSydneyHm(sunsetAt)}`, muted: true };
}

/** Countdown that never prints "now" after the window has expired. */
export function sunsetWindowCountdown(
  ms: number | null,
  expiredLabel: string,
): string {
  if (ms == null) return "—";
  if (ms <= 0) return expiredLabel;
  return formatCountdown(ms);
}

/** Auto-show sunset spots from 60 minutes before golden hour through sunset. */
export function sunsetSpotsInWindow(
  at: Date,
  goldenHourAt: string | null | undefined,
  sunsetAt: string | null | undefined,
): boolean {
  const window = resolveSunsetWindow(at, goldenHourAt, sunsetAt);
  if (!window) return false;
  goldenHourAt = window.goldenHourAt;
  sunsetAt = window.sunsetAt;
  const start = new Date(goldenHourAt).getTime() - SUNSET_SPOT_LEAD_MS;
  const end = new Date(sunsetAt).getTime();
  const t = at.getTime();
  return t >= start && t <= end;
}

export function formatSunsetClock(iso: string): string {
  return formatSydneyHm(iso);
}
