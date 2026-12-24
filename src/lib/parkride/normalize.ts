export interface ParkRideFacility {
  id: string;
  name: string;
  spots: number;
  occupied: number;
  free: number;
  occupancyPct: number;
  lat: number | null;
  lng: number | null;
  updatedAt: string | null;
}

export interface ParkRideSnapshot {
  source: "live" | "unavailable";
  keyed: boolean;
  updatedAt: number;
  facilities: ParkRideFacility[];
  reason?: string;
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function occupancyTotal(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === "number" || typeof raw === "string") return num(raw);
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    return num(obj.total) ?? num(obj.Total) ?? num(obj.occupied);
  }
  return null;
}

function locationOf(raw: unknown): { lat: number | null; lng: number | null } {
  if (!raw || typeof raw !== "object") return { lat: null, lng: null };
  const obj = raw as Record<string, unknown>;
  const lat = num(obj.latitude) ?? num(obj.lat) ?? num(obj.Latitude);
  const lng = num(obj.longitude) ?? num(obj.lng) ?? num(obj.lon) ?? num(obj.Longitude);
  return { lat, lng };
}

function asFacility(raw: unknown): ParkRideFacility | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = String(obj.facility_id ?? obj.facilityId ?? obj.id ?? "");
  const name = String(obj.facility_name ?? obj.facilityName ?? obj.name ?? "");
  if (!id && !name) return null;
  const spots = num(obj.spots) ?? num(obj.Spots) ?? 0;
  const occupied = occupancyTotal(obj.occupancy) ?? num(obj.occupied) ?? 0;
  const free = Math.max(0, spots - occupied);
  const occupancyPct = spots > 0 ? Math.round((occupied / spots) * 100) : 0;
  const loc = locationOf(obj.location);
  return {
    id: id || name,
    name: name.replace(/^Park&Ride\s*[–-]\s*/i, "") || id,
    spots,
    occupied,
    free,
    occupancyPct,
    lat: loc.lat,
    lng: loc.lng,
    updatedAt:
      typeof obj.MessageDate === "string"
        ? obj.MessageDate
        : typeof obj.time === "string"
          ? obj.time
          : null,
  };
}

/** Accept `/v1/carpark` list, `/full-list` occupancy dump, or a single facility. */
export function normalizeParkRide(payload: unknown): ParkRideFacility[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload.map(asFacility).filter((row): row is ParkRideFacility => Boolean(row));
  }
  if (typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  const nested =
    obj.facilities ?? obj.carparks ?? obj.data ?? obj.results ?? obj.CarParks;
  if (Array.isArray(nested)) {
    return nested.map(asFacility).filter((row): row is ParkRideFacility => Boolean(row));
  }
  const single = asFacility(payload);
  return single ? [single] : [];
}
