import type { RainViewerFrame } from "./select";

export const RADAR_PLAY_MS = 720;

export function wrapRadarIndex(index: number, length: number): number {
  if (!Number.isFinite(index) || length <= 0) return 0;
  return ((Math.trunc(index) % length) + length) % length;
}

export function nextRadarIndex(index: number, length: number): number {
  return wrapRadarIndex(index + 1, length);
}

export function prevRadarIndex(index: number, length: number): number {
  return wrapRadarIndex(index - 1, length);
}

export function latestRadarIndex(length: number): number {
  return length > 0 ? length - 1 : 0;
}

export function clampRadarIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  if (!Number.isFinite(index)) return latestRadarIndex(length);
  return Math.min(length - 1, Math.max(0, Math.trunc(index)));
}

export function radarFrameAt(
  frames: RainViewerFrame[],
  index: number,
): RainViewerFrame | null {
  if (!frames.length) return null;
  return frames[clampRadarIndex(index, frames.length)] ?? null;
}

export function radarTimeZoneAbbr(
  unixSeconds: number,
  timeZone = "Australia/Sydney",
): string {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    timeZoneName: "short",
  }).formatToParts(new Date(unixSeconds * 1000));
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "AEDT";
}

/** Frame clock in Australia/Sydney, e.g. `14:20 AEDT`. */
export function formatRadarClock(
  unixSeconds: number,
  timeZone = "Australia/Sydney",
): string {
  const date = new Date(unixSeconds * 1000);
  const time = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${time} ${radarTimeZoneAbbr(unixSeconds, timeZone)}`;
}

export function radarAutoPlayAllowed(opts: {
  playing: boolean;
  reducedMotion: boolean;
  hidden: boolean;
}): boolean {
  return opts.playing && !opts.reducedMotion && !opts.hidden;
}

export function nextRadarPreloadIndex(
  index: number,
  length: number,
): number | null {
  if (length < 2) return null;
  return nextRadarIndex(index, length);
}
