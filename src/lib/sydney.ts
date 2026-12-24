/** Sydney Harbour / CBD defaults for the Stage 1 city map. */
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
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";
