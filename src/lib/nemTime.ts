/** AEMO NEM timestamps are AEST (UTC+10) year-round. */
export function parseNemTimestamp(value: string): number | null {
  const m = value
    .trim()
    .match(/^(\d{4})\/(\d{2})\/(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6] ?? "0");
  return Date.UTC(year, month - 1, day, hour - 10, minute, second);
}

function sydneyOffsetHours(atMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Australia/Sydney",
    timeZoneName: "shortOffset",
    hour: "2-digit",
  }).formatToParts(new Date(atMs));
  const tz = parts.find((part) => part.type === "timeZoneName")?.value ?? "";
  const m = tz.match(/GMT([+-]\d{1,2})/);
  return m ? Number(m[1]) : 10;
}

export function sydneyZoneLabel(atMs: number): "AEDT" | "AEST" {
  return sydneyOffsetHours(atMs) === 11 ? "AEDT" : "AEST";
}

export function formatSydneyClock(atMs: number): string {
  const clock = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(atMs));
  return `${clock} ${sydneyZoneLabel(atMs)}`;
}

function sydneyWallEquals(atMs: number, stamp: string): boolean {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(atMs));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const wall = `${get("year")}${get("month")}${get("day")}${get("hour")}${get("minute")}${get("second")}`;
  return wall === stamp;
}

/** BoM `local_date_time_full` is already Australia/Sydney wall time. */
export function parseBomLocalFull(value: string): number | null {
  const stamp = value.trim();
  const m = stamp.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
  for (const offset of ["+11:00", "+10:00"] as const) {
    const ms = Date.parse(`${iso}${offset}`);
    if (Number.isFinite(ms) && sydneyWallEquals(ms, stamp)) return ms;
  }
  const fallback = Date.parse(`${iso}+11:00`);
  return Number.isFinite(fallback) ? fallback : null;
}
