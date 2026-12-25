import type { TransitMode } from "../transit/types";

/**
 * AUSGeoid2020 ellipsoid–AHD separation at Sydney Harbour.
 * Cesium `fromDegrees` heights are WGS84 ellipsoidal; Google Photorealistic
 * 3D Tiles sit on the real geoid/terrain. Harbour water is ~0 m AHD, which is
 * ~22.6 m above the ellipsoid — so a “+16–22 m” ribbon is underwater or buried.
 */
export const SYDNEY_GEOID_N_M = 22.63;

/** Convert a local AHD / height-above-harbour clearance into ellipsoidal metres. */
export function sydneyEllipsoidHeight(ahdMeters: number): number {
  return SYDNEY_GEOID_N_M + ahdMeters;
}

/** Corridor ribbon clearance above AHD, before the geoid offset. */
export function corridorClearanceAhdM(mode: TransitMode): number {
  switch (mode) {
    case "ferry":
      return 6;
    case "bus":
      return 9;
    case "light_rail":
      return 12;
    case "metro":
      return 16;
    default:
      return 15;
  }
}

export function corridorRibbonEllipsoidM(mode: TransitMode): number {
  return sydneyEllipsoidHeight(corridorClearanceAhdM(mode));
}

/** Harbour Bridge rail deck sits well above the street-level ribbon height. */
export function corridorVertexEllipsoidM(
  mode: TransitMode,
  lng: number,
  lat: number,
): number {
  const onBridge =
    lng > 151.206 && lng < 151.216 && lat > -33.8585 && lat < -33.8475;
  if (onBridge && (mode === "train" || mode === "nsw_train")) {
    return sydneyEllipsoidHeight(52);
  }
  return corridorRibbonEllipsoidM(mode);
}

export function vehicleClearanceAhdM(mode: TransitMode): number {
  switch (mode) {
    case "ferry":
      return 7;
    case "bus":
      return 10;
    case "light_rail":
      return 13;
    default:
      return 16;
  }
}

export function vehicleEllipsoidM(mode: TransitMode): number {
  return sydneyEllipsoidHeight(vehicleClearanceAhdM(mode));
}

export function spotEllipsoidM(): number {
  return sydneyEllipsoidHeight(28);
}

/** Lift hub pins above CBD rooftops so harbour overview still sees them. */
export function hubEllipsoidM(): number {
  return sydneyEllipsoidHeight(240);
}
