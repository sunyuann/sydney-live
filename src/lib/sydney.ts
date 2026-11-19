/** Sydney Harbour / CBD defaults for the Stage 1 drone view. */
export const SYDNEY = {
  lat: -33.8568,
  lng: 151.2153,
  /** Slightly inland so the CBD tower field fills the frame. */
  mapCenter: [151.2093, -33.8688] as [number, number],
  defaultZoom: 15.2,
  defaultPitch: 62,
  defaultBearing: -28,
  timezone: "Australia/Sydney",
} as const;

export const OPENFREEMAP_DARK_STYLE =
  "https://tiles.openfreemap.org/styles/dark";
