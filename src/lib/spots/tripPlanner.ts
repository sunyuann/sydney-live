import { fetchWithTimeout, ServerCache } from "@/lib/serverCache";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";
import { SUNSET_SPOTS } from "./catalog";
import { haversineKm, roughTravelMinutes } from "./origin";
import type { SpotLeg, SunsetSpot } from "./types";

export const TFNSW_TRIP_URL = "https://api.transport.nsw.gov.au/v1/tp/trip";
export const TRIP_CACHE_TTL_MS = 120_000;
export const TRIP_CACHE_STALE_MS = 8 * 60_000;
export const TRIP_FETCH_CONCURRENCY = 3;
export const TRIP_RATE_LIMIT = 24;
export const TRIP_RATE_WINDOW_MS = 60_000;

export type TripRoutingSource = "tfnsw" | "estimate";

export interface ParsedTrip {
  durationMinutes: number;
  walkMinutes: number;
  ptMinutes: number;
  arrivalAt: string | null;
  departureAt: string | null;
  modesSummary: string;
  legs: SpotLeg[];
  interchanges: number;
}

export interface SpotTripResult {
  spotId: string;
  source: TripRoutingSource;
  trip: ParsedTrip | null;
  fallbackMinutes: number;
  distanceKm: number;
  reason?: string;
}

export interface SpotTripsPayload {
  origin: { lat: number; lng: number };
  keyed: boolean;
  source: TripRoutingSource;
  trips: SpotTripResult[];
  updatedAt: number;
  stale?: boolean;
}

interface RapidLeg {
  duration?: number;
  origin?: {
    departureTimePlanned?: string;
    departureTimeEstimated?: string;
  };
  destination?: {
    arrivalTimePlanned?: string;
    arrivalTimeEstimated?: string;
  };
  transportation?: {
    number?: string;
    name?: string;
    disassembledName?: string;
    product?: { class?: number; name?: string };
  };
}

interface RapidJourney {
  duration?: number;
  interchanges?: number;
  legs?: RapidLeg[];
}

export interface RapidTripResponse {
  journeys?: RapidJourney[];
  error?: unknown;
}

const tripCache = new ServerCache(128);
const rateHits = new Map<string, number[]>();

export function resetTripPlannerState(): void {
  tripCache.clear();
  rateHits.clear();
}

export function tripPlannerCache(): ServerCache {
  return tripCache;
}

export function formatCoordName(lng: number, lat: number): string {
  return `${lng.toFixed(6)}:${lat.toFixed(6)}:EPSG:4326`;
}

export function sydneyTripClock(at: Date = new Date()): {
  itdDate: string;
  itdTime: string;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return {
    itdDate: `${pick("year")}${pick("month")}${pick("day")}`,
    itdTime: `${pick("hour")}${pick("minute")}`,
  };
}

export function buildTripPlannerUrl(input: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  at?: Date;
  calcNumberOfTrips?: number;
}): string {
  const clock = sydneyTripClock(input.at ?? new Date());
  const url = new URL(TFNSW_TRIP_URL);
  url.searchParams.set("outputFormat", "rapidJSON");
  url.searchParams.set("coordOutputFormat", "EPSG:4326");
  url.searchParams.set("depArrMacro", "dep");
  url.searchParams.set("itdDate", clock.itdDate);
  url.searchParams.set("itdTime", clock.itdTime);
  url.searchParams.set("type_origin", "coord");
  url.searchParams.set("name_origin", formatCoordName(input.originLng, input.originLat));
  url.searchParams.set("type_destination", "coord");
  url.searchParams.set(
    "name_destination",
    formatCoordName(input.destLng, input.destLat),
  );
  url.searchParams.set("calcNumberOfTrips", String(input.calcNumberOfTrips ?? 3));
  url.searchParams.set("TfNSWTR", "true");
  url.searchParams.set("version", "10.2.1.42");
  return url.toString();
}

export function modeFromTripClass(
  cls: number | undefined,
  productName?: string,
): SpotLeg["mode"] {
  const name = productName?.toLowerCase() ?? "";
  if (cls === 99 || cls === 100 || name.includes("walk") || name.includes("foot")) {
    return "walk";
  }
  if (cls === 1) return "train";
  if (cls === 2) return "metro";
  if (cls === 4) return "light_rail";
  if (cls === 5 || cls === 7 || cls === 11) return "bus";
  if (cls === 9) return "ferry";
  if (name.includes("ferry")) return "ferry";
  if (name.includes("metro")) return "metro";
  if (name.includes("light")) return "light_rail";
  if (name.includes("bus") || name.includes("coach")) return "bus";
  if (name.includes("train")) return "train";
  return "walk";
}

