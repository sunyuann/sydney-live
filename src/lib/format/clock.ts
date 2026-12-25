import { formatSydneyClock } from "@/lib/nemTime";

/** 24-hour Sydney clock with zone, so midnight never prints as `00:46 pm`. */
export function formatRefreshClock(atMs: number | null | undefined): string {
  if (atMs == null || !Number.isFinite(atMs)) return "—";
  return formatSydneyClock(atMs);
}

export function formatHm(isoOrMs: string | number): string {
  const date = typeof isoOrMs === "number" ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
