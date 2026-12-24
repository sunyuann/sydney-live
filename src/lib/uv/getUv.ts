import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { parseArpansaSydney, uvCategory, type UvCategory } from "./parse";

const UV_URL = "https://uvdata.arpansa.gov.au/xml/uvvalues.xml";
const TTL_MS = 10 * 60_000;

export interface UvSnapshot {
  source: "live" | "unavailable";
  site: string;
  index: number | null;
  category: UvCategory | null;
  date: string | null;
  time: string | null;
  utcdatetime: string | null;
  status: string | null;
  attribution: string;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

function unavailable(reason: string, stale = false): UvSnapshot {
  return {
    source: "unavailable",
    site: "Sydney",
    index: null,
    category: null,
    date: null,
    time: null,
    utcdatetime: null,
    status: null,
    attribution: "UV observations courtesy of ARPANSA",
    stale,
    reason,
    updatedAt: Date.now(),
  };
}

export async function getUvSnapshot(): Promise<UvSnapshot> {
  try {
    const loaded = await serverCache.load("uv:sydney", {
      ttlMs: TTL_MS,
      staleTtlMs: 40 * 60_000,
      timeoutMs: 7_000,
      fetcher: async (signal) => {
        const res = await fetchWithTimeout(
          UV_URL,
          { headers: { Accept: "application/xml,text/xml,*/*" } },
          7_000,
          signal,
        );
        if (!res.ok) throw new Error(`ARPANSA UV HTTP ${res.status}`);
        const xml = await res.text();
        const reading = parseArpansaSydney(xml);
        if (!reading) throw new Error("ARPANSA XML missing Sydney");
        const snap: UvSnapshot = {
          source: "live",
          site: reading.site,
          index: reading.index,
          category: uvCategory(reading.index),
          date: reading.date,
          time: reading.time,
          utcdatetime: reading.utcdatetime,
          status: reading.status,
          attribution: "UV observations courtesy of ARPANSA",
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return unavailable(
      err instanceof Error ? err.message : "ARPANSA UV unavailable",
    );
  }
}
