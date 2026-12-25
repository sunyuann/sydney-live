export const RAINVIEWER_MAX_ZOOM = 7;
export const RAINVIEWER_MAPS_URL =
  "https://api.rainviewer.com/public/weather-maps.json";

export interface RainViewerFrame {
  time: number;
  path: string;
}

export interface RainViewerMaps {
  host?: string;
  radar?: {
    past?: RainViewerFrame[];
    nowcast?: RainViewerFrame[];
  };
  satellite?: unknown;
}

export interface RadarSnapshot {
  source: "live" | "unavailable";
  host: string;
  maxZoom: number;
  frames: RainViewerFrame[];
  latest: RainViewerFrame | null;
  attribution: string;
  stale?: boolean;
  reason?: string;
  updatedAt: number;
}

/** Keep only past radar frames. Nowcast/satellite were dropped in 2026. */
export function selectPastRadarFrames(
  maps: RainViewerMaps,
): RainViewerFrame[] {
  const past = maps.radar?.past ?? [];
  return past
    .filter(
      (frame) =>
        frame &&
        Number.isFinite(frame.time) &&
        typeof frame.path === "string" &&
        frame.path.length > 0,
    )
    .slice()
    .sort((a, b) => a.time - b.time);
}

export function rainviewerTileUrl(
  host: string,
  path: string,
  size = 256,
): string {
  const base = host.replace(/\/$/, "");
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}${clean}/${size}/{z}/{x}/{y}/2/1_1.png`;
}

export function rainviewerTileImageUrl(
  host: string,
  path: string,
  z: number,
  x: number,
  y: number,
  size = 256,
): string {
  return rainviewerTileUrl(host, path, size)
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

export function lngLatToTile(
  lng: number,
  lat: number,
  z: number,
): { x: number; y: number } {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return {
    x: Math.min(n - 1, Math.max(0, x)),
    y: Math.min(n - 1, Math.max(0, y)),
  };
}

export function tileBounds(
  z: number,
  x: number,
  y: number,
): { west: number; south: number; east: number; north: number } {
  const n = 2 ** z;
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const yToLat = (yy: number) =>
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * yy) / n))) * 180) / Math.PI;
  return { west, east, north: yToLat(y), south: yToLat(y + 1) };
}

export function tilesCoveringBbox(
  bbox: { west: number; south: number; east: number; north: number },
  z: number,
): { z: number; x: number; y: number }[] {
  const nw = lngLatToTile(bbox.west, bbox.north, z);
  const se = lngLatToTile(bbox.east, bbox.south, z);
  const tiles: { z: number; x: number; y: number }[] = [];
  for (let x = nw.x; x <= se.x; x++) {
    for (let y = nw.y; y <= se.y; y++) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}
