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

/** Cinematic open-world camera marks around Sydney. */
export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "harbour",
    label: "Harbour",
    center: [151.216, -33.854],
    zoom: 13.55,
    pitch: 76,
    bearing: -32,
    cesium: {
      lng: 151.236,
      lat: -33.868,
      height: 1450,
      headingDeg: 322,
      pitchDeg: -11,
    },
  },
  {
    id: "bridge",
    label: "Bridge",
    center: [151.2108, -33.8528],
    zoom: 14.55,
    pitch: 72,
    bearing: -38,
    cesium: {
      lng: 151.216,
      lat: -33.856,
      height: 620,
      headingDeg: 328,
      pitchDeg: -14,
    },
  },
  {
    id: "cbd",
    label: "CBD",
    center: [151.2094, -33.8672],
    zoom: 14.7,
    pitch: 70,
    bearing: -16,
    cesium: {
      lng: 151.213,
      lat: -33.874,
      height: 780,
      headingDeg: 12,
      pitchDeg: -16,
    },
  },
  {
    id: "bondi",
    label: "Bondi",
    center: [151.2748, -33.8906],
    zoom: 14.05,
    pitch: 68,
    bearing: 34,
    cesium: {
      lng: 151.284,
      lat: -33.896,
      height: 980,
      headingDeg: 308,
      pitchDeg: -14,
    },
  },
  {
    id: "airport",
    label: "Airport",
    center: [151.1772, -33.9464],
    zoom: 13.55,
    pitch: 66,
    bearing: -8,
    cesium: {
      lng: 151.186,
      lat: -33.958,
      height: 1280,
      headingDeg: 338,
      pitchDeg: -13,
    },
  },
];

export function cameraPresetById(id: string): CameraPreset | undefined {
  return CAMERA_PRESETS.find((preset) => preset.id === id);
}
