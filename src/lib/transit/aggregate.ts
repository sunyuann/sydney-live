import { TtlCache } from "@/lib/cache";
import { inSydneyBbox } from "@/lib/sydney";
import { buildDemoSnapshot } from "./demoSimulator";
import {
  fetchTfNswAlerts,
  fetchTfNswFeed,
  getTfNswApiKey,
  parseGtfsRtAlerts,
  parseGtfsRtVehicles,
  TFNSW_FEEDS,
} from "./tfnsw";
import type {
  TransitAlert,
  TransitSnapshot,
  TransitSourceReport,
  Vehicle,
} from "./types";

const LIVE_TTL_MS = 15_000;
const liveCache = new TtlCache<TransitSnapshot>(LIVE_TTL_MS);

function overallHealth(
  sources: TransitSourceReport[],
  usingDemo: boolean,
): TransitSnapshot["networkHealth"] {
  if (usingDemo) return "demo";
  const live = sources.filter((s) => s.status !== "demo");
  if (live.length === 0) return "offline";
  const ok = live.filter((s) => s.status === "ok").length;
  const err = live.filter((s) => s.status === "error").length;
  if (ok === 0) return "offline";
  if (err > 0 || ok < live.length) return "degraded";
  return "healthy";
}

function clipToSydney(vehicles: Vehicle[]): Vehicle[] {
  return vehicles.filter((v) => inSydneyBbox(v.lng, v.lat));
}

/**
 * Aggregate transit sources. Each feed is isolated — one failure
 * must not kill the others. Falls back to demo when no API key.
 */
export async function getTransitSnapshot(): Promise<TransitSnapshot> {
  const apiKey = getTfNswApiKey();
  const at = Date.now();

  if (!apiKey) {
    return buildDemoSnapshot(at);
  }

  const cached = liveCache.get(at);
  if (cached) return cached;

  const vehicles: Vehicle[] = [];
  const sources: TransitSourceReport[] = [];
  let alerts: TransitAlert[] = [];

  await Promise.all(
    TFNSW_FEEDS.map(async (feed) => {
      try {
        const { buffer } = await fetchTfNswFeed(feed, apiKey);
        const parsed = clipToSydney(
          await parseGtfsRtVehicles(buffer, feed.mode, feed.id),
        );
        vehicles.push(...parsed);
        sources.push({
          id: feed.id,
          mode: feed.mode,
          status: parsed.length > 0 ? "ok" : "degraded",
          vehicleCount: parsed.length,
          updatedAt: at,
          error: parsed.length === 0 ? "Empty feed" : undefined,
        });
      } catch (err) {
        sources.push({
          id: feed.id,
          mode: feed.mode,
          status: "error",
          vehicleCount: 0,
          updatedAt: at,
          error: err instanceof Error ? err.message : "Fetch failed",
        });
      }
    }),
  );

  try {
    const alertBuf = await fetchTfNswAlerts(apiKey);
    alerts = await parseGtfsRtAlerts(alertBuf);
  } catch {
    alerts = [];
  }

  // If every live source failed, fall back to demo so the map still moves
  const anyOk = sources.some((s) => s.status === "ok");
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

  const health = overallHealth(sources, false);
  const anyError = sources.some((s) => s.status === "error");

  const snap: TransitSnapshot = {
    at,
    mode: anyError ? "mixed" : "live",
    vehicles: deduped,
    sources,
    alerts,
    keyed: true,
    networkHealth: health,
  };
  return liveCache.set(snap, at);
}
