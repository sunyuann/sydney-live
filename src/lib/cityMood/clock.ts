import { getCityMood, type GetCityMoodOptions } from "./getCityMood";
import type { CityMood, CityMoodListener } from "./types";

const listeners = new Set<CityMoodListener>();
let timer: ReturnType<typeof setInterval> | null = null;
let latest: CityMood | null = null;
let clockOptions: GetCityMoodOptions = {};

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
  if (options) clockOptions = { ...clockOptions, ...options };
  const mood = getCityMood(clockOptions);
  emit(mood);
  return mood;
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
