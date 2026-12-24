import { TtlCache } from "@/lib/cache";
import { coalesce } from "@/lib/serverCache";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";
import {
  interleaveAlertsByMode,
  parseModeAlerts,
  type AlertMode,
  type AlertsSnapshot,
} from "./normalize";

const cache = new TtlCache<AlertsSnapshot>(45_000);
const MODES: AlertMode[] = ["sydneytrains", "metro", "ferries", "lightrail"];

async function fetchAlerts(mode: AlertMode, apiKey: string): Promise<ArrayBuffer> {
  const urls = [
    `https://api.transport.nsw.gov.au/v2/gtfs/alerts/${mode}`,
    `https://api.transport.nsw.gov.au/v1/gtfs/alerts/${mode}`,
  ];
  let last = "alerts unavailable";
  for (const url of urls) {
    const res = await fetch(url, {
      headers: {
        Authorization: `apikey ${apiKey}`,
        Accept: "application/x-google-protobuf",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) return res.arrayBuffer();
    last = `TfNSW ${mode} alerts HTTP ${res.status}`;
    if (res.status !== 400 && res.status !== 404) break;
  }
  throw new Error(last);
}

export async function getAlertsSnapshot(): Promise<AlertsSnapshot> {
  return coalesce("alerts:tfnsw", loadAlertsSnapshot);
}

async function loadAlertsSnapshot(): Promise<AlertsSnapshot> {
  const apiKey = getTfNswApiKey();
  if (!apiKey) {
    return {
      source: "unavailable",
      keyed: false,
      updatedAt: Date.now(),
      alerts: [],
      reason: "Needs TFNSW_API_KEY for live service alerts.",
    };
  }
  const hit = cache.get();
  if (hit) return hit;
  try {
    const batches = await Promise.all(
      MODES.map(async (mode) => {
        try {
          return parseModeAlerts(await fetchAlerts(mode, apiKey), mode);
        } catch {
          return [];
        }
      }),
    );
    const alerts = interleaveAlertsByMode(batches.flat());
    return cache.set({
      source: alerts.length || batches.some((b) => b.length === 0) ? "live" : "live",
      keyed: true,
      updatedAt: Date.now(),
      alerts,
    });
  } catch (err) {
    const stale = cache.peek();
    if (stale) {
      return {
        ...stale.value,
        reason: "Alerts delayed — holding the last live set.",
      };
    }
    return {
      source: "unavailable",
      keyed: true,
      updatedAt: Date.now(),
      alerts: [],
      reason: err instanceof Error ? err.message : "Service alerts unavailable.",
    };
  }
}
