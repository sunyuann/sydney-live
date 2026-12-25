import { SYDNEY } from "@/lib/sydney";

export type TimePreviewMode = "live" | "preview";

export interface TimePreviewState {
  mode: TimePreviewMode;
  /** Minutes from Sydney midnight, 0–1439. Ignored when mode is live. */
  minutes: number;
}

export const DEFAULT_TIME_PREVIEW: TimePreviewState = {
  mode: "live",
  minutes: 18 * 60,
};

function part(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string {
  return parts.find((p) => p.type === type)?.value ?? "00";
}

/** Current minutes from midnight in Australia/Sydney. */
export function sydneyMinutesNow(at = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: SYDNEY.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(at);
  const hour = Number(part(parts, "hour")) % 24;
  const minute = Number(part(parts, "minute"));
  return hour * 60 + minute;
}

/**
 * Build a Date that lands on `minutes` past midnight today in Australia/Sydney.
 */
export function sydneyDateAtMinutes(minutes: number, now = new Date()): Date {
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SYDNEY.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(part(parts, "year"));
  const m = Number(part(parts, "month"));
  const d = Number(part(parts, "day"));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;

  // Iterate from a UTC guess until the Sydney calendar day and clock match.
  let utc = Date.UTC(y, m - 1, d, hh, mm, 0);
  for (let i = 0; i < 6; i++) {
    const shown = new Intl.DateTimeFormat("en-CA", {
      timeZone: SYDNEY.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(utc));
    const gotY = Number(part(shown, "year"));
    const gotM = Number(part(shown, "month"));
    const gotD = Number(part(shown, "day"));
    const gotH = Number(part(shown, "hour")) % 24;
    const gotMin = Number(part(shown, "minute"));
    const shownUtc = Date.UTC(gotY, gotM - 1, gotD, gotH, gotMin, 0);
    const targetUtc = Date.UTC(y, m - 1, d, hh, mm, 0);
    const deltaMin = Math.round((targetUtc - shownUtc) / 60_000);
    if (deltaMin === 0) break;
    utc += deltaMin * 60_000;
  }
  return new Date(utc);
}

export function formatMinutesHm(minutes: number): string {
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function previewDate(state: TimePreviewState, now = new Date()): Date {
  if (state.mode === "live") return now;
  return sydneyDateAtMinutes(state.minutes, now);
}

/** Same as `sydneyDateAtMinutes`, but keeps leftover seconds for smooth lighting. */
export function sydneyDateAtMinutesExact(
  minutes: number,
  now = new Date(),
): Date {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const whole = Math.floor(wrapped);
  const extraMs = Math.round((wrapped - whole) * 60_000);
  return new Date(sydneyDateAtMinutes(whole, now).getTime() + extraMs);
}
