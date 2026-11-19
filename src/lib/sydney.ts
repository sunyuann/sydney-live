/** Sydney Harbour / CBD defaults for the Stage 1 drone view. */
export const SYDNEY = {
  lat: -33.8568,
  lng: 151.2153,
  /** Harbour-facing CBD frame after intro. */
  mapCenter: [151.212, -33.861] as [number, number],
  defaultZoom: 14.2,
  /** Softer cinematic pitch. */
  defaultPitch: 46,
  defaultBearing: -16,
  /** Intro ends by easing into this city camera. */
  cityArrival: {
    center: [151.2115, -33.862] as [number, number],
    zoom: 14.35,
    pitch: 48,
    bearing: -18,
    duration: 5600,
  },
  /** Wide harbour hold used as the pre-arrival camera (matches intro pull-back). */
  harbourOverview: {
    center: [151.2155, -33.854] as [number, number],
    zoom: 12.9,
    pitch: 38,
    bearing: -8,
  },
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";
