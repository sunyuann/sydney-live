import { cesiumLookAtPose, midpoint, type GeoPoint } from "@/lib/cesium/lookAt";

export interface CameraPreset {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  cesium: {
    lng: number;
    lat: number;
    height: number;
    headingDeg: number;
    pitchDeg: number;
  };
}

/** Verified WGS84 marks used for Cesium look-at framing. */
export const CAMERA_TARGETS = {
  harbourBridge: { lng: 151.2108, lat: -33.8523, height: 70 },
  operaHouse: { lng: 151.2153, lat: -33.8568, height: 28 },
  circularQuay: { lng: 151.2109, lat: -33.8615, height: 8 },
  cbd: { lng: 151.2093, lat: -33.8688, height: 180 },
  bondi: { lng: 151.2748, lat: -33.8906, height: 8 },
  airport: { lng: 151.1772, lat: -33.9464, height: 12 },
} as const satisfies Record<string, GeoPoint>;

const HARBOUR_TARGET = midpoint(
  [
    CAMERA_TARGETS.harbourBridge,
    CAMERA_TARGETS.operaHouse,
    CAMERA_TARGETS.circularQuay,
    CAMERA_TARGETS.cbd,
  ],
  40,
);

const BRIDGE_TARGET = midpoint(
  [
    CAMERA_TARGETS.harbourBridge,
    CAMERA_TARGETS.operaHouse,
    CAMERA_TARGETS.circularQuay,
  ],
  36,
);

/**
 * Camera stands NE of the harbour over Cremorne / Neutral Bay / Bradleys Head
 * and looks SW at the Opera House + Bridge + Quay + CBD cluster.
 */
export const HARBOUR_CESIUM_CAMERA = {
  lng: 151.2418,
  lat: -33.8456,
  height: 1620,
} as const;

/** Cinematic open-world camera marks around Sydney. */
export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "harbour",
    label: "Harbour",
    center: [151.214, -33.858],
    zoom: 13.55,
    pitch: 76,
    bearing: 28,
    cesium: cesiumLookAtPose(HARBOUR_CESIUM_CAMERA, HARBOUR_TARGET),
  },
  {
    id: "bridge",
    label: "Bridge",
    center: [151.2123, -33.8569],
    zoom: 14.55,
    pitch: 72,
    bearing: 78,
    cesium: cesiumLookAtPose(
      { lng: 151.2268, lat: -33.8594, height: 520 },
      BRIDGE_TARGET,
    ),
  },
  {
    id: "cbd",
    label: "CBD",
    center: [151.2093, -33.8688],
    zoom: 14.7,
    pitch: 70,
    bearing: 18,
    cesium: cesiumLookAtPose(
      { lng: 151.2162, lat: -33.8564, height: 860 },
      CAMERA_TARGETS.cbd,
    ),
  },
  {
    id: "bondi",
    label: "Bondi",
    center: [151.2748, -33.8906],
    zoom: 14.05,
    pitch: 68,
    bearing: -86,
    cesium: cesiumLookAtPose(
      { lng: 151.2924, lat: -33.8908, height: 720 },
      CAMERA_TARGETS.bondi,
    ),
  },
  {
    id: "airport",
    label: "Airport",
    center: [151.1772, -33.9464],
    zoom: 13.55,
    pitch: 66,
    bearing: -38,
    cesium: cesiumLookAtPose(
      { lng: 151.1928, lat: -33.9624, height: 980 },
      CAMERA_TARGETS.airport,
    ),
  },
];

export function cameraPresetById(id: string): CameraPreset | undefined {
  return CAMERA_PRESETS.find((preset) => preset.id === id);
}

/** Cesium pose for a named preset, falling back to the Harbour hero. */
export function cesiumPoseForPreset(
  preset: CameraPreset | null | undefined,
): CameraPreset["cesium"] {
  return preset?.cesium ?? CAMERA_PRESETS[0]!.cesium;
}
