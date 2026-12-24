import type { Aircraft } from "./types";

export const SYD_AIRPORT = { lat: -33.9461, lng: 151.1772 };

export type FlightPhase = "inbound" | "outbound" | "cruising" | "ground";

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function flightPhase(ac: Aircraft): FlightPhase {
  if (ac.onGround) return "ground";
  const dist = haversineKm(ac.lat, ac.lng, SYD_AIRPORT.lat, SYD_AIRPORT.lng);
  const vs = ac.vertRateFpm ?? 0;
  if (dist < 28 && (vs < -200 || ac.altitudeM < 1800)) return "inbound";
  if (dist < 28 && (vs > 200 || ac.altitudeM < 2500)) return "outbound";
  return "cruising";
}

export function verticalTrend(ac: Aircraft): "climbing" | "descending" | "level" {
  const vs = ac.vertRateFpm ?? 0;
  if (vs > 200) return "climbing";
  if (vs < -200) return "descending";
  return "level";
}

/** Approximate SYD 16/34 runway corridors for a subtle map ring. */
export const SYD_RUNWAYS: [number, number][][] = [
  [
    [151.177, -33.925],
    [151.189, -33.968],
  ],
  [
    [151.164, -33.928],
    [151.176, -33.97],
  ],
];
