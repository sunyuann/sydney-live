import { parseAemoTables, parseNumber } from "./csv";

export interface ScadaSnapshot {
  settlementDate: string;
  mwByDuid: Map<string, number>;
}

export function parseDispatchScada(csv: string): ScadaSnapshot | null {
  const rows = parseAemoTables(csv);
  const mwByDuid = new Map<string, number>();
  let settlementDate = "";
  for (const row of rows) {
    if (row.table !== "UNIT_SCADA") continue;
    const duid = (row.fields.DUID ?? "").trim();
    const mw = parseNumber(row.fields.SCADAVALUE);
    if (!duid || mw == null) continue;
    mwByDuid.set(duid, mw);
    if (!settlementDate && row.fields.SETTLEMENTDATE) {
      settlementDate = row.fields.SETTLEMENTDATE;
    }
  }
  if (mwByDuid.size === 0) return null;
  return { settlementDate, mwByDuid };
}
