/** Zoom-aware sizes and short motion geometry for live map glyphs. */

export function zoomLerp(
  zoom: number,
  z0: number,
  z1: number,
  a: number,
  b: number,
): number {
  if (zoom <= z0) return a;
  if (zoom >= z1) return b;
  return a + ((zoom - z0) / (z1 - z0)) * (b - a);
}

export function offsetLngLat(
  lng: number,
  lat: number,
  bearingDeg: number,
  meters: number,
): [number, number] {
  const rad = (bearingDeg * Math.PI) / 180;
  const dLat = (Math.cos(rad) * meters) / 110540;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const dLng = (Math.sin(rad) * meters) / (111320 * Math.max(0.2, cosLat));
  return [lng + dLng, lat + dLat];
}

export function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

export interface GlyphSize {
  length: number;
  width: number;
}

export function capsuleSize(
  mode: "train" | "nsw_train" | "metro" | "light_rail",
  zoom: number,
  emphasis: boolean,
): GlyphSize {
  const wide =
    mode === "metro"
      ? { length: 9, width: 3.5 }
      : mode === "light_rail"
        ? { length: 8, width: 3 }
        : { length: 10, width: 3.5 };
  const close =
    mode === "metro"
      ? { length: 14, width: 5 }
      : mode === "light_rail"
        ? { length: 13, width: 4.5 }
        : { length: 16, width: 5.5 };
  const length = zoomLerp(zoom, 11.5, 13.5, wide.length, close.length);
  const width = zoomLerp(zoom, 11.5, 13.5, wide.width, close.width);
  const bump = emphasis ? 1.18 : 1;
  return { length: length * bump, width: width * bump };
}

export function ferrySize(zoom: number, emphasis: boolean): GlyphSize {
  const length = zoomLerp(zoom, 11.5, 13.5, 8, 13);
  const width = zoomLerp(zoom, 11.5, 13.5, 5, 8);
  const bump = emphasis ? 1.16 : 1;
  return { length: length * bump, width: width * bump };
}

export function busRadius(zoom: number, emphasis: boolean): number {
  const diameter = zoomLerp(zoom, 11.2, 13.6, 1.9, 4.6);
  return (emphasis ? diameter * 1.2 : diameter) / 2;
}

export function planeSize(zoom: number, emphasis: boolean): number {
  const size = zoomLerp(zoom, 11.2, 13.6, 14, 20);
  return emphasis ? size * 1.12 : size;
}

/** Short wake behind a vehicle, in metres, fading as several segments. */
export function wakeSegments(
  lng: number,
  lat: number,
  bearingDeg: number,
  lengthM: number,
  steps = 3,
): { path: [number, number][]; t: number }[] {
  const back = (bearingDeg + 180) % 360;
  const out: { path: [number, number][]; t: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * lengthM;
    const b = ((i + 1) / steps) * lengthM;
    out.push({
      path: [
        offsetLngLat(lng, lat, back, a),
        offsetLngLat(lng, lat, back, b),
      ],
      t: i / Math.max(1, steps - 1),
    });
  }
  return out;
}

export function ferryWake(
  lng: number,
  lat: number,
  bearingDeg: number,
  lengthM: number,
): [number, number][][] {
  const back = (bearingDeg + 180) % 360;
  const left = (back - 22 + 360) % 360;
  const right = (back + 22) % 360;
  return [
    [ [lng, lat], offsetLngLat(lng, lat, left, lengthM) ],
    [ [lng, lat], offsetLngLat(lng, lat, right, lengthM) ],
  ];
}

export function taperedTrail(
  lng: number,
  lat: number,
  headingDeg: number,
  lengthM: number,
  steps = 7,
): { path: [number, number][]; t: number }[] {
  return wakeSegments(lng, lat, headingDeg, lengthM, steps);
}
