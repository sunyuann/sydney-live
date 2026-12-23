import { TtlCache } from "@/lib/cache";
import { fetchAdsbLol } from "./adsb";
import { buildDemoFlights } from "./demo";
import type { FlightSnapshot } from "./types";

/**
 * ADSB.lol keyless limit is ~500 req/day. Cache ~3 min by default and
 * stretch further after a 429 so a always-on server stays inside budget.
 */
const BASE_TTL_MS = 180_000;
const cache = new TtlCache<FlightSnapshot>(BASE_TTL_MS);
let backoffUntil = 0;
let dailyCount = 0;
let dailyStamp = utcDay();

function utcDay(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function bumpBudget(now: number): void {
  const day = utcDay(now);
  if (day !== dailyStamp) {
    dailyStamp = day;
    dailyCount = 0;
  }
}

export async function getFlightSnapshot(): Promise<FlightSnapshot> {
  const now = Date.now();
  bumpBudget(now);

  const hit = cache.get(now);
  if (hit) return hit;

  if (now < backoffUntil) {
    const stale = cache.peek();
    if (stale) return { ...stale.value, source: "stale", at: now };
    return { ...buildDemoFlights(now), error: "ADS-B cooling down" };
  }

  // Soft daily cap — leave headroom under 500.
  if (dailyCount >= 420) {
    const stale = cache.peek();
    if (stale) return { ...stale.value, source: "stale", at: now };
    return { ...buildDemoFlights(now), error: "ADS-B daily budget reached" };
  }

  try {
    dailyCount += 1;
    const aircraft = await fetchAdsbLol();
    cache.setTtl(BASE_TTL_MS);
    const snap: FlightSnapshot = {
      at: now,
      source: "live",
      aircraft,
    };
    return cache.set(snap, now);
  } catch (err) {
    const message = err instanceof Error ? err.message : "ADS-B unavailable";
    const rateLimited = /rate limited|429/i.test(message);
    backoffUntil = now + (rateLimited ? 10 * 60_000 : 60_000);
    cache.setTtl(rateLimited ? 10 * 60_000 : BASE_TTL_MS);
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        source: "stale",
        at: now,
        error: message,
      };
    }
    return { ...buildDemoFlights(now), error: message };
  }
}
