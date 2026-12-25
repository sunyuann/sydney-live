import type { FuelMix } from "./fuel";

export interface GridSnapshot {
  source: "live" | "unavailable";
  region: "NSW1";
  demandMw: number | null;
  rrp: number | null;
  netInterchangeMw: number | null;
  interchange: "import" | "export" | "flat" | null;
  interchangeMw: number | null;
  fuelMix: FuelMix | null;
  settlementAt: number | null;
  settlementLabel: string | null;
  attribution: string;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

export function unavailableGrid(reason: string, stale = false): GridSnapshot {
  return {
    source: "unavailable",
    region: "NSW1",
    demandMw: null,
    rrp: null,
    netInterchangeMw: null,
    interchange: null,
    interchangeMw: null,
    fuelMix: null,
    settlementAt: null,
    settlementLabel: null,
    attribution: "Data © AEMO",
    stale,
    reason,
    updatedAt: Date.now(),
  };
}

export function interchangeFlow(netInterchangeMw: number): {
  interchange: "import" | "export" | "flat";
  interchangeMw: number;
} {
  if (Math.abs(netInterchangeMw) < 0.5) {
    return { interchange: "flat", interchangeMw: 0 };
  }
  if (netInterchangeMw < 0) {
    return { interchange: "import", interchangeMw: Math.abs(netInterchangeMw) };
  }
  return { interchange: "export", interchangeMw: netInterchangeMw };
}
