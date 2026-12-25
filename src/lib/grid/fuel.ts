import { clampFuelMw } from "./clamp";

export const FUEL_BUCKETS = [
  "coal",
  "wind",
  "solar",
  "hydro",
  "gas",
  "battery",
  "other",
] as const;

export type FuelBucket = (typeof FUEL_BUCKETS)[number];

export const FUEL_LABEL: Record<FuelBucket, string> = {
  coal: "Coal",
  wind: "Wind",
  solar: "Solar",
  hydro: "Hydro",
  gas: "Gas",
  battery: "Battery",
  other: "Other",
};

export interface DuidFuel {
  duid: string;
  region: string;
  primary: string;
  descriptor: string;
}

export interface FuelMixBucket {
  id: FuelBucket;
  label: string;
  mw: number;
  share: number;
}

export interface FuelMix {
  source: "scada" | "dispatchis";
  buckets: FuelMixBucket[];
  batteryMw: number;
  generationMw: number;
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

export function bucketFuel(primary: string, descriptor: string): FuelBucket {
  const p = norm(primary);
  const d = norm(descriptor);
  if (p.includes("battery") || (d === "grid" && p.includes("storage"))) {
    return "battery";
  }
  if (p.includes("solar") || d === "solar") return "solar";
  if (p.includes("wind") || d === "wind") return "wind";
  if (p.includes("hydro") || d === "water") return "hydro";
  if (d.includes("black coal") || d === "coal" || p === "coal") return "coal";
  if (
    d.includes("natural gas") ||
    d.includes("natrual gas") ||
    d.includes("coal seam methane") ||
    d.includes("waste coal mine gas")
  ) {
    return "gas";
  }
  if (p === "fossil" && d.includes("gas")) return "gas";
  return "other";
}

function emptyMw(): Record<FuelBucket, number> {
  return {
    coal: 0,
    wind: 0,
    solar: 0,
    hydro: 0,
    gas: 0,
    battery: 0,
    other: 0,
  };
}

function toMix(
  mw: Record<FuelBucket, number>,
  source: FuelMix["source"],
): FuelMix {
  const generationMw = FUEL_BUCKETS.reduce((sum, id) => {
    if (id === "battery") return sum + Math.max(0, mw.battery);
    return sum + Math.max(0, mw[id]);
  }, 0);
  const buckets = FUEL_BUCKETS.map((id) => {
    const value = clampFuelMw(mw[id], id === "battery");
    return {
      id,
      label: FUEL_LABEL[id],
      mw: value,
      share: generationMw > 0 ? Math.max(0, id === "battery" ? value : value) / generationMw : 0,
    };
  });
  return { source, buckets, batteryMw: mw.battery, generationMw };
}

export function aggregateNswFuelMix(
  mwByDuid: Map<string, number>,
  registry: Map<string, DuidFuel>,
): FuelMix | null {
  const mw = emptyMw();
  let matched = 0;
  for (const [duid, value] of mwByDuid) {
    const meta = registry.get(duid);
    if (!meta || meta.region !== "NSW1") continue;
    if (!Number.isFinite(value)) continue;
    const bucket = bucketFuel(meta.primary, meta.descriptor);
    mw[bucket] += bucket === "battery" ? value : clampFuelMw(value);
    matched += 1;
  }
  if (matched === 0) return null;
  for (const id of FUEL_BUCKETS) {
    mw[id] = clampFuelMw(mw[id], id === "battery");
  }
  return toMix(mw, "scada");
}

export function fuelMixFromDispatchIs(input: {
  ssSolarMw: number | null;
  ssWindMw: number | null;
  bduLoadMw: number | null;
  bduGenMw: number | null;
  demandMw: number;
  netInterchangeMw: number;
}): FuelMix {
  const mw = emptyMw();
  mw.solar = clampFuelMw(input.ssSolarMw ?? 0);
  mw.wind = clampFuelMw(input.ssWindMw ?? 0);
  const gen = Math.max(0, input.bduGenMw ?? 0);
  const load = Math.max(0, input.bduLoadMw ?? 0);
  mw.battery = gen - load;
  const accounted =
    mw.solar + mw.wind + Math.max(0, mw.battery);
  const impliedGen = Math.max(0, input.demandMw - input.netInterchangeMw);
  mw.other = Math.max(0, impliedGen - accounted);
  return toMix(mw, "dispatchis");
}
