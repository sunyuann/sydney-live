export interface GeoPoint {
  lng: number;
  lat: number;
  height?: number;
}

export interface CesiumLookAtPose {
  lng: number;
  lat: number;
  height: number;
  headingDeg: number;
  pitchDeg: number;
}

const METERS_PER_DEG_LAT = 110540;
const METERS_PER_DEG_LNG = 111320;

/**
 * Place a Cesium camera at `camera` looking at `target`.
 * Heading is degrees clockwise from north; pitch is negative when looking down.
 * The target sits on the optical axis, so it lands dead-center in the frustum.
 */
export function cesiumLookAtPose(
  camera: { lng: number; lat: number; height: number },
  target: GeoPoint,
): CesiumLookAtPose {
  const eastM =
    (target.lng - camera.lng) *
    METERS_PER_DEG_LNG *
    Math.cos((camera.lat * Math.PI) / 180);
  const northM = (target.lat - camera.lat) * METERS_PER_DEG_LAT;
  const upM = (target.height ?? 20) - camera.height;
  const horizM = Math.hypot(eastM, northM);
  let headingDeg = (Math.atan2(eastM, northM) * 180) / Math.PI;
  if (headingDeg < 0) headingDeg += 360;
  const pitchDeg = (Math.atan2(upM, Math.max(1, horizM)) * 180) / Math.PI;
  return {
    lng: camera.lng,
    lat: camera.lat,
    height: camera.height,
    headingDeg: Number(headingDeg.toFixed(2)),
    pitchDeg: Number(pitchDeg.toFixed(2)),
  };
}

export function midpoint(
  points: GeoPoint[],
  height = 24,
): GeoPoint {
  const lng = points.reduce((sum, p) => sum + p.lng, 0) / points.length;
  const lat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  return { lng, lat, height };
}
