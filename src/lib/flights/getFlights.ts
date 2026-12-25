import { TtlCache } from "@/lib/cache";
import { serverCache } from "@/lib/serverCache";
import { inSydneyBbox } from "@/lib/sydney";
import { fetchAdsbLol } from "./adsb";
import { buildDemoFlights } from "./demo";
import { haversineKm } from "./phase";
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
  return serverCache
    .load("flights:sydney", {
      ttlMs: BASE_TTL_MS,
      staleTtlMs: 15 * 60_000,
      timeoutMs: 8_000,
      fetcher: () => loadFlightSnapshot(),
    })
    .then((loaded) =>
      loaded.stale
        ? { ...loaded.value, source: loaded.value.source === "live" ? "stale" : loaded.value.source }
        : loaded.value,
    )
    .catch(async () => loadFlightSnapshot());
}

async function loadFlightSnapshot(): Promise<FlightSnapshot> {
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
    const airborne = aircraft.filter(
      (a) => !a.onGround && inSydneyBbox(a.lng, a.lat),
    );
    const harbour = { lat: -33.868, lng: 151.215 };
    const overHarbour = airborne.filter(
      (a) => haversineKm(a.lat, a.lng, harbour.lat, harbour.lng) <= 28,
    );
    if (overHarbour.length < 3) {
      const demo = buildDemoFlights(now);
      const snap: FlightSnapshot = {
        ...demo,
        error:
          airborne.length === 0
            ? "No airborne ADS-B targets — demo flights"
            : "Sparse ADS-B over the harbour — demo flights",
      };
      return cache.set(snap, now);
    }
    const snap: FlightSnapshot = {
      at: now,
      source: "live",
      aircraft: airborne,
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
