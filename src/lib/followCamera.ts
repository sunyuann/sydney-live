import { headingDelta, lerp, offsetByHeading } from "@/lib/motion/interpolate";
import type { Aircraft } from "@/lib/flights";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { HarbourVessel } from "@/lib/vessels";
import { displayCallsign, displayVesselName } from "@/lib/display/publicLabels";
import { displayRouteName } from "@/lib/transit/labels";

export type FollowKind = "vehicle" | "flight" | "ship";

export interface FollowTarget {
  kind: FollowKind;
  id: string;
  label: string;
}

export interface FollowFix {
  lng: number;
  lat: number;
  heightM: number;
  headingDeg: number | null;
}

export interface ChaseCameraPose {
  lng: number;
  lat: number;
  height: number;
  headingDeg: number;
  pitchDeg: number;
}

export type FollowCancelReason =
  | "drag"
  | "zoom"
  | "preset"
  | "view"
  | "escape"
  | "stale"
  | "stop";

export interface FollowCancelEvent {
  reason: FollowCancelReason;
  /** False when the camera move was programmatic (follow / preset fly). */
  userInitiated?: boolean;
}

const STALE_MISSES = 4;

export function followButtonLabel(active: boolean): string {
  return active ? "Following · Stop" : "Follow";
}

export function followPillText(label: string): string {
  return `Following ${label} · Stop`;
}

export function chaseOffsetForKind(kind: FollowKind): {
  backM: number;
  heightM: number;
  pitchDeg: number;
  minHeightM: number;
} {
  if (kind === "flight") {
    return { backM: 1680, heightM: 380, pitchDeg: -16, minHeightM: 220 };
  }
  if (kind === "ship") {
    return { backM: 460, heightM: 160, pitchDeg: -22, minHeightM: 90 };
  }
  return { backM: 420, heightM: 210, pitchDeg: -20, minHeightM: 120 };
}

/** Camera sits behind the entity, looking along its heading, above rooftops/water. */
export function chaseCameraPose(fix: FollowFix, kind: FollowKind): ChaseCameraPose {
  const offset = chaseOffsetForKind(kind);
  const heading = fix.headingDeg ?? 320;
  const behind = offsetByHeading(
    fix.lng,
    fix.lat,
    (heading + 180) % 360,
    offset.backM,
  );
  return {
    lng: behind.lng,
    lat: behind.lat,
    height: Math.max(fix.heightM + offset.heightM, offset.minHeightM),
    headingDeg: heading,
    pitchDeg: offset.pitchDeg,
  };
}

export function dampScalar(current: number, target: number, alpha: number): number {
  const t = Math.min(1, Math.max(0, alpha));
  return lerp(current, target, t);
}

export function dampHeading(
  current: number,
  target: number,
  alpha: number,
): number {
  const t = Math.min(1, Math.max(0, alpha));
  return (current + headingDelta(current, target) * t + 360) % 360;
}

/** Ease the chase camera toward the latest pose so poll ticks never snap. */
export function dampChasePose(
  current: ChaseCameraPose,
  target: ChaseCameraPose,
  alpha: number,
): ChaseCameraPose {
  return {
    lng: dampScalar(current.lng, target.lng, alpha),
    lat: dampScalar(current.lat, target.lat, alpha),
    height: dampScalar(current.height, target.height, alpha),
    headingDeg: dampHeading(current.headingDeg, target.headingDeg, alpha),
    pitchDeg: dampScalar(current.pitchDeg, target.pitchDeg, alpha),
  };
}

export function followDampAlpha(kind: FollowKind, dtMs: number): number {
  const rate = kind === "flight" ? 0.085 : 0.11;
  const frames = Math.max(0.4, dtMs / 16.67);
  return 1 - Math.pow(1 - rate, frames);
}

export function shouldCancelFollow(event: FollowCancelEvent): boolean {
  if (event.reason === "drag" || event.reason === "zoom") {
    return event.userInitiated !== false;
  }
  return true;
}

export function nextFollowMisses(present: boolean, misses: number): number {
  return present ? 0 : misses + 1;
}

export function isFollowStale(present: boolean, misses: number): boolean {
  return !present && misses >= STALE_MISSES;
}

const EMBEDDED_TIMESTAMP =
  /\/?\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\/?/gi;

/**
 * Metro / trip-scoped GTFS-RT ids embed a poll timestamp, e.g.
 * `metro:1/2026-12-25T05:49:47Z/RS008`. Strip that stamp and keep
 * source + unit so Follow can survive the next poll.
 */
export function stableVehicleFollowKey(id: string): string {
  const colon = id.indexOf(":");
  const source = (colon >= 0 ? id.slice(0, colon) : "").toLowerCase();
  let rest = colon >= 0 ? id.slice(colon + 1) : id;
  rest = rest
    .replace(EMBEDDED_TIMESTAMP, "/")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/|\/$/g, "");
  const parts = rest.split("/").filter(Boolean);
  const unit = (parts.at(-1) ?? rest).toLowerCase();
  return source ? `${source}:${unit}` : unit;
}

export function matchFollowVehicle(
  targetId: string,
  vehicles: GlideVehicle[],
): GlideVehicle | null {
  const exact = vehicles.find((item) => item.id === targetId);
  if (exact) return exact;
  const key = stableVehicleFollowKey(targetId);
  if (!key) return null;
  const matches = vehicles.filter(
    (item) => stableVehicleFollowKey(item.id) === key,
  );
  return matches.length === 1 ? matches[0]! : null;
}

export function resolveFollowFix(
  target: FollowTarget,
  vehicles: GlideVehicle[],
  aircraft: Aircraft[],
  ships: HarbourVessel[],
): FollowFix | null {
  if (target.kind === "vehicle") {
    const vehicle = matchFollowVehicle(target.id, vehicles);
    if (!vehicle) return null;
    return {
      lng: vehicle.displayLng,
      lat: vehicle.displayLat,
      heightM: 18,
      headingDeg: vehicle.displayBearing ?? vehicle.bearing,
    };
  }
  if (target.kind === "flight") {
    const craft = aircraft.find((item) => item.id === target.id);
    if (!craft || craft.onGround) return null;
    return {
      lng: craft.lng,
      lat: craft.lat,
      heightM: Math.max(40, craft.altitudeM),
      headingDeg: craft.headingDeg,
    };
  }
  const mmsi = Number(target.id);
  const ship = ships.find((item) => item.mmsi === mmsi);
  if (!ship) return null;
  return {
    lng: ship.lon,
    lat: ship.lat,
    heightM: 8,
    headingDeg: ship.headingDeg ?? ship.cogDeg,
  };
}

export function followTargetFromVehicle(vehicle: GlideVehicle): FollowTarget {
  return {
    kind: "vehicle",
    id: vehicle.id,
    label: displayRouteName(vehicle.route, vehicle.mode),
  };
}

export function followTargetFromFlight(aircraft: Aircraft): FollowTarget {
  return {
    kind: "flight",
    id: aircraft.id,
    label: displayCallsign(aircraft),
  };
}

export function followTargetFromShip(vessel: HarbourVessel): FollowTarget {
  return {
    kind: "ship",
    id: String(vessel.mmsi),
    label: displayVesselName(vessel),
  };
}

export function sameFollowTarget(
  a: FollowTarget | null,
  b: FollowTarget | null,
): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  if (a.id === b.id) return true;
  return (
    a.kind === "vehicle" &&
    stableVehicleFollowKey(a.id) === stableVehicleFollowKey(b.id)
  );
}
