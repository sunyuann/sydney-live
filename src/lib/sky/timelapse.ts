/** Sweep a full Sydney day in about 28 seconds at 1×. */
export const TIMELAPSE_DAY_MS = 28_000;
export const TIMELAPSE_UI_MS = 80;
export const TIMELAPSE_MOOD_MS = 40;

export type TimelapseSpeed = 1 | 2;

export function clampDayMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 0;
  return ((minutes % 1440) + 1440) % 1440;
}

export function wrapDayMinutes(minutes: number): number {
  return clampDayMinutes(minutes);
}

export function timelapseDurationMs(speed: TimelapseSpeed = 1): number {
  const safe = speed === 2 ? 2 : 1;
  return TIMELAPSE_DAY_MS / safe;
}

/**
 * Advance a 24h playhead. Minutes stay fractional so lighting can move smoothly.
 */
export function advanceTimelapse(opts: {
  startMinutes: number;
  elapsedMs: number;
  speed?: TimelapseSpeed;
  loop?: boolean;
}): { minutes: number; done: boolean } {
  const duration = timelapseDurationMs(opts.speed ?? 1);
  const start = clampDayMinutes(opts.startMinutes);
  const elapsed = Math.max(0, opts.elapsedMs);
  const delta = (elapsed / duration) * 1440;
  const raw = start + delta;
  if (raw < 1440) {
    return { minutes: raw, done: false };
  }
  if (opts.loop) {
    return { minutes: wrapDayMinutes(raw), done: false };
  }
  return { minutes: 1439, done: true };
}

export function timelapseAutoPlayAllowed(opts: {
  playing: boolean;
  hidden: boolean;
  skyView?: boolean;
  scrubberVisible?: boolean;
}): boolean {
  const visible = opts.scrubberVisible ?? opts.skyView ?? false;
  return opts.playing && !opts.hidden && visible;
}

export function nextTimelapseSpeed(speed: TimelapseSpeed): TimelapseSpeed {
  return speed === 1 ? 2 : 1;
}
