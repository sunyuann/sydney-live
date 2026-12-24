import type { TransitMode } from "./types";

export interface TripStopUpdate {
  stopId: string;
  delaySec: number | null;
  arrivalAt: number | null;
  departureAt: number | null;
}

export interface ParsedTripUpdate {
  tripId: string;
  routeId: string | null;
  vehicleId: string | null;
  delaySec: number;
  stops: TripStopUpdate[];
  mode: TransitMode;
  sourceId: string;
}

export interface TripMatch {
  delaySec: number;
  nextStopId: string | null;
  nextStopEtaMin: number | null;
  tripId: string;
}

interface ProtoTripUpdate {
  trip?: {
    tripId?: string | null;
    routeId?: string | null;
  } | null;
  vehicle?: { id?: string | null; label?: string | null } | null;
  delay?: number | null;
  timestamp?: number | string | null;
  stopTimeUpdate?: {
    stopId?: string | null;
    arrival?: { delay?: number | null; time?: number | string | null } | null;
    departure?: { delay?: number | null; time?: number | string | null } | null;
  }[] | null;
}

function asNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function stopDelay(stop: NonNullable<ProtoTripUpdate["stopTimeUpdate"]>[number]): number | null {
  return (
    asNumber(stop.arrival?.delay) ??
    asNumber(stop.departure?.delay) ??
    null
  );
}

export function summariseTripUpdate(
  update: ProtoTripUpdate,
  mode: TransitMode,
  sourceId: string,
  now = Date.now(),
): ParsedTripUpdate | null {
  const tripId = update.trip?.tripId?.trim();
  if (!tripId) return null;
  const stops: TripStopUpdate[] = [];
  for (const stop of update.stopTimeUpdate ?? []) {
    const stopId = stop.stopId?.trim();
    if (!stopId) continue;
    const arrival = asNumber(stop.arrival?.time);
    const departure = asNumber(stop.departure?.time);
    stops.push({
      stopId,
      delaySec: stopDelay(stop),
      arrivalAt: arrival != null ? arrival * 1000 : null,
      departureAt: departure != null ? departure * 1000 : null,
    });
  }

  const upcoming = stops.find((stop) => {
    const at = stop.arrivalAt ?? stop.departureAt;
    return at == null || at >= now - 30_000;
  });
  const delaySec =
    asNumber(update.delay) ??
    upcoming?.delaySec ??
    stops.find((stop) => stop.delaySec != null)?.delaySec ??
    0;

  return {
    tripId,
    routeId: update.trip?.routeId ?? null,
    vehicleId: update.vehicle?.id ?? update.vehicle?.label ?? null,
    delaySec: Math.round(delaySec),
    stops,
    mode,
    sourceId,
  };
}

export function nextStopEta(
  update: ParsedTripUpdate,
  now = Date.now(),
): { stopId: string | null; etaMin: number | null } {
  const upcoming = update.stops.find((stop) => {
    const at = stop.arrivalAt ?? stop.departureAt;
    return at != null && at >= now - 15_000;
  });
  if (!upcoming) return { stopId: update.stops[0]?.stopId ?? null, etaMin: null };
  const at = upcoming.arrivalAt ?? upcoming.departureAt;
  if (at == null) return { stopId: upcoming.stopId, etaMin: null };
  return {
    stopId: upcoming.stopId,
    etaMin: Math.max(0, Math.round((at - now) / 60_000)),
  };
}

export function matchTripUpdate(
  vehicle: { id: string; tripId?: string | null; route: string; mode: TransitMode },
  updates: ParsedTripUpdate[],
  now = Date.now(),
): TripMatch | null {
  const entityId = vehicle.id.includes(":")
    ? vehicle.id.slice(vehicle.id.indexOf(":") + 1)
    : vehicle.id;
  const tripId = vehicle.tripId?.trim() || entityId;
  const hit =
    updates.find((update) => update.tripId === tripId) ??
    updates.find((update) => update.vehicleId && update.vehicleId === entityId) ??
    updates.find(
      (update) =>
        update.mode === vehicle.mode &&
        update.routeId &&
        vehicle.route &&
        update.routeId === vehicle.route &&
        update.tripId === entityId,
    );
  if (!hit) return null;
  const next = nextStopEta(hit, now);
  return {
    delaySec: hit.delaySec,
    nextStopId: next.stopId,
    nextStopEtaMin: next.etaMin,
    tripId: hit.tripId,
  };
}

export async function parseGtfsRtTripUpdates(
  buffer: ArrayBuffer,
  mode: TransitMode,
  sourceId: string,
  now = Date.now(),
): Promise<ParsedTripUpdate[]> {
  const mod = await import("gtfs-realtime-bindings");
  const root =
    mod.transit_realtime ??
    (mod as { default?: { transit_realtime?: typeof mod.transit_realtime } })
      .default?.transit_realtime;
  if (!root) throw new Error("gtfs-realtime-bindings missing transit_realtime");
  const feed = root.FeedMessage.decode(new Uint8Array(buffer));
  const out: ParsedTripUpdate[] = [];
  for (const entity of feed.entity ?? []) {
    if (!entity.tripUpdate) continue;
    const parsed = summariseTripUpdate(
      entity.tripUpdate as ProtoTripUpdate,
      mode,
      sourceId,
      now,
    );
    if (parsed) out.push(parsed);
  }
  return out;
}
