/** Iconic Sydney pins for glow markers (WGS84). */
export const LANDMARKS = [
  {
    id: "opera-house",
    name: "Opera House",
    coordinates: [151.2153, -33.8568] as [number, number],
    color: "#e8f4ff",
    glow: "#7ec8ff",
  },
  {
    id: "harbour-bridge",
    name: "Harbour Bridge",
    coordinates: [151.2108, -33.8523] as [number, number],
    color: "#d4e8f0",
    glow: "#5ad4c0",
  },
  {
    id: "cbd",
    name: "CBD",
    coordinates: [151.2093, -33.8688] as [number, number],
    color: "#f0e8d8",
    glow: "#f0a060",
  },
] as const;

export type Landmark = (typeof LANDMARKS)[number];
