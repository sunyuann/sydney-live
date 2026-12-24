import type { TransitMode } from "./types";

/** TfNSW GTFS route-id prefixes → public line ids. */
export const ROUTE_PREFIX_LINE: Record<string, string> = {
  NSN: "T1",
  NTH: "T1",
  WST: "T1",
  T1: "T1",
  IW: "T2",
  T2: "T2",
  T3: "T3",
  BKS: "T3",
  LIV: "T3",
  ILL: "T4",
  T4: "T4",
  T5: "T5",
  CBL: "T5",
  OL: "T7",
  OLY: "T7",
  T7: "T7",
  APS: "T8",
  AER: "T8",
  MAC: "T8",
  T8: "T8",
  NRT: "T9",
  T9: "T9",
  CCN: "CCN",
  BMT: "BMT",
  SCO: "SCO",
  SHL: "SHL",
  HUN: "HUN",
  SMNW: "M1",
  MET: "M1",
  M1: "M1",
  L1: "L1",
  IWLR: "L1",
  L2: "L2",
  L3: "L3",
  CSELR: "L2",
  F1: "F1",
  F2: "F2",
  F3: "F3",
  F4: "F4",
  F5: "F5",
  F6: "F6",
  F7: "F7",
  F8: "F8",
  F9: "F9",
};

export const LINE_DISPLAY_NAMES: Record<string, string> = {
  T1: "T1 North Shore",
  T2: "T2 Leppington",
  T3: "T3 Liverpool",
  T4: "T4 Eastern Suburbs",
  T5: "T5 Cumberland",
  T7: "T7 Olympic Park",
  T8: "T8 Airport",
  T9: "T9 Northern",
  CCN: "Central Coast",
  BMT: "Blue Mountains",
  SCO: "South Coast",
  SHL: "Southern Highlands",
  HUN: "Hunter",
  M1: "M1 Metro",
  L1: "L1 Dulwich Hill",
  L2: "L2 Randwick",
  L3: "L3 Kingsford",
  F1: "F1 Manly",
  F2: "F2 Taronga Zoo",
  F3: "F3 Parramatta",
  F4: "F4 Pyrmont",
  F5: "F5 Neutral Bay",
  F6: "F6 Mosman",
  F7: "F7 Eastern Suburbs",
  F8: "F8 Cockatoo Island",
  F9: "F9 Watsons Bay",
};

const STOP_CODE = /^(?:RS)?\d{2,5}[A-Z]?$/i;
const RAW_TRIP = /^\d{3,}$/;

export function routePrefix(route: string): string {
  return route.toUpperCase().split(/[_:\s-]/)[0] ?? "";
}

/** Public line / route id used for colours, corridors, and labels. */
export function canonicalRouteId(route: string, mode: TransitMode): string {
  const raw = route.trim();
  if (!raw || raw === "—") return modeFallback(mode);
  const upper = raw.toUpperCase();

  const tMatch = upper.match(/\bT([1-9])\b/) ?? upper.match(/^T([1-9])/);
  if (tMatch) return `T${tMatch[1]}`;
  const mMatch = upper.match(/\bM([1-9])\b/);
  if (mode === "metro" || mMatch) {
    if (mMatch) return `M${mMatch[1]}`;
    if (mode === "metro") return "M1";
  }
  const lMatch = upper.match(/\bL([1-3])\b/);
  if (lMatch) return `L${lMatch[1]}`;
  const fMatch = upper.match(/\bF([1-9])\b/);
  if (fMatch) return `F${fMatch[1]}`;

  const prefix = routePrefix(upper);
  if (ROUTE_PREFIX_LINE[prefix]) return ROUTE_PREFIX_LINE[prefix]!;

  if (mode === "bus") {
    const short = busShortName(raw);
    if (short) return short;
  }
  if (mode === "ferry" && /^F/i.test(prefix)) return prefix;
  if (mode === "light_rail") return "L2";
  if (mode === "train") return "T1";
  return raw;
}

function busShortName(route: string): string | null {
  const parts = route.toUpperCase().split(/[_:\s-]+/).filter(Boolean);
  for (const part of parts) {
    if (/^(?:[BLM]|E)?\d{1,3}[A-Z]?$/.test(part) || /^[A-Z]\d{1,3}$/.test(part)) {
      return part;
    }
  }
  if (/^[A-Z]?\d{1,3}[A-Z]?$/.test(route.toUpperCase())) return route.toUpperCase();
  return null;
}

function friendlyFallback(route: string, mode: TransitMode): string {
  const name = displayRouteName(route, mode);
  if (STOP_CODE.test(name) || RAW_TRIP.test(name)) {
    return mode === "bus" ? "Bus service" : modeFallback(mode);
  }
  return name;
}

function modeFallback(mode: TransitMode): string {
  switch (mode) {
    case "metro":
      return "M1";
    case "light_rail":
      return "L2";
    case "ferry":
      return "Ferry";
    case "bus":
      return "Bus";
    case "nsw_train":
      return "NSW";
    default:
      return "Train";
  }
}

export function displayRouteName(route: string, mode: TransitMode): string {
  const id = canonicalRouteId(route, mode);
  return LINE_DISPLAY_NAMES[id] ?? id;
}

function titleCasePlace(value: string): string {
  return value
    .replace(/\bStation\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanDestination(
  destination: string,
  route: string,
  mode: TransitMode,
): string {
  const raw = destination.trim();
  if (!raw) return displayRouteName(route, mode);

  const toMatch = raw.match(/\bto\s+(.+)$/i);
  if (toMatch?.[1]) {
    const dest = titleCasePlace(toMatch[1].split("·")[0] ?? toMatch[1]);
    if (dest && !STOP_CODE.test(dest) && !RAW_TRIP.test(dest)) return dest;
  }

  if (STOP_CODE.test(raw) || RAW_TRIP.test(raw) || /^[A-Z]{2,4}_/.test(raw)) {
    return friendlyFallback(route, mode);
  }

  const cleaned = titleCasePlace(raw.replace(/^\d{1,2}:\d{2}\s+/, ""));
  if (!cleaned || STOP_CODE.test(cleaned) || RAW_TRIP.test(cleaned)) {
    return friendlyFallback(route, mode);
  }
  return cleaned;
}

export function routesMatch(
  a: string | null | undefined,
  b: string | null | undefined,
  modeA?: TransitMode,
  modeB?: TransitMode,
): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const left = canonicalRouteId(a, modeA ?? "train");
  const right = canonicalRouteId(b, modeB ?? "train");
  return left === right;
}

export function corridorMatchesVehicle(
  corridorRoute: string,
  corridorMode: TransitMode,
  vehicleRoute: string,
  vehicleMode: TransitMode,
): boolean {
  if (corridorMode !== vehicleMode && !(corridorMode === "train" && vehicleMode === "nsw_train")) {
    // Allow CCN/BMT/SCO corridors to match nsw_train vehicles.
    if (!(corridorMode === "nsw_train" && vehicleMode === "nsw_train")) {
      if (corridorMode !== vehicleMode) return false;
    }
  }
  return (
    canonicalRouteId(corridorRoute, corridorMode) ===
    canonicalRouteId(vehicleRoute, vehicleMode)
  );
}
