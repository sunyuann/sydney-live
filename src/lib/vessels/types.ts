export type VesselKind =
  | "tug"
  | "ferry"
  | "passenger"
  | "cargo"
  | "pleasure"
  | "yacht"
  | "other";

export interface HarbourVessel {
  mmsi: number;
  name: string | null;
  kind: VesselKind;
  typeCode: number | null;
  lat: number;
  lon: number;
  sogKn: number | null;
  headingDeg: number | null;
  cogDeg: number | null;
  destination: string | null;
  lengthM: number | null;
  beamM: number | null;
  lastSeenAt: number;
  ageMs: number;
}

export interface VesselSnapshot {
  source: "live" | "unavailable";
  attribution: string;
  updatedAt: number;
  vessels: HarbourVessel[];
  stale: boolean;
  reason?: string;
  connected: boolean;
}

export interface AisStreamEvent {
  type?: string;
  mmsi?: number;
  msg_type?: string;
  lat?: number;
  lon?: number;
  time?: string;
  message?: Record<string, unknown>;
  name?: string;
}
