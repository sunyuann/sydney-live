/**
 * Local harbour frame for the Stage 1 intro vignette.
 * X = east (m), Y = up (m), Z = south (m). Origin ≈ Circular Quay water.
 * Positions from WGS84 via equirectangular meters (Sydney lat).
 */

export const HARBOUR_ORIGIN = {
  lat: -33.8605,
  lng: 151.2118,
} as const;

const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG =
  111_320 * Math.cos((HARBOUR_ORIGIN.lat * Math.PI) / 180);

/** WGS84 → local metres (x east, z south). */
export function latLngToLocal(
  lat: number,
  lng: number,
): { x: number; z: number } {
  return {
    x: (lng - HARBOUR_ORIGIN.lng) * M_PER_DEG_LNG,
    z: (HARBOUR_ORIGIN.lat - lat) * M_PER_DEG_LAT,
  };
}

/** Iconic harbour landmarks (real coordinates). */
export const HARBOUR_LANDMARKS = {
  /** Bennelong Point — Opera House. */
  operaHouse: { lat: -33.8568, lng: 151.2153 },
  /** Arch mid-span. */
  bridgeCenter: { lat: -33.8523, lng: 151.2108 },
  /** Dawes Point (southern pylon). */
  bridgeSouth: { lat: -33.8545, lng: 151.2099 },
  /** Milsons Point (northern pylon). */
  bridgeNorth: { lat: -33.85, lng: 151.211 },
  /** Circular Quay ferry wharves — camera home. */
  circularQuay: { lat: -33.8615, lng: 151.2108 },
} as const;

export function harbourLayout() {
  const opera = latLngToLocal(
    HARBOUR_LANDMARKS.operaHouse.lat,
    HARBOUR_LANDMARKS.operaHouse.lng,
  );
  const bridge = latLngToLocal(
    HARBOUR_LANDMARKS.bridgeCenter.lat,
    HARBOUR_LANDMARKS.bridgeCenter.lng,
  );
  const bridgeS = latLngToLocal(
    HARBOUR_LANDMARKS.bridgeSouth.lat,
    HARBOUR_LANDMARKS.bridgeSouth.lng,
  );
  const bridgeN = latLngToLocal(
    HARBOUR_LANDMARKS.bridgeNorth.lat,
    HARBOUR_LANDMARKS.bridgeNorth.lng,
  );
  const quay = latLngToLocal(
    HARBOUR_LANDMARKS.circularQuay.lat,
    HARBOUR_LANDMARKS.circularQuay.lng,
  );

  const spanDx = bridgeN.x - bridgeS.x;
  const spanDz = bridgeN.z - bridgeS.z;
  const spanLen = Math.hypot(spanDx, spanDz);
  // Model +X → world span (south→north). Three.js: +X after yaw θ → (cosθ, 0, -sinθ)
  const bridgeYaw = Math.atan2(-spanDz, spanDx);

  return {
    opera,
    bridge,
    bridgeS,
    bridgeN,
    quay,
    /** Metres between pylons (~503–511m). */
    bridgeSpanM: spanLen,
    bridgeYaw,
    /** Opera → bridge planar distance. */
    operaToBridgeM: Math.hypot(bridge.x - opera.x, bridge.z - opera.z),
  };
}
