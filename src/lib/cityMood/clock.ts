import { getCityMood, type GetCityMoodOptions } from "./getCityMood";
import type { CityMood, CityMoodListener } from "./types";

const listeners = new Set<CityMoodListener>();
let timer: ReturnType<typeof setInterval> | null = null;
let latest: CityMood | null = null;
let clockOptions: GetCityMoodOptions = {};
/** When set, mood uses this instant instead of wall clock (time-of-day preview). */
let previewAt: Date | null = null;

function emit(mood: CityMood): void {
  latest = mood;
  for (const listener of listeners) {
    listener(mood);
  }
}

export function getLatestCityMood(): CityMood {
  if (!latest) {
    latest = getCityMood(clockOptions);
  }
  return latest;
}

/**
 * Subscribe to mood updates. Designed so a future sound mode can react
 * to time-of-day / atmosphere changes without coupling to the map UI.
 */
export function subscribeCityMood(listener: CityMoodListener): () => void {
  listeners.add(listener);
  listener(getLatestCityMood());
  return () => {
    listeners.delete(listener);
  };
}

export function refreshCityMood(options?: GetCityMoodOptions): CityMood {
  if (options) {
    const rest = { ...options };
    delete rest.at;
    clockOptions = { ...clockOptions, ...rest };
  }
  const at = options?.at ?? previewAt ?? new Date();
  const mood = getCityMood({ ...clockOptions, at });
  emit(mood);
  return mood;
}

/** Pin mood to a preview instant, or pass null to resume Live Now. */
export function setMoodPreviewAt(at: Date | null): CityMood {
  previewAt = at;
  return refreshCityMood();
}

export function getMoodPreviewAt(): Date | null {
  return previewAt;
}

/**
 * Start a lightweight demo clock. Safe to call multiple times;
 * returns a stop function. No network — Stage 1 is fully offline-capable for mood.
 */
export function startCityMoodClock(
  intervalMs = 30_000,
  options?: GetCityMoodOptions,
): () => void {
  if (options) clockOptions = { ...clockOptions, ...options };
  refreshCityMood();
  if (timer) clearInterval(timer);
  timer = setInterval(() => refreshCityMood(), intervalMs);
  return () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
