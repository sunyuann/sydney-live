import type { TransitMode } from "./types";

type LngLat = [number, number];

function offsetLngLat(
  lng: number,
  lat: number,
  eastM: number,
  northM: number,
): LngLat {
  const dLat = northM / 111_320;
  const dLng = eastM / (111_320 * Math.cos((lat * Math.PI) / 180));
  return [lng + dLng, lat + dLat];
}

/** Forward (bearing) and right unit vectors in local metres. */
function basis(bearingDeg: number): { fx: number; fy: number; rx: number; ry: number } {
  const rad = (bearingDeg * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fy = Math.cos(rad);
  return { fx, fy, rx: fy, ry: -fx };
}

function ellipseRing(
  lng: number,
  lat: number,
  bearingDeg: number,
  halfLenM: number,
  halfWidM: number,
  segments = 14,
): LngLat[] {
  const { fx, fy, rx, ry } = basis(bearingDeg);
  const pts: LngLat[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const along = Math.cos(a) * halfLenM;
    const across = Math.sin(a) * halfWidM;
    pts.push(
      offsetLngLat(
        lng,
        lat,
        fx * along + rx * across,
        fy * along + ry * across,
      ),
    );
  }
  pts.push(pts[0]!);
  return pts;
}

function chevron(
  lng: number,
  lat: number,
  bearingDeg: number,
  lengthM: number,
  widthM: number,
): LngLat[] {
  const { fx, fy, rx, ry } = basis(bearingDeg);
  const nose = offsetLngLat(lng, lat, fx * lengthM, fy * lengthM);
  const left = offsetLngLat(
    lng,
    lat,
    -fx * lengthM * 0.55 + rx * widthM,
    -fy * lengthM * 0.55 + ry * widthM,
  );
  const right = offsetLngLat(
    lng,
    lat,
    -fx * lengthM * 0.55 - rx * widthM,
    -fy * lengthM * 0.55 - ry * widthM,
  );
  const notch = offsetLngLat(lng, lat, -fx * lengthM * 0.15, -fy * lengthM * 0.15);
  return [nose, left, notch, right, nose];
}

function diamond(
  lng: number,
  lat: number,
  bearingDeg: number,
  halfM: number,
): LngLat[] {
  const { fx, fy, rx, ry } = basis(bearingDeg);
  return [
    offsetLngLat(lng, lat, fx * halfM, fy * halfM),
    offsetLngLat(lng, lat, rx * halfM * 0.65, ry * halfM * 0.65),
    offsetLngLat(lng, lat, -fx * halfM, -fy * halfM),
    offsetLngLat(lng, lat, -rx * halfM * 0.65, -ry * halfM * 0.65),
    offsetLngLat(lng, lat, fx * halfM, fy * halfM),
  ];
}

export function shapeForVehicle(
  mode: TransitMode,
  lng: number,
  lat: number,
  bearingDeg: number | null,
): LngLat[] {
  const bearing = bearingDeg ?? 0;
  switch (mode) {
    case "train":
      return ellipseRing(lng, lat, bearing, 55, 16);
    case "metro":
      return diamond(lng, lat, bearing, 42);
    case "light_rail":
      return ellipseRing(lng, lat, bearing, 48, 12);
    case "ferry":
      return chevron(lng, lat, bearing, 50, 28);
    case "bus":
      return ellipseRing(lng, lat, bearing, 38, 18);
    default:
      return ellipseRing(lng, lat, bearing, 30, 14);
  }
}

export function bloomRadiusM(mode: TransitMode): number {
  switch (mode) {
    case "ferry":
      return 90;
    case "train":
    case "metro":
      return 75;
    case "light_rail":
      return 65;
    case "bus":
    default:
      return 55;
  }
}
