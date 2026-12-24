/** Sydney Harbour / CBD defaults, plus Stage 6 whole-of-Sydney hero framing. */
export const SYDNEY = {
  lat: -33.8568,
  lng: 151.2153,
  /** Harbour-facing CBD frame. */
  mapCenter: [151.212, -33.861] as [number, number],
  defaultZoom: 14.2,
  /** Softer cinematic pitch. */
  defaultPitch: 46,
  defaultBearing: -16,
  /** First-paint city camera. */
  cityArrival: {
    center: [151.2115, -33.862] as [number, number],
    zoom: 14.35,
    pitch: 48,
    bearing: -18,
    duration: 5600,
  },
  /**
   * Stage 6 panoramic hero — harbour, Opera House, Bridge, CBD, Barangaroo,
   * North Shore, and a look toward the eastern beaches.
   */
  heroArrival: {
    center: [151.214, -33.856] as [number, number],
    zoom: 13.55,
    pitch: 76,
    bearing: -32,
    duration: 4200,
  },
  /**
   * Cesium hero over Cremorne / Neutral Bay looking SW at Opera House,
   * Harbour Bridge, Circular Quay, and the CBD skyline.
   * Heading/pitch are filled from CAMERA_PRESETS[0] at runtime via look-at math;
   * these numbers match that pose for first paint.
   */
  cesiumHero: {
    lng: 151.2418,
    lat: -33.8456,
    height: 1620,
    headingDeg: 240.59,
    pitchDeg: -26.22,
  },
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";

/** Greater Sydney bbox used to keep live GTFS-RT payloads map-sized. */
export const SYDNEY_BBOX = {
  west: 150.52,
  south: -34.28,
  east: 151.48,
  north: -33.32,
} as const;

export function inSydneyBbox(lng: number, lat: number): boolean {
  return (
    lng >= SYDNEY_BBOX.west &&
    lng <= SYDNEY_BBOX.east &&
    lat >= SYDNEY_BBOX.south &&
    lat <= SYDNEY_BBOX.north
  );
}
