import { fetchWithTimeout, serverCache } from "@/lib/serverCache";
import { readBoundedBytes, readBoundedText } from "@/lib/bytes";
import { unzipFirstFile } from "@/lib/zip";
import { formatSydneyClock, parseNemTimestamp } from "@/lib/nemTime";
import { parseDispatchIsNsw, type DispatchIsNsw } from "./dispatchIs";
import { parseDispatchScada } from "./scada";
import { parseRegistrationXlsx } from "./xlsx";
import {
  aggregateNswFuelMix,
  fuelMixFromDispatchIs,
  type DuidFuel,
  type FuelMix,
} from "./fuel";
import { latestNemwebZip, resolveNemwebUrl } from "./listing";
import {
  interchangeFlow,
  unavailableGrid,
  type GridSnapshot,
} from "./types";

const DISPATCH_DIR = "https://nemweb.com.au/Reports/Current/DispatchIS_Reports/";
const SCADA_DIR = "https://nemweb.com.au/Reports/Current/Dispatch_SCADA/";
const REGISTRY_URL =
  "https://www.aemo.com.au/-/media/files/electricity/nem/participant_information/nem-registration-and-exemption-list.xlsx";

const GRID_TTL_MS = 5 * 60_000;
const REGISTRY_TTL_MS = 7 * 24 * 60 * 60_000;
const UA = "sydney-live/1.0 (grid observations; educational)";
const HTML_MAX = 400_000;
const ZIP_MAX = 1_500_000;
const XLSX_MAX = 1_500_000;
const CSV_MAX = 2_000_000;

const FETCH_HEADERS = {
  Accept: "*/*",
  "User-Agent": UA,
};

async function fetchLatestCsv(
  dirUrl: string,
  prefix: string,
  signal: AbortSignal,
): Promise<string> {
  const listing = await fetchWithTimeout(
    dirUrl,
    { headers: FETCH_HEADERS },
    8_000,
    signal,
  );
  if (!listing.ok) throw new Error(`NEMWeb listing HTTP ${listing.status}`);
  const html = await readBoundedText(listing, HTML_MAX);
  const href = latestNemwebZip(html, prefix);
  if (!href) throw new Error(`No ${prefix} zip in NEMWeb listing`);
  const zipRes = await fetchWithTimeout(
    resolveNemwebUrl(href),
    { headers: FETCH_HEADERS },
    8_000,
    signal,
  );
  if (!zipRes.ok) throw new Error(`NEMWeb zip HTTP ${zipRes.status}`);
  const zip = await readBoundedBytes(zipRes, ZIP_MAX);
  const file = unzipFirstFile(zip, CSV_MAX);
  return file.data.toString("utf8");
}

async function loadRegistry(): Promise<Map<string, DuidFuel> | null> {
  try {
    const loaded = await serverCache.load("grid:aemo-registry", {
      ttlMs: REGISTRY_TTL_MS,
      staleTtlMs: 21 * 24 * 60 * 60_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const res = await fetchWithTimeout(
          REGISTRY_URL,
          { headers: FETCH_HEADERS },
          8_000,
          signal,
        );
        if (!res.ok) throw new Error(`AEMO registry HTTP ${res.status}`);
        const xlsx = await readBoundedBytes(res, XLSX_MAX);
        return parseRegistrationXlsx(xlsx);
      },
    });
    return loaded.value;
  } catch {
    return serverCache.peek<Map<string, DuidFuel>>("grid:aemo-registry")?.value ?? null;
  }
}

function mixFor(
  dispatch: DispatchIsNsw,
  scadaCsv: string | null,
  registry: Map<string, DuidFuel> | null,
): FuelMix {
  if (scadaCsv && registry) {
    const scada = parseDispatchScada(scadaCsv);
    if (scada) {
      const mix = aggregateNswFuelMix(scada.mwByDuid, registry);
      if (mix) return mix;
    }
  }
  return fuelMixFromDispatchIs(dispatch);
}

export async function getGridSnapshot(): Promise<GridSnapshot> {
  try {
    const loaded = await serverCache.load("grid:nsw1", {
      ttlMs: GRID_TTL_MS,
      staleTtlMs: 20 * 60_000,
      timeoutMs: 8_000,
      fetcher: async (signal) => {
        const [dispatchCsv, scadaCsv, registry] = await Promise.all([
          fetchLatestCsv(DISPATCH_DIR, "PUBLIC_DISPATCHIS_", signal),
          fetchLatestCsv(SCADA_DIR, "PUBLIC_DISPATCHSCADA_", signal).catch(
            () => null,
          ),
          loadRegistry(),
        ]);
        const dispatch = parseDispatchIsNsw(dispatchCsv);
        if (!dispatch) throw new Error("DispatchIS NSW1 rows missing");
        const settlementAt = parseNemTimestamp(dispatch.settlementDate);
        const flow = interchangeFlow(dispatch.netInterchangeMw);
        const snap: GridSnapshot = {
          source: "live",
          region: "NSW1",
          demandMw: dispatch.demandMw,
          rrp: dispatch.rrp,
          netInterchangeMw: dispatch.netInterchangeMw,
          interchange: flow.interchange,
          interchangeMw: flow.interchangeMw,
          fuelMix: mixFor(dispatch, scadaCsv, registry),
          settlementAt,
          settlementLabel: settlementAt ? formatSydneyClock(settlementAt) : null,
          attribution: "Data © AEMO",
          updatedAt: Date.now(),
        };
        return snap;
      },
    });
    return { ...loaded.value, stale: loaded.stale };
  } catch (err) {
    return unavailableGrid(
      err instanceof Error ? err.message : "AEMO grid unavailable",
    );
  }
}
