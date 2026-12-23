export interface Aircraft {
  id: string;
  callsign: string;
  type: string;
  registration: string;
  lng: number;
  lat: number;
  /** Metres above sea level */
  altitudeM: number;
  headingDeg: number | null;
  speedKt: number | null;
  /** Feet per minute; positive = climb */
  vertRateFpm: number | null;
  onGround: boolean;
}

export type FlightSource = "live" | "demo" | "stale";

export interface FlightSnapshot {
  at: number;
  source: FlightSource;
  aircraft: Aircraft[];
  error?: string;
}
