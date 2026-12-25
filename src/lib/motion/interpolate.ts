/** Shared lerp / heading / dead-reckoning helpers for live map motion. */

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function easeInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/** Shortest signed heading delta in degrees, wrapping 359° → 1° as +2°. */
export function headingDelta(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

export function lerpHeading(
  a: number | null,
  b: number | null,
  t: number,
): number | null {
  if (a == null && b == null) return null;
  if (a == null) return b;
  if (b == null) return a;
  return (a + headingDelta(a, b) * clamp(t, 0, 1) + 360) % 360;
}

export function distanceMeters(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
): number {
  const R = 6371000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function offsetByHeading(
  lng: number,
  lat: number,
  headingDeg: number,
  meters: number,
): { lng: number; lat: number } {
  const rad = (headingDeg * Math.PI) / 180;
  const dLat = (Math.cos(rad) * meters) / 110540;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const dLng = (Math.sin(rad) * meters) / (111320 * Math.max(0.2, cosLat));
  return { lng: lng + dLng, lat: lat + dLat };
}

export interface MotionFix {
  lng: number;
  lat: number;
  headingDeg: number | null;
  speedMps: number | null;
}

/**
 * Dead-reckon from the last fix, then gently lerp toward the predicted
 * point. Large jumps snap to the new fix so stale polls cannot overshoot.
 */
export function interpolateFix(
  from: MotionFix,
  to: MotionFix,
  t: number,
  elapsedSec: number,
  maxJumpM: number,
): MotionFix {
  const jump = distanceMeters(from.lng, from.lat, to.lng, to.lat);
  if (jump > maxJumpM) {
    return {
      lng: to.lng,
      lat: to.lat,
      headingDeg: to.headingDeg ?? from.headingDeg,
      speedMps: to.speedMps ?? from.speedMps,
    };
  }

  const heading = lerpHeading(from.headingDeg, to.headingDeg, t);
  const speed = to.speedMps ?? from.speedMps;
  let predicted = { lng: from.lng, lat: from.lat };
  if (heading != null && speed != null && speed > 0.4 && elapsedSec > 0) {
    const travel = Math.min(jump + 40, speed * elapsedSec);
    predicted = offsetByHeading(from.lng, from.lat, heading, travel);
  }

  const eased = easeInOut(t);
  return {
    lng: lerp(predicted.lng, to.lng, eased),
    lat: lerp(predicted.lat, to.lat, eased),
    headingDeg: heading,
    speedMps: speed,
  };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function documentHidden(): boolean {
  if (typeof document === "undefined") return false;
  return document.hidden;
}
