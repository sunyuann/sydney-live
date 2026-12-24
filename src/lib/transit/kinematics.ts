import type { Vehicle } from "./types";

interface Fix {
  lng: number;
  lat: number;
  at: number;
  bearing: number | null;
  speedKmh: number | null;
}

const lastFix = new Map<string, Fix>();

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function distanceMeters(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingBetween(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
): number {
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δλ = toRad(lng2 - lng1);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function feedHeadingMissing(vehicle: Vehicle): boolean {
  if (vehicle.bearing == null || !Number.isFinite(vehicle.bearing)) return true;
  // TfNSW often emits 0/0 when heading and speed are absent.
  if (vehicle.bearing === 0 && (vehicle.speedKmh == null || vehicle.speedKmh === 0)) {
    return true;
  }
  return false;
}

function feedSpeedMissing(vehicle: Vehicle): boolean {
  if (vehicle.speedKmh == null || !Number.isFinite(vehicle.speedKmh)) return true;
  if (vehicle.speedKmh === 0 && (vehicle.bearing == null || vehicle.bearing === 0)) {
    return true;
  }
  return false;
}

/**
 * Fill omitted TfNSW heading/speed from consecutive live positions.
 * Unknown values stay null so the inspector can show an em dash.
 */
export function enrichVehicleKinematics(vehicles: Vehicle[]): Vehicle[] {
  const seen = new Set<string>();
  const out = vehicles.map((vehicle) => {
    seen.add(vehicle.id);
    const prev = lastFix.get(vehicle.id);
    let bearing = feedHeadingMissing(vehicle) ? null : vehicle.bearing;
    let speedKmh = feedSpeedMissing(vehicle) ? null : vehicle.speedKmh;

    if (prev) {
      const dtSec = Math.max(0.5, (vehicle.updatedAt - prev.at) / 1000);
      const dist = distanceMeters(prev.lng, prev.lat, vehicle.lng, vehicle.lat);
      if (dist >= 18) {
        if (bearing == null) {
          bearing = bearingBetween(prev.lng, prev.lat, vehicle.lng, vehicle.lat);
        }
        if (speedKmh == null) {
          speedKmh = Math.round((dist / dtSec) * 3.6);
        }
      } else {
        if (bearing == null) bearing = prev.bearing;
        if (speedKmh == null) speedKmh = dist < 8 ? 0 : prev.speedKmh;
      }
    }

    lastFix.set(vehicle.id, {
      lng: vehicle.lng,
      lat: vehicle.lat,
      at: vehicle.updatedAt,
      bearing,
      speedKmh,
    });

    return { ...vehicle, bearing, speedKmh };
  });

  for (const id of lastFix.keys()) {
    if (!seen.has(id)) lastFix.delete(id);
  }
  return out;
}
