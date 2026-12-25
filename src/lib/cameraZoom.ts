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
