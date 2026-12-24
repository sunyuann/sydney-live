/** Iconic Sydney pins for glow markers (WGS84). */
export const LANDMARKS = [
  {
    id: "opera-house",
    name: "Opera House",
    coordinates: [151.2153, -33.8568] as [number, number],
    color: "#fff0d8",
    glow: "#ffb060",
  },
  {
    id: "harbour-bridge",
    name: "Harbour Bridge",
    coordinates: [151.2108, -33.8523] as [number, number],
    color: "#ffe8c8",
    glow: "#ff9a40",
  },
  {
    id: "cbd",
    name: "CBD",
    coordinates: [151.2093, -33.8688] as [number, number],
    color: "#ffd090",
    glow: "#f0a060",
  },
] as const;

export type Landmark = (typeof LANDMARKS)[number];
