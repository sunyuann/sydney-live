/** Transit modes shown on the Stage 2 live layer. */
export type TransitMode = "train" | "metro" | "light_rail" | "ferry" | "bus";

export const TRANSIT_MODES: TransitMode[] = [
  "train",
  "metro",
  "light_rail",
  "ferry",
  "bus",
];

export type SourceStatus = "ok" | "degraded" | "error" | "demo";

export interface Vehicle {
  id: string;
  mode: TransitMode;
  route: string;
  destination: string;
  /** WGS84 */
  lng: number;
  lat: number;
  /** Degrees clockwise from north; optional */
  bearing: number | null;
  /** Schedule delay in seconds; positive = late */
  delaySec: number;
  updatedAt: number;
}

export interface TransitSourceReport {
  id: string;
  mode: TransitMode;
  status: SourceStatus;
  vehicleCount: number;
  updatedAt: number;
  error?: string;
}

export interface TransitSnapshot {
  at: number;
  mode: "demo" | "live" | "mixed";
  vehicles: Vehicle[];
  sources: TransitSourceReport[];
  /** Aggregated for cityMood.networkHealth */
  networkHealth: "demo" | "healthy" | "degraded" | "offline";
}

export type ModeVisibility = Record<TransitMode, boolean>;

export const DEFAULT_MODE_VISIBILITY: ModeVisibility = {
  train: true,
  metro: true,
  light_rail: true,
  ferry: true,
  bus: true,
};
