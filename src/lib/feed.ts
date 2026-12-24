/** Shared live/unavailable envelope for Stage 7 public feeds. */
export type FeedSource = "live" | "unavailable";

export interface FeedEnvelope {
  source: FeedSource;
  updatedAt: number;
  attribution?: string;
  reason?: string;
  stale?: boolean;
  keyed?: boolean;
}

export function unavailableEnvelope(
  reason: string,
  extra: Partial<FeedEnvelope> = {},
): FeedEnvelope {
  return {
    source: "unavailable",
    updatedAt: Date.now(),
    reason,
    ...extra,
  };
}

export const SYDNEY_METRO_BBOX = {
  west: 150.95,
  south: -34.12,
  east: 151.35,
  north: -33.55,
} as const;

export const HARBOUR_AIS_BBOX = {
  minLat: -33.9,
  minLon: 151.16,
  maxLat: -33.8,
  maxLon: 151.32,
} as const;

export function inBbox(
  lng: number,
  lat: number,
  box: { west: number; south: number; east: number; north: number },
): boolean {
  return lng >= box.west && lng <= box.east && lat >= box.south && lat <= box.north;
}

export function pointFromGeometry(geometry: unknown): [number, number] | null {
  if (!geometry || typeof geometry !== "object") return null;
  const g = geometry as {
    type?: string;
    coordinates?: unknown;
    geometries?: unknown[];
  };
  if (g.type === "Point" && Array.isArray(g.coordinates)) {
    const lng = Number(g.coordinates[0]);
    const lat = Number(g.coordinates[1]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
  }
  if (g.type === "GeometryCollection" && Array.isArray(g.geometries)) {
    for (const child of g.geometries) {
      const hit = pointFromGeometry(child);
      if (hit) return hit;
    }
  }
  if (
    (g.type === "LineString" || g.type === "MultiPoint") &&
    Array.isArray(g.coordinates) &&
    Array.isArray(g.coordinates[0])
  ) {
    const lng = Number((g.coordinates[0] as unknown[])[0]);
    const lat = Number((g.coordinates[0] as unknown[])[1]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
  }
  return null;
}
