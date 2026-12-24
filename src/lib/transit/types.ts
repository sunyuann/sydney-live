/** Transit modes shown on the Stage 2/6 live layer. */
export type TransitMode =
  | "train"
  | "nsw_train"
  | "metro"
  | "light_rail"
  | "ferry"
  | "bus";

export const TRANSIT_MODES: TransitMode[] = [
  "train",
  "nsw_train",
  "metro",
  "light_rail",
  "ferry",
  "bus",
];

export interface TransitAlert {
  id: string;
  source: string;
  header: string;
  description: string;
}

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
  /** Ground speed in km/h when the feed provides it */
  speedKmh: number | null;
  /** Schedule delay in seconds; positive = late */
  delaySec: number;
  updatedAt: number;
  tripId?: string | null;
  nextStopId?: string | null;
  nextStopName?: string | null;
  nextStopEtaMin?: number | null;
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
  alerts: TransitAlert[];
  /** True when TFNSW_API_KEY is configured on the server. */
  keyed: boolean;
  /** Aggregated for cityMood.networkHealth */
  networkHealth: "demo" | "healthy" | "degraded" | "offline";
}

export type ModeVisibility = Record<TransitMode, boolean>;

export const DEFAULT_MODE_VISIBILITY: ModeVisibility = {
  train: true,
  nsw_train: true,
  metro: true,
  light_rail: true,
  ferry: true,
  bus: true,
};
