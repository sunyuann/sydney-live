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
    center: [151.228, -33.868] as [number, number],
    zoom: 11.35,
    pitch: 52,
    bearing: -28,
    duration: 4200,
  },
  /** Cesium camera looking NW across the harbour toward the CBD / North Shore. */
  cesiumHero: {
    lng: 151.318,
    lat: -33.972,
    height: 8200,
    headingDeg: 328,
    pitchDeg: -27,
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
