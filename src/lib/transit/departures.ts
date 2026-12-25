import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { SYDNEY_HUBS, type TransitHub } from "@/lib/hubs";
import { getTfNswApiKey } from "./tfnsw";

export interface DepartureRow {
  line: string;
  destination: string;
  plannedAt: string | null;
  estimatedAt: string | null;
  delaySec: number | null;
  platform: string | null;
  mode: string | null;
}

export interface DepartureBoard {
  status: "live" | "unavailable";
  keyed: boolean;
  hub: TransitHub | null;
  departures: DepartureRow[];
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

interface RapidDeparture {
  transportation?: {
    number?: string;
    name?: string;
    disassembledName?: string;
    destination?: { name?: string };
    product?: { class?: number; name?: string };
  };
  location?: {
    name?: string;
    disassembledName?: string;
    platform?: string;
    platformName?: string;
    properties?: { platform?: string; platformName?: string };
  };
  stop?: { name?: string; platform?: string; platformName?: string };
  departureTimePlanned?: string;
  departureTimeEstimated?: string;
}

export function platformFromDeparture(event: RapidDeparture): string | null {
  const raw =
    event.location?.properties?.platformName ||
    event.location?.platformName ||
    event.location?.properties?.platform ||
    event.location?.platform ||
    event.stop?.platformName ||
    event.stop?.platform ||
    null;
  const text = raw?.trim();
  return text ? text : null;
}

function delayFromTimes(planned?: string, estimated?: string): number | null {
  if (!planned || !estimated) return null;
  const a = Date.parse(planned);
  const b = Date.parse(estimated);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 1000);
}

/** TfNSW Trip Planner `transportation.product.class` values. */
export function modeFromClass(cls: number | undefined): string | null {
  if (cls == null) return null;
  if (cls === 1) return "train";
  if (cls === 2) return "metro";
  if (cls === 4) return "light_rail";
  if (cls === 5 || cls === 7 || cls === 11) return "bus";
  if (cls === 9) return "ferry";
  return null;
}

export function findHub(idOrName: string | null): TransitHub | null {
  if (!idOrName) return null;
  const needle = idOrName.trim().toLowerCase();
  return (
    SYDNEY_HUBS.find((hub) => hub.id === needle || hub.name.toLowerCase() === needle) ??
    null
  );
}

export async function getDepartureBoard(
  hubId: string,
): Promise<DepartureBoard> {
  const hub = findHub(hubId);
  const apiKey = getTfNswApiKey();
  if (!hub) {
    return {
      status: "unavailable",
      keyed: Boolean(apiKey),
      hub: null,
      departures: [],
      reason: "Unknown hub",
      updatedAt: Date.now(),
    };
  }
  if (!apiKey) {
    return {
      status: "unavailable",
      keyed: false,
      hub,
      departures: [],
      reason: "Needs TFNSW_API_KEY for live departures.",
      updatedAt: Date.now(),
    };
  }

  try {
    const loaded = await serverCache.load(`tfnsw:departures:${hub.id}`, {
      ttlMs: 20_000,
      staleTtlMs: 90_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const url = new URL("https://api.transport.nsw.gov.au/v1/tp/departure_mon");
        url.searchParams.set("outputFormat", "rapidJSON");
        url.searchParams.set("coordOutputFormat", "EPSG:4326");
        url.searchParams.set("mode", "direct");
        url.searchParams.set("type_dm", hub.stopId ? "stop" : "coord");
        url.searchParams.set(
          "name_dm",
          hub.stopId ?? `${hub.lng}:${hub.lat}:EPSG:4326`,
        );
        url.searchParams.set("depArrMacro", "dep");
        url.searchParams.set("TfNSWDM", "true");
        url.searchParams.set("version", "10.2.1.42");
        const res = await fetchWithTimeout(
          url.toString(),
          {
            headers: {
              Authorization: `apikey ${apiKey}`,
              Accept: "application/json",
            },
          },
          8_000,
          signal,
        );
        if (!res.ok) throw new Error(`TfNSW departure_mon HTTP ${res.status}`);
        const data = (await res.json()) as { stopEvents?: RapidDeparture[] };
        const departures: DepartureRow[] = (data.stopEvents ?? [])
          .slice(0, 8)
          .map((event) => ({
            line:
              event.transportation?.disassembledName ||
              event.transportation?.number ||
              event.transportation?.name ||
              "Service",
            destination: event.transportation?.destination?.name || "—",
            plannedAt: event.departureTimePlanned ?? null,
            estimatedAt: event.departureTimeEstimated ?? event.departureTimePlanned ?? null,
            delaySec: delayFromTimes(
              event.departureTimePlanned,
              event.departureTimeEstimated,
            ),
            platform: platformFromDeparture(event),
            mode: modeFromClass(event.transportation?.product?.class),
          }));
        const board: DepartureBoard = {
          status: "live",
          keyed: true,
          hub,
          departures,
          updatedAt: Date.now(),
        };
        return board;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return {
      status: "unavailable",
      keyed: true,
      hub,
      departures: [],
      reason: err instanceof Error ? err.message : "Departures unavailable",
      updatedAt: Date.now(),
    };
  }
}
