import { parseAemoTables, parseNumber } from "./csv";

export interface DispatchIsNsw {
  settlementDate: string;
  demandMw: number;
  rrp: number;
  netInterchangeMw: number;
  ssSolarMw: number | null;
  ssWindMw: number | null;
  bduLoadMw: number | null;
  bduGenMw: number | null;
}

function interventionRank(value: string | undefined): number {
  return value === "0" || value === "" || value == null ? 0 : 1;
}

/** Latest NSW1 DispatchIS price + regional summary. Prefers INTERVENTION=0. */
export function parseDispatchIsNsw(csv: string): DispatchIsNsw | null {
  const rows = parseAemoTables(csv);
  let price: Record<string, string> | null = null;
  let summary: Record<string, string> | null = null;

  for (const row of rows) {
    if (row.fields.REGIONID !== "NSW1") continue;
    if (row.table === "PRICE") {
      if (
        !price ||
        interventionRank(row.fields.INTERVENTION) <=
          interventionRank(price.INTERVENTION)
      ) {
        price = row.fields;
      }
    }
    if (row.table === "REGIONSUM") {
      if (
        !summary ||
        interventionRank(row.fields.INTERVENTION) <=
          interventionRank(summary.INTERVENTION)
      ) {
        summary = row.fields;
      }
    }
  }

  if (!price || !summary) return null;
  const demandMw = parseNumber(summary.TOTALDEMAND);
  const rrp = parseNumber(price.RRP);
  const netInterchangeMw = parseNumber(summary.NETINTERCHANGE);
  if (demandMw == null || rrp == null || netInterchangeMw == null) return null;

  return {
    settlementDate: summary.SETTLEMENTDATE || price.SETTLEMENTDATE || "",
    demandMw,
    rrp,
    netInterchangeMw,
    ssSolarMw: parseNumber(summary.SS_SOLAR_CLEAREDMW),
    ssWindMw: parseNumber(summary.SS_WIND_CLEAREDMW),
    bduLoadMw: parseNumber(summary.BDU_CLEAREDMW_LOAD),
    bduGenMw: parseNumber(summary.BDU_CLEAREDMW_GEN),
  };
}
