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
    center: [151.212, -33.861] as [number, number],
    zoom: 14.2,
    pitch: 46,
    bearing: -16,
    duration: 4800,
  },
  /** Wide harbour hold used as the pre-arrival camera. */
  harbourOverview: {
    center: [151.2145, -33.8555] as [number, number],
    zoom: 13.55,
    pitch: 40,
    bearing: -10,
  },
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";
