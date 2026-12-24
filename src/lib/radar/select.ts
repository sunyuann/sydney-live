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