function modeLabel(mode: SpotLeg["mode"]): string {
  switch (mode) {
    case "train":
      return "train";
    case "nsw_train":
      return "NSW TrainLink";
    case "metro":
      return "metro";
    case "light_rail":
      return "light rail";
    case "ferry":
      return "ferry";
    case "bus":
      return "bus";
    default:
      return "walk";
  }
}

function secondsToMinutes(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

function parseIso(value: string | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function journeyDurationSeconds(journey: RapidJourney): number | null {
  if (typeof journey.duration === "number" && journey.duration > 0) {
    return journey.duration;
  }
  const legs = journey.legs ?? [];
  if (!legs.length) return null;
  let total = 0;
  let any = false;
  for (const leg of legs) {
    if (typeof leg.duration === "number" && Number.isFinite(leg.duration)) {
      total += leg.duration;
      any = true;
    }
  }
  if (any && total > 0) return total;
  const first = legs[0];
  const last = legs[legs.length - 1];
  const depart =
    parseIso(first?.origin?.departureTimeEstimated) ??
    parseIso(first?.origin?.departureTimePlanned);
  const arrive =
    parseIso(last?.destination?.arrivalTimeEstimated) ??
    parseIso(last?.destination?.arrivalTimePlanned);
  if (depart != null && arrive != null && arrive > depart) {
    return Math.round((arrive - depart) / 1000);
  }
  return null;
}

function legLabel(leg: RapidLeg, mode: SpotLeg["mode"]): string {
  const named =
    leg.transportation?.disassembledName ||
    leg.transportation?.number ||
    leg.transportation?.name ||
    leg.transportation?.product?.name;
  if (mode === "walk") return "Walk";
  return named?.trim() || modeLabel(mode);
}

export function parseJourney(journey: RapidJourney): ParsedTrip | null {
  const legsIn = journey.legs ?? [];
  if (!legsIn.length) return null;
  const durationSec = journeyDurationSeconds(journey);
  if (durationSec == null) return null;

  const legs: SpotLeg[] = [];
  let walk = 0;
  let pt = 0;
  const modes: string[] = [];
  for (const leg of legsIn) {
    const mode = modeFromTripClass(
      leg.transportation?.product?.class,
      leg.transportation?.product?.name,
    );
    const minutes = secondsToMinutes(leg.duration ?? 0) || 1;
    if (mode === "walk") walk += minutes;
    else pt += minutes;
    const label = modeLabel(mode);
    if (modes[modes.length - 1] !== label) modes.push(label);
    legs.push({
      mode,
      label: legLabel(leg, mode),
      minutes,
    });
  }

  const first = legsIn[0];
  const last = legsIn[legsIn.length - 1];
  return {
    durationMinutes: secondsToMinutes(durationSec),
    walkMinutes: walk,
    ptMinutes: pt,
    departureAt:
      first?.origin?.departureTimeEstimated ??
      first?.origin?.departureTimePlanned ??
      null,
    arrivalAt:
      last?.destination?.arrivalTimeEstimated ??
      last?.destination?.arrivalTimePlanned ??
      null,
    modesSummary: modes.join(" + "),
    legs,
    interchanges: typeof journey.interchanges === "number" ? journey.interchanges : 0,
  };
}

/** Pick the fastest itinerary TfNSW returned. */
export function parseTripPlannerResponse(payload: unknown): ParsedTrip | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as RapidTripResponse;
  const journeys = Array.isArray(data.journeys) ? data.journeys : [];
  let best: ParsedTrip | null = null;
  for (const journey of journeys) {
    const parsed = parseJourney(journey);
    if (!parsed) continue;
    if (!best || parsed.durationMinutes < best.durationMinutes) best = parsed;
  }
  return best;
}

export function cacheKeyForTrip(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): string {
  const round = (n: number) => n.toFixed(4);
  return `tfnsw:trip:${round(originLat)}:${round(originLng)}:${round(destLat)}:${round(destLng)}`;
}

export function allowTripRequest(
  clientId: string,
  now = Date.now(),
  limit = TRIP_RATE_LIMIT,
  windowMs = TRIP_RATE_WINDOW_MS,
): boolean {
  const key = clientId || "anon";
  const recent = (rateHits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    rateHits.set(key, recent);
    return false;
  }
  recent.push(now);
  rateHits.set(key, recent);
  return true;
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await worker(items[index]!);
    }
  });
  await Promise.all(runners);
  return out;
}

