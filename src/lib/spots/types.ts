import type { TransitMode } from "@/lib/transit/types";

export type SpotAspect =
  | "harbour-west"
  | "harbour-northwest"
  | "ocean-west"
  | "headland-west";

export type ReachVerdict = "golden" | "sunset" | "miss" | "unknown";

export interface SpotLeg {
  mode: TransitMode | "walk";
  /** Short label, e.g. "F1 Manly" or "Walk" */
  label: string;
  minutes: number;
}

export interface SunsetSpot {
  id: string;
  name: string;
  /** One-line why this catch works */
  blurb: string;
  lng: number;
  lat: number;
  aspect: SpotAspect;
  /** Best camera zoom when selected */
  zoom?: number;
  /** Curated PT+walk legs from CBD / Circular Quay origin */
  legs: SpotLeg[];
  /** Extra buffer for waits / transfers (minutes) */
  bufferMinutes: number;
}

export type SpotRoutingSource = "curated" | "tfnsw" | "estimate";

export interface SpotReachability {
  spotId: string;
  totalMinutes: number;
  walkMinutes: number;
  ptMinutes: number;
  bufferMinutes: number;
  distanceKm?: number | null;
  roughEstimate?: boolean;
  routingSource?: SpotRoutingSource;
  modesSummary?: string | null;
  arrivalAt?: string | null;
  liveLegs?: SpotLeg[];
  /** Arrival slack vs golden hour (positive = arrive early) */
  slackGoldenMinutes: number | null;
  slackSunsetMinutes: number | null;
  verdict: ReachVerdict;
  /** Plain-English line for the panel */
  summary: string;
  source: "demo" | "live";
}

export interface SpotsPayload {
  origin: { name: string; lng: number; lat: number };
  spots: SunsetSpot[];
  reachability: SpotReachability[];
  sunsetAt: string | null;
  goldenHourAt: string | null;
  source: "demo" | "live";
  updatedAt: number;
}
