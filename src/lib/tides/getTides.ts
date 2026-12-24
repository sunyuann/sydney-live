import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import {
  parseBomFortDenisonHtml,
  sydneyDateStamp,
  type TideDay,
} from "./parse";

const TTL_MS = 12 * 60 * 60_000;

export interface TideSnapshot {
  source: "live" | "unavailable";
  station: string;
  days: TideDay[];
  attribution: string;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

function bomUrl(date: string): string {
  const url = new URL("https://www.bom.gov.au/australia/tides/print.php");
  url.searchParams.set("aac", "NSW_TP007");
  url.searchParams.set("date", date);
  url.searchParams.set("days", "3");
  url.searchParams.set("region", "NSW");
  url.searchParams.set("type", "tide");
  url.searchParams.set("tz", "Australia/Sydney");
  return url.toString();
}

export async function getTideSnapshot(): Promise<TideSnapshot> {
  const date = sydneyDateStamp();
  try {
    const loaded = await serverCache.load(`tides:fort-denison:${date}`, {
      ttlMs: TTL_MS,
      staleTtlMs: 36 * 60 * 60_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const res = await fetchWithTimeout(
          bomUrl(date),
          {
            headers: {
              Accept: "text/html",
              "User-Agent": "sydney-live/1.0 (tide predictions; educational)",
            },
          },
          8_000,
          signal,
        );
        if (!res.ok) throw new Error(`BoM tides HTTP ${res.status}`);
        const html = await res.text();
        const days = parseBomFortDenisonHtml(html).slice(0, 2);
        if (days.length === 0) throw new Error("BoM tides format changed");
        const snap: TideSnapshot = {
          source: "live",
          station: "Sydney (Fort Denison)",
          days,
          attribution: "Tide predictions © Bureau of Meteorology",
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      source: "unavailable",
      station: "Sydney (Fort Denison)",
      days: [],
      attribution: "Tide predictions © Bureau of Meteorology",
      reason: err instanceof Error ? err.message : "BoM tides unavailable",
      updatedAt: Date.now(),
    };
  }
}
