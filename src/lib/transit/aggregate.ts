import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { inSydneyBbox } from "@/lib/sydney";
import { buildDemoSnapshot } from "./demoSimulator";
import { applyTripUpdates, getDelaySnapshot } from "./delays";
import { attachCachedStopNames } from "./stopLookup";
import { enrichVehicleKinematics } from "./kinematics";
import {
  fetchTfNswAlerts,
  fetchTfNswFeed,
  getTfNswApiKey,
  parseGtfsRtAlerts,
  parseGtfsRtVehicleFeed,
  TfNswHttpError,
  TFNSW_FEEDS,
  type TfNswFeed,
} from "./tfnsw";
import type {
  TransitAlert,
  TransitSnapshot,
  TransitSourceReport,
  Vehicle,
} from "./types";

const SNAPSHOT_TTL_MS = 8_000;
const SNAPSHOT_STALE_MS = 45_000;
const FEED_STALE_HOLD_MS = 120_000;
const liveCache = new TtlCache<TransitSnapshot>(SNAPSHOT_TTL_MS);

interface FeedCacheEntry {
  vehicles: Vehicle[];
  updatedAt: number;
}

const feedCache = new Map<string, FeedCacheEntry>();
let alertsCache: { alerts: TransitAlert[]; at: number } | null = null;
let refreshInflight: Promise<TransitSnapshot> | null = null;

const FEED_TTL_MS: Record<string, number> = {
  sydneytrains: 12_000,
  nswtrains: 15_000,
  metro: 12_000,
  "lightrail-innerwest": 12_000,
  "lightrail-cbdandsoutheast": 12_000,
  "lightrail-parramatta": 15_000,
  ferries: 18_000,
  buses: 15_000,
};

function overallHealth(
  sources: TransitSourceReport[],
  usingDemo: boolean,
): TransitSnapshot["networkHealth"] {
  if (usingDemo) return "demo";
  const live = sources.filter((s) => s.status !== "demo");
  if (live.length === 0) return "offline";
  const ok = live.filter((s) => s.status === "ok" || s.status === "degraded").length;
  const hardErr = live.filter((s) => s.status === "error").length;
  if (ok === 0) return "offline";
  if (hardErr > 0) return "degraded";
  return "healthy";
}

