import {
  appendWakePoint,
  wakeDrawableRuns,
  type WakePoint,
} from "@/lib/cesium/corridorOverlay";
import type { AisStreamEvent, HarbourVessel, VesselKind } from "./types";

export const VESSEL_TTL_MS = 30 * 60_000;
export const OPEN_WATERS_ATTRIBUTION = "Open Waters AIS (CC0-1.0)";

export interface VesselRecord {
  mmsi: number;
  name: string | null;
  typeCode: number | null;
  lat: number | null;
  lon: number | null;
  sogKn: number | null;
  headingDeg: number | null;
  cogDeg: number | null;
  destination: string | null;
  lengthM: number | null;
  beamM: number | null;
  lastSeenAt: number;
  lastPositionAt: number;
}

export function classifyVesselKind(typeCode: number | null): VesselKind {
  if (typeCode == null) return "other";
  if (typeCode === 52) return "tug";
  if (typeCode === 60 || typeCode === 61 || typeCode === 69) return "ferry";
  if (typeCode >= 60 && typeCode <= 69) return "passenger";
  if (typeCode >= 70 && typeCode <= 79) return "cargo";
  if (typeCode === 36) return "yacht";
  if (typeCode === 37) return "pleasure";
  return "other";
}

/** AIS heading 511 / COG 360 mean unavailable. Prefer true heading, else COG. */
export function resolveHeading(
  heading: number | null | undefined,
  cog: number | null | undefined,
): number | null {
  if (heading != null && Number.isFinite(heading) && heading >= 0 && heading < 360) {
    return heading;
  }
  if (cog != null && Number.isFinite(cog) && cog >= 0 && cog < 360) {
    return cog;
  }
  return null;
}

function num(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function str(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/@+$/g, "").trim();
  return trimmed ? trimmed : null;
}

/** AIS SOG 102.3 kn (raw 1023) means "not available". Harbour craft above 60 kn are also dropped. */
export function sanitizeSogKn(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  if (value >= 102 || value > 60) return null;
  return Math.round(value * 10) / 10;
}

/** Strip AIS @ padding / control chars and drop unreadable destinations. */
export function sanitizeDestination(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/^\s/.test(value)) return null;
  if ((value.match(/@/g) ?? []).length >= 3) return null;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/@+/g, " ")
    .replace(/[^A-Za-z0-9 ./'-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s./'-]+|[\s./'-]+$/g, "")
    .trim();
  if (!cleaned) return null;
  if (!/[A-Za-z]/.test(cleaned)) return null;
  const letters = cleaned.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3) return null;
  if (/\d/.test(cleaned) && letters.length < 6) return null;
  return cleaned;
}

function parseTime(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : fallback;
}

function dimLength(message: Record<string, unknown> | undefined): {
  lengthM: number | null;
  beamM: number | null;
} {
  if (!message) return { lengthM: null, beamM: null };
  const dim = message.Dimension as
    | { A?: number; B?: number; C?: number; D?: number }
    | undefined;
  if (dim) {
    const length = (num(dim.A) ?? 0) + (num(dim.B) ?? 0);
    const beam = (num(dim.C) ?? 0) + (num(dim.D) ?? 0);
    return {
      lengthM: length > 0 ? length : null,
      beamM: beam > 0 ? beam : null,
    };
  }
  const length = num(message.length);
  const beam = num(message.beam);
  return { lengthM: length, beamM: beam };
}

export function emptyRecord(mmsi: number): VesselRecord {
  return {
    mmsi,
    name: null,
    typeCode: null,
    lat: null,
    lon: null,
    sogKn: null,
    headingDeg: null,
    cogDeg: null,
    destination: null,
    lengthM: null,
    beamM: null,
    lastSeenAt: 0,
    lastPositionAt: 0,
  };
}

const POSITION_TYPES = new Set([
  "PositionReport",
  "StandardClassBPositionReport",
  "ExtendedClassBPositionReport",
]);

const STATIC_TYPES = new Set(["ShipStaticData", "StaticDataReport"]);

/** Merge a PositionReport / Class B report or ShipStaticData into the MMSI store. */
export function mergeAisEvent(
  store: Map<number, VesselRecord>,
  event: AisStreamEvent,
  now = Date.now(),
): Map<number, VesselRecord> {
  const mmsi = num(event.mmsi);
  if (mmsi == null || mmsi <= 0) return store;
  const msgType = event.msg_type ?? "";
  const message = event.message ?? {};
  const seen = parseTime(event.time, now);
  const current = store.get(mmsi) ?? emptyRecord(mmsi);
  const next: VesselRecord = { ...current, lastSeenAt: Math.max(current.lastSeenAt, seen) };

  if (POSITION_TYPES.has(msgType) || (event.lat != null && event.lon != null && !STATIC_TYPES.has(msgType))) {
    const lat = num(event.lat) ?? num(message.Latitude);
    const lon = num(event.lon) ?? num(message.Longitude);
    if (lat != null && lon != null && !(lat === 0 && lon === 0)) {
      if (seen >= current.lastPositionAt) {
        next.lat = lat;
        next.lon = lon;
        next.lastPositionAt = seen;
        const sogRaw = num(message.Sog) ?? num(message.sog);
        next.sogKn =
          sogRaw != null ? sanitizeSogKn(sogRaw) : current.sogKn;
        const headingRaw = num(message.TrueHeading) ?? num(message.heading);
        const cogRaw = num(message.Cog) ?? num(message.cog);
        next.headingDeg =
          headingRaw != null && headingRaw >= 0 && headingRaw < 360
            ? headingRaw
            : current.headingDeg;
        next.cogDeg =
          cogRaw != null && cogRaw >= 0 && cogRaw < 360 ? cogRaw : current.cogDeg;
      }
    }
  }

  if (STATIC_TYPES.has(msgType) || message.Name != null || message.Type != null) {
    next.name = str(message.Name) ?? str(event.name) ?? current.name;
    const typeCode = num(message.Type) ?? num(message.type);
    if (typeCode != null) next.typeCode = typeCode;
    if (message.Destination != null) {
      next.destination = sanitizeDestination(message.Destination);
    }
    const dims = dimLength(message);
    if (dims.lengthM != null) next.lengthM = dims.lengthM;
    if (dims.beamM != null) next.beamM = dims.beamM;
  }

  store.set(mmsi, next);
  return store;
}

