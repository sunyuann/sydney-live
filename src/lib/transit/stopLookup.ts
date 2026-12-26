import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { getTfNswApiKey } from "./tfnsw";
import {
  catalogStopName,
  cleanStopName,
  humanStopLabel,
} from "./stopNames";
import type { Vehicle } from "./types";

const STOP_NAME_TTL_MS = 24 * 60 * 60_000;
const STOP_NAME_STALE_MS = 7 * 24 * 60 * 60_000;
const WARM_CONCURRENCY = 3;

interface StopFinderLocation {
  id?: string;
  name?: string;
  disassembledName?: string;
  isBest?: boolean;
  type?: string;
}

interface StopFinderResponse {
  locations?: StopFinderLocation[];
}

const memoryNames = new Map<string, string>();
const inflightWarm = new Set<string>();

export function resetStopNameCache(): void {
  memoryNames.clear();
  inflightWarm.clear();
}

export function rememberStopName(stopId: string, name: string): void {
  const cleaned = cleanStopName(name);
  if (!cleaned) return;
  memoryNames.set(stopId, cleaned);
}

export function peekStopName(stopId: string | null | undefined): string | null {
  const id = stopId?.trim();
  if (!id) return null;
  return memoryNames.get(id) ?? catalogStopName(id);
}

export function parseStopFinderName(
  payload: unknown,
  stopId: string,
): string | null {
  if (!payload || typeof payload !== "object") return null;
  const locations = (payload as StopFinderResponse).locations ?? [];
  const ranked = [...locations].sort((a, b) => Number(b.isBest) - Number(a.isBest));
  for (const location of ranked) {
    const id = String(location.id ?? "").trim();
    const name = cleanStopName(location.disassembledName || location.name);
    if (!name) continue;
    if (!id || id === stopId || id.startsWith(stopId) || stopId.startsWith(id)) {
      return name;
    }
  }
  const fallback = ranked
    .map((location) => cleanStopName(location.disassembledName || location.name))
    .find((name): name is string => Boolean(name));
  return fallback ?? null;
}

export function buildStopFinderUrl(stopId: string): string {
  const url = new URL("https://api.transport.nsw.gov.au/v1/tp/stop_finder");
  url.searchParams.set("outputFormat", "rapidJSON");
  url.searchParams.set("coordOutputFormat", "EPSG:4326");
  url.searchParams.set("type_sf", "any");
  url.searchParams.set("name_sf", stopId);
  url.searchParams.set("TfNSWSF", "true");
  url.searchParams.set("TfNSWSFStopsOnly", "true");
  url.searchParams.set("anyMaxSizeHitList", "5");
  return url.toString();
}

async function fetchStopName(
  stopId: string,
  apiKey: string,
  fetchImpl?: typeof fetch,
): Promise<string | null> {
  const url = buildStopFinderUrl(stopId);
  const res = fetchImpl
    ? await fetchImpl(url, {
        headers: {
          Authorization: `apikey ${apiKey}`,
          Accept: "application/json",
        },
      })
    : await fetchWithTimeout(
        url,
        {
          headers: {
            Authorization: `apikey ${apiKey}`,
            Accept: "application/json",
          },
        },
        7_000,
      );
  if (!res.ok) throw new Error(`TfNSW stop_finder HTTP ${res.status}`);
  return parseStopFinderName(await res.json(), stopId);
}

export async function resolveStopName(
  stopId: string,
  options: {
    apiKey?: string | null;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<string | null> {
  const id = stopId.trim();
  if (!id) return null;
  const known = peekStopName(id);
  if (known) return known;

  const apiKey = options.apiKey === undefined ? getTfNswApiKey() : options.apiKey;
  if (!apiKey) return null;

  try {
    const loaded = await serverCache.load(`tfnsw:stop-name:${id}`, {
      ttlMs: STOP_NAME_TTL_MS,
      staleTtlMs: STOP_NAME_STALE_MS,
      timeoutMs: 7_000,
      fetcher: async () => {
        const name = await fetchStopName(id, apiKey, options.fetchImpl);
        return name ?? "";
      },
    });
    const name = cleanStopName(loaded.value);
    if (name) rememberStopName(id, name);
    return name;
  } catch {
    return null;
  }
}

async function mapPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      await worker(items[index]!);
    }
  });
  await Promise.all(runners);
}

export function warmStopNames(stopIds: string[]): void {
  const apiKey = getTfNswApiKey();
  if (!apiKey) return;
  const missing = [...new Set(stopIds.map((id) => id.trim()).filter(Boolean))].filter(
    (id) => !peekStopName(id) && !inflightWarm.has(id),
  );
  if (!missing.length) return;
  for (const id of missing) inflightWarm.add(id);
  void mapPool(missing, WARM_CONCURRENCY, async (id) => {
    try {
      await resolveStopName(id, { apiKey });
    } finally {
      inflightWarm.delete(id);
    }
  });
}

/** Attach catalog/cache names only — never block `/api/transit` on stop_finder. */
export function attachCachedStopNames(vehicles: Vehicle[]): Vehicle[] {
  const missing: string[] = [];
  const next = vehicles.map((vehicle) => {
    const name = humanStopLabel(vehicle.nextStopName, vehicle.nextStopId) ??
      peekStopName(vehicle.nextStopId);
    if (!name && vehicle.nextStopId) missing.push(vehicle.nextStopId);
    return name ? { ...vehicle, nextStopName: name } : { ...vehicle, nextStopName: null };
  });
  if (missing.length) warmStopNames(missing);
  return next;
}
