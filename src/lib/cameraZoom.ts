import { cesiumLookAtPose, type CesiumLookAtPose } from "@/lib/cesium/lookAt";
import {
  hubEllipsoidM,
  spotEllipsoidM,
  sydneyEllipsoidHeight,
  vehicleEllipsoidM,
} from "@/lib/cesium/heights";
import { offsetByHeading } from "@/lib/motion/interpolate";

export type ZoomKind =
  | "spot"
  | "vehicle"
  | "flight"
  | "ship"
  | "hub"
  | "beach"
  | "camera"
  | "hazard"
  | "incident";

export interface ZoomTarget {
  kind: ZoomKind;
  id: string;
  lng: number;
  lat: number;
  headingDeg?: number | null;
  aspect?: string | null;
  zoom2d?: number | null;
  /** Ellipsoid height of the look-at point, metres. */
  heightM?: number | null;
}

export interface ZoomPose2d {
  zoom: number;
  pitch: number;
  bearing: number;
  duration: number;
}

export interface ZoomPose3d {
  heightM: number;
  pitchDeg: number;
  headingDeg: number;
  duration: number;
}

export interface ZoomCamera3d extends CesiumLookAtPose {
  duration: number;
}

/** Inspect-only single click never moves the camera; Zoom to / double-click do. */
export function shouldFlyOnSelect(): boolean {
  return false;
}

export function createDoubleActivate(windowMs = 380) {
  let lastId: string | null = null;
  let lastAt = 0;
  return (id: string): boolean => {
    const now = Date.now();
    if (lastId === id && now - lastAt <= windowMs) {
      lastId = null;
      lastAt = 0;
      return true;
    }
    lastId = id;
    lastAt = now;
    return false;
  };
}

export function zoomPose2d(target: ZoomTarget): ZoomPose2d {
  switch (target.kind) {
    case "spot":
      return {
        zoom: target.zoom2d ?? 14.8,
        pitch: 48,
        bearing: target.aspect?.includes("ocean") ? -40 : -18,
        duration: 1600,
      };
    case "vehicle":
      return { zoom: 14.2, pitch: 64, bearing: target.headingDeg ?? -16, duration: 1400 };
    case "flight":
      return { zoom: 13.4, pitch: 52, bearing: target.headingDeg ?? -16, duration: 1400 };
    case "ship":
      return { zoom: 14.4, pitch: 58, bearing: target.headingDeg ?? -16, duration: 1400 };
    default:
      return { zoom: 14.6, pitch: 50, bearing: -16, duration: 1400 };
  }
}

export function zoomPose3d(target: ZoomTarget): ZoomPose3d {
  switch (target.kind) {
    case "spot":
      return {
        heightM: 980,
        pitchDeg: -32,
        headingDeg: target.aspect?.includes("ocean") ? 220 : 200,
        duration: 1.6,
      };
    case "vehicle":
      return {
        heightM: 720,
        pitchDeg: -18,
        headingDeg: target.headingDeg ?? 320,
        duration: 1.5,
      };
    case "flight":
      return {
        heightM: 1400,
        pitchDeg: -16,
        headingDeg: target.headingDeg ?? 320,
        duration: 1.5,
      };
    case "ship":
      return {
        heightM: 520,
        pitchDeg: -22,
        headingDeg: target.headingDeg ?? 320,
        duration: 1.5,
      };
    default:
      return { heightM: 860, pitchDeg: -28, headingDeg: 200, duration: 1.5 };
  }
}

/** Default look-at height when the caller did not supply one. */
export function zoomTargetHeightM(target: ZoomTarget): number {
  if (target.heightM != null && Number.isFinite(target.heightM)) {
    return target.heightM;
  }
  switch (target.kind) {
    case "flight":
      return sydneyEllipsoidHeight(420);
    case "hub":
      return hubEllipsoidM();
    case "spot":
      return spotEllipsoidM();
    case "vehicle":
      return vehicleEllipsoidM("train");
    case "ship":
      return sydneyEllipsoidHeight(8);
    default:
      return sydneyEllipsoidHeight(18);
  }
}

/**
 * Stand the Cesium camera back from the target so the location sits in the
 * centre of the view at the pose's height, pitch, and heading.
 *
 * `zoomPose3d().heightM` is the camera altitude. Flying the camera *to* the
 * target coordinates at that altitude looks past the point along the pitch.
 */
export function zoomCamera3d(target: ZoomTarget): ZoomCamera3d {
  const pose = zoomPose3d(target);
  const targetHeight = zoomTargetHeightM(target);
  const cameraHeight = Math.max(pose.heightM, targetHeight + 180);
  const pitchRad = (Math.abs(pose.pitchDeg) * Math.PI) / 180;
  const heightAbove = Math.max(80, cameraHeight - targetHeight);
  const horizM = heightAbove / Math.tan(Math.max(0.12, pitchRad));
  const stand = offsetByHeading(
    target.lng,
    target.lat,
    (pose.headingDeg + 180) % 360,
    horizM,
  );
  const look = cesiumLookAtPose(
    { lng: stand.lng, lat: stand.lat, height: cameraHeight },
    { lng: target.lng, lat: target.lat, height: targetHeight },
  );
  return { ...look, duration: pose.duration };
}