export interface PlanTripsOptions {
  lat: number;
  lng: number;
  spots?: SunsetSpot[];
  at?: Date;
  apiKey?: string | null;
  fetchImpl?: typeof fetch;
  cache?: ServerCache;
  now?: number;
}

function fallbackTrip(
  spot: SunsetSpot,
  origin: { lat: number; lng: number },
  reason: string,
): SpotTripResult {
  const distanceKm = haversineKm(origin, { lat: spot.lat, lng: spot.lng });
  return {
    spotId: spot.id,
    source: "estimate",
    trip: null,
    fallbackMinutes: roughTravelMinutes(distanceKm),
    distanceKm: Math.round(distanceKm * 10) / 10,
    reason,
  };
}

async function fetchTripJson(
  url: string,
  apiKey: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const res = await fetchWithTimeout(
    url,
    {
      headers: {
        Authorization: `apikey ${apiKey}`,
        Accept: "application/json",
      },
    },
    8_000,
    signal,
  );
  if (!res.ok) throw new Error(`TfNSW trip HTTP ${res.status}`);
  return res.json();
}

export async function planTripToSpot(
  origin: { lat: number; lng: number },
  spot: SunsetSpot,
  options: PlanTripsOptions,
): Promise<SpotTripResult> {
  const apiKey = options.apiKey === undefined ? getTfNswApiKey() : options.apiKey;
  if (!apiKey) return fallbackTrip(spot, origin, "Needs TFNSW_API_KEY for live routing.");

  const cache = options.cache ?? tripCache;
  const key = cacheKeyForTrip(origin.lat, origin.lng, spot.lat, spot.lng);
  try {
    const loaded = await cache.load(key, {
      ttlMs: TRIP_CACHE_TTL_MS,
      staleTtlMs: TRIP_CACHE_STALE_MS,
      timeoutMs: 8_000,
      now: options.now,
      fetcher: async (signal) => {
        const url = buildTripPlannerUrl({
          originLat: origin.lat,
          originLng: origin.lng,
          destLat: spot.lat,
          destLng: spot.lng,
          at: options.at,
        });
        if (options.fetchImpl) {
          const res = await options.fetchImpl(url, {
            headers: {
              Authorization: `apikey ${apiKey}`,
              Accept: "application/json",
            },
            signal,
          });
          if (!res.ok) throw new Error(`TfNSW trip HTTP ${res.status}`);
          return res.json();
        }
        return fetchTripJson(url, apiKey, signal);
      },
    });
    const parsed = parseTripPlannerResponse(loaded.value);
    if (!parsed) {
      return fallbackTrip(spot, origin, "No TfNSW itinerary returned.");
    }
    const distanceKm = haversineKm(origin, { lat: spot.lat, lng: spot.lng });
    return {
      spotId: spot.id,
      source: "tfnsw",
      trip: parsed,
      fallbackMinutes: parsed.durationMinutes,
      distanceKm: Math.round(distanceKm * 10) / 10,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "TfNSW trip unavailable";
    return fallbackTrip(spot, origin, message);
  }
}

export async function planTripsFromOrigin(
  options: PlanTripsOptions,
): Promise<SpotTripsPayload> {
  const origin = { lat: options.lat, lng: options.lng };
  const spots = options.spots ?? SUNSET_SPOTS;
  const apiKey = options.apiKey === undefined ? getTfNswApiKey() : options.apiKey;
  const trips = await mapPool(spots, TRIP_FETCH_CONCURRENCY, (spot) =>
    planTripToSpot(origin, spot, { ...options, apiKey }),
  );
  const liveCount = trips.filter((trip) => trip.source === "tfnsw").length;
  return {
    origin,
    keyed: Boolean(apiKey),
    source: liveCount > 0 ? "tfnsw" : "estimate",
    trips,
    updatedAt: options.now ?? Date.now(),
  };
}

export function parseOriginQuery(
  latRaw: string | null,
  lngRaw: string | null,
): { lat: number; lng: number } | null {
  const lat = latRaw == null ? NaN : Number(latRaw);
  const lng = lngRaw == null ? NaN : Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
