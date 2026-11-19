/** Sydney Harbour / CBD defaults for the Stage 1 drone view. */
export const SYDNEY = {
  lat: -33.8568,
  lng: 151.2153,
  /** Harbour-facing CBD frame after intro. */
  mapCenter: [151.2115, -33.8625] as [number, number],
  defaultZoom: 14.35,
  /** Softer than the original aggressive drone pitch. */
  defaultPitch: 48,
  defaultBearing: -18,
  /** Intro ends by easing into this city camera. */
  cityArrival: {
    center: [151.2115, -33.8625] as [number, number],
    zoom: 14.35,
    pitch: 48,
    bearing: -18,
    duration: 3200,
  },
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";