function clipToSydney(vehicles: Vehicle[]): Vehicle[] {
  return vehicles.filter((v) => inSydneyBbox(v.lng, v.lat));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchFeedWithRetry(
  feed: TfNswFeed,
  apiKey: string,
): Promise<{ buffer: ArrayBuffer; url: string; index: number }> {
  try {
    return await fetchTfNswFeed(feed, apiKey);
  } catch (err) {
    const status = err instanceof TfNswHttpError ? err.status : 0;
    if (status !== 429 && status !== 503) throw err;
    await sleep(350 + Math.round(Math.random() * 250));
    return fetchTfNswFeed(feed, apiKey);
  }
}

async function loadFeed(
  feed: TfNswFeed,
  apiKey: string,
  at: number,
): Promise<{ vehicles: Vehicle[]; report: TransitSourceReport }> {
  const cached = feedCache.get(feed.id);
  const ttl = FEED_TTL_MS[feed.id] ?? 15_000;
  if (cached && at - cached.updatedAt < ttl) {
    return {
      vehicles: cached.vehicles,
      report: {
        id: feed.id,
        mode: feed.mode,
        status: cached.vehicles.length > 0 ? "ok" : "degraded",
        vehicleCount: cached.vehicles.length,
        updatedAt: cached.updatedAt,
      },
    };
  }

  try {
    let fetched = await fetchFeedWithRetry(feed, apiKey);
    let decoded = await parseGtfsRtVehicleFeed(
      fetched.buffer,
      feed.mode,
      feed.id,
    );
    let parsed = clipToSydney(decoded.vehicles);

    // A 200 with zero usable vehicles can still be an upstream blip; try the
    // next documented URL (CSELR combined realtime, v1 siblings, etc.).
    if (parsed.length === 0 && fetched.index < feed.urls.length - 1) {
      try {
        const fallback = await fetchTfNswFeed(feed, apiKey, {
          startAt: fetched.index + 1,
        });
        const fallbackDecoded = await parseGtfsRtVehicleFeed(
          fallback.buffer,
          feed.mode,
          feed.id,
        );
        const fallbackParsed = clipToSydney(fallbackDecoded.vehicles);
        if (fallbackParsed.length > 0) {
          fetched = fallback;
          decoded = fallbackDecoded;
          parsed = fallbackParsed;
        }
      } catch {
        /* keep the empty primary snapshot and report it */
      }
    }

    feedCache.set(feed.id, { vehicles: parsed, updatedAt: at });
    const emptyDetail =
      decoded.entityCount === 0
        ? "Empty feed"
        : decoded.vehicleEntityCount === 0
          ? `Empty feed (${decoded.entityCount} non-vehicle entities)`
          : `Empty feed (${decoded.vehicleEntityCount} vehicles, ${decoded.skippedNoPosition} without a usable fix)`;
    return {
      vehicles: parsed,
      report: {
        id: feed.id,
        mode: feed.mode,
        status: parsed.length > 0 ? "ok" : "degraded",
        vehicleCount: parsed.length,
        updatedAt: at,
        error: parsed.length === 0 ? emptyDetail : undefined,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Fetch failed";
    if (cached && at - cached.updatedAt < FEED_STALE_HOLD_MS) {
      return {
        vehicles: cached.vehicles,
        report: {
          id: feed.id,
          mode: feed.mode,
          status: "degraded",
          vehicleCount: cached.vehicles.length,
          updatedAt: cached.updatedAt,
          error: `Holding last good snapshot · ${message}`,
        },
      };
    }
    return {
      vehicles: [],
      report: {
        id: feed.id,
        mode: feed.mode,
        status: "error",
        vehicleCount: 0,
        updatedAt: at,
        error: message,
      },
    };
  }
}

async function refreshLiveSnapshot(apiKey: string): Promise<TransitSnapshot> {
  const at = Date.now();
  const vehicles: Vehicle[] = [];
  const sources: TransitSourceReport[] = [];

  const feedResults = await Promise.all(
    TFNSW_FEEDS.map((feed) => loadFeed(feed, apiKey, at)),
  );
  for (const result of feedResults) {
    vehicles.push(...result.vehicles);
    sources.push(result.report);
  }

  let alerts: TransitAlert[] = alertsCache?.alerts ?? [];
  if (!alertsCache || at - alertsCache.at > 30_000) {
    try {
      const alertBuf = await fetchTfNswAlerts(apiKey);
      alerts = await parseGtfsRtAlerts(alertBuf);
      alertsCache = { alerts, at };
    } catch {
      alerts = alertsCache?.alerts ?? [];
    }
  }

  const anyOk = sources.some(
    (s) => s.status === "ok" || (s.status === "degraded" && s.vehicleCount > 0),
  );
  if (!anyOk) {
    const demo = buildDemoSnapshot(at);
    const snap: TransitSnapshot = {
      ...demo,
      mode: "demo",
      keyed: true,
      sources: [
        ...sources,
        ...demo.sources.map((s) => ({
          ...s,
          error: "Live feeds down — demo fallback",
        })),
      ],
      networkHealth: "degraded",
    };
    return liveCache.set(snap, at);
  }

  const seen = new Set<string>();
  const deduped: Vehicle[] = [];
  for (const v of vehicles) {
    const entityId = v.id.includes(":")
      ? v.id.slice(v.id.indexOf(":") + 1)
      : v.id;
    const key = `${v.mode}:${entityId}:${v.lat.toFixed(5)}:${v.lng.toFixed(5)}`;
    if (seen.has(v.id) || seen.has(key)) continue;
    seen.add(v.id);
    seen.add(key);
    deduped.push(v);
  }

  let enriched = enrichVehicleKinematics(deduped);
  try {
    const delays = await getDelaySnapshot();
    if (delays.status === "live") {
      enriched = applyTripUpdates(enriched, delays.updates);
    }
    enriched = attachCachedStopNames(enriched);
  } catch {
    /* keep vehicle positions even if trip updates hiccup */
  }
  const health = overallHealth(sources, false);
  const anySoft = sources.some((s) => s.status === "error" || s.status === "degraded");

  const snap: TransitSnapshot = {
    at,
    mode: anySoft ? "mixed" : "live",
    vehicles: enriched,
    sources,
    alerts,
    keyed: true,
    networkHealth: health,
  };
  return liveCache.set(snap, at);
}

/**
 * Aggregate transit sources. Each feed is isolated — one failure
 * must not kill the others. Falls back to demo when no API key.
 * Stale snapshots return immediately while a refresh runs in the background.
 */
export async function getTransitSnapshot(): Promise<TransitSnapshot> {
  return coalesce("transit:snapshot", loadTransitSnapshot);
}

async function loadTransitSnapshot(): Promise<TransitSnapshot> {
  const apiKey = getTfNswApiKey();
  const at = Date.now();

  if (!apiKey) {
    return buildDemoSnapshot(at);
  }

  const fresh = liveCache.get(at);
  if (fresh) return fresh;

  const stale = liveCache.peek();
  if (stale && at - stale.storedAt < SNAPSHOT_STALE_MS) {
    if (!refreshInflight) {
      refreshInflight = refreshLiveSnapshot(apiKey).finally(() => {
        refreshInflight = null;
      });
    }
    return stale.value;
  }

  if (!refreshInflight) {
    refreshInflight = refreshLiveSnapshot(apiKey).finally(() => {
      refreshInflight = null;
    });
  }
  return refreshInflight;
}
