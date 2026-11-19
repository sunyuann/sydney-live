import { buildDemoSnapshot } from "./demoSimulator";
import {
  fetchTfNswFeed,
  getTfNswApiKey,
  parseGtfsRtVehicles,
  TFNSW_FEEDS,
} from "./tfnsw";
import type {
  TransitSnapshot,
  TransitSourceReport,
  Vehicle,
} from "./types";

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

  const vehicles: Vehicle[] = [];
  const sources: TransitSourceReport[] = [];

  await Promise.all(
    TFNSW_FEEDS.map(async (feed) => {
      try {
        const buf = await fetchTfNswFeed(feed.path, apiKey);
        const parsed = await parseGtfsRtVehicles(buf, feed.mode, feed.id);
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

  // If every live source failed, fall back to demo so the map still moves
  const anyOk = sources.some((s) => s.status === "ok");
  if (!anyOk) {
    const demo = buildDemoSnapshot(at);
    return {
      ...demo,
      mode: "demo",
      sources: [
        ...sources,
        ...demo.sources.map((s) => ({
          ...s,
          error: "Live feeds down — demo fallback",
        })),
      ],
      networkHealth: "degraded",
    };
  }

  const health = overallHealth(sources, false);
  const anyError = sources.some((s) => s.status === "error");

  return {
    at,
    mode: anyError ? "mixed" : "live",
    vehicles,
    sources,
    networkHealth: health,
  };
}