export function pruneStaleVessels(
  store: Map<number, VesselRecord>,
  now = Date.now(),
  ttlMs = VESSEL_TTL_MS,
): number {
  let removed = 0;
  for (const [mmsi, record] of store) {
    if (now - record.lastSeenAt > ttlMs) {
      store.delete(mmsi);
      removed += 1;
    }
  }
  return removed;
}

export function snapshotVessels(
  store: Map<number, VesselRecord>,
  now = Date.now(),
): HarbourVessel[] {
  const out: HarbourVessel[] = [];
  for (const record of store.values()) {
    if (record.lat == null || record.lon == null) continue;
    out.push({
      mmsi: record.mmsi,
      name: record.name,
      kind: classifyVesselKind(record.typeCode),
      typeCode: record.typeCode,
      lat: record.lat,
      lon: record.lon,
      sogKn: sanitizeSogKn(record.sogKn),
      headingDeg: resolveHeading(record.headingDeg, record.cogDeg),
      cogDeg: record.cogDeg,
      destination: sanitizeDestination(record.destination),
      lengthM: record.lengthM,
      beamM: record.beamM,
      lastSeenAt: record.lastSeenAt,
      ageMs: Math.max(0, now - record.lastSeenAt),
    });
  }
  return out.sort((a, b) => a.mmsi - b.mmsi);
}

/** Parse one SSE `data:` JSON payload. Welcome/ack/error frames are ignored. */
export function parseSseDataLine(line: string): AisStreamEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload) return null;
  try {
    const parsed = JSON.parse(payload) as AisStreamEvent;
    if (parsed.type && parsed.type !== "event") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function ingestSseChunk(
  store: Map<number, VesselRecord>,
  chunk: string,
  now = Date.now(),
): number {
  let merged = 0;
  for (const line of chunk.split(/\r?\n/)) {
    const event = parseSseDataLine(line);
    if (!event) continue;
    mergeAisEvent(store, event, now);
    merged += 1;
  }
  return merged;
}

export function mergeGeoJsonSnapshot(
  store: Map<number, VesselRecord>,
  geojson: unknown,
  now = Date.now(),
): number {
  if (!geojson || typeof geojson !== "object") return 0;
  const features = (geojson as { features?: unknown[] }).features;
  if (!Array.isArray(features)) return 0;
  let merged = 0;
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const f = feature as {
      geometry?: { coordinates?: unknown[] };
      properties?: Record<string, unknown>;
    };
    const props = f.properties ?? {};
    const coords = f.geometry?.coordinates;
    const lon = Array.isArray(coords) ? num(coords[0]) : null;
    const lat = Array.isArray(coords) ? num(coords[1]) : null;
    const mmsi = num(props.mmsi);
    if (mmsi == null) continue;
    mergeAisEvent(
      store,
      {
        type: "event",
        mmsi,
        msg_type: String(props.msg_type ?? "PositionReport"),
        lat: lat ?? undefined,
        lon: lon ?? undefined,
        time: typeof props.seen === "string" ? props.seen : undefined,
        message: {
          Sog: props.sog,
          Cog: props.cog,
          TrueHeading: props.heading,
          Name: props.name,
          Type: props.type,
          Destination: props.destination,
          length: props.length,
          beam: props.beam,
        },
      },
      now,
    );
    merged += 1;
  }
  return merged;
}

/** Jump-safe wake history for a harbour ship — reuse corridor overlay limits. */
export function appendVesselWake(
  prev: WakePoint[],
  next: WakePoint,
): WakePoint[] {
  return appendWakePoint(prev, next, "ground");
}

export function vesselWakeRuns(points: WakePoint[]): WakePoint[][] {
  return wakeDrawableRuns(points, "ground");
}

export function vesselSizePx(lengthM: number | null): number {
  if (lengthM == null) return 11;
  if (lengthM >= 80) return 16;
  if (lengthM >= 35) return 13;
  return 10;
}

/** Hide AIS contacts sitting on top of a live TfNSW ferry. */
export function dedupeAgainstFerries(
  vessels: HarbourVessel[],
  ferries: { lat: number; lng: number }[],
  radiusM = 90,
): HarbourVessel[] {
  if (!ferries.length) return vessels;
  return vessels.filter((vessel) => {
    if (vessel.kind !== "ferry" && vessel.kind !== "passenger") return true;
    return !ferries.some((ferry) => {
      const dLat = ((ferry.lat - vessel.lat) * Math.PI) / 180;
      const dLng = ((ferry.lng - vessel.lon) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((vessel.lat * Math.PI) / 180) *
          Math.cos((ferry.lat * Math.PI) / 180) *
          Math.sin(dLng / 2) ** 2;
      const metres = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return metres <= radiusM;
    });
  });
}
