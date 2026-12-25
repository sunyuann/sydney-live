import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { readBoundedText } from "@/lib/bytes";
import { BOM_STATIONS } from "./catalog";
import {
  parseBomStationJson,
  unavailableStation,
  type StationObservation,
} from "./parse";

const TTL_MS = 10 * 60_000;
const UA = "sydney-live/1.0 (weather observations; educational)";
const JSON_MAX = 400_000;

export interface StationsSnapshot {
  source: "live" | "unavailable";
  stations: StationObservation[];
  attribution: string;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

function stationUrl(wmo: string): string {
  return `https://www.bom.gov.au/fwo/IDN60901/IDN60901.${wmo}.json`;
}

async function fetchStation(
  wmo: string,
  signal: AbortSignal,
): Promise<StationObservation> {
  const catalog = BOM_STATIONS.find((station) => station.wmo === wmo)!;
  try {
    const res = await fetchWithTimeout(
      stationUrl(wmo),
      {
        headers: {
          Accept: "application/json",
          "User-Agent": UA,
        },
      },
      8_000,
      signal,
    );
    if (!res.ok) throw new Error(`BoM ${wmo} HTTP ${res.status}`);
    const text = await readBoundedText(res, JSON_MAX);
    const json = JSON.parse(text) as unknown;
    return parseBomStationJson(json, wmo);
  } catch (err) {
    return unavailableStation(
      catalog,
      err instanceof Error ? err.message : "BoM station unavailable",
    );
  }
}

export async function getStationsSnapshot(): Promise<StationsSnapshot> {
  try {
    const loaded = await serverCache.load("stations:bom-sydney", {
      ttlMs: TTL_MS,
      staleTtlMs: 40 * 60_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const stations = await Promise.all(
          BOM_STATIONS.map((station) => fetchStation(station.wmo, signal)),
        );
        const liveCount = stations.filter((station) => station.source === "live")
          .length;
        if (liveCount === 0) {
          throw new Error("BoM station observations unavailable");
        }
        const snap: StationsSnapshot = {
          source: "live",
          stations,
          attribution: "Data © BoM",
          reason:
            liveCount < stations.length ? "Partial BoM station coverage" : undefined,
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      source: "unavailable",
      stations: BOM_STATIONS.map((station) =>
        unavailableStation(station, "BoM stations unavailable"),
      ),
      attribution: "Data © BoM",
      reason: err instanceof Error ? err.message : "BoM stations unavailable",
      updatedAt: Date.now(),
    };
  }
}
