export type HazardKind =
  | "incident"
  | "roadwork"
  | "majorevent"
  | "flood"
  | "fire";

export interface TrafficCamera {
  id: string;
  title: string;
  view: string;
  direction: string;
  region: string;
  href: string | null;
  lat: number;
  lng: number;
  pageUrl: string;
}

export interface TrafficHazard {
  id: string;
  kind: HazardKind;
  headline: string;
  advice: string;
  category: string;
  lat: number;
  lng: number;
}

export interface TrafficSnapshot {
  source: "live" | "unavailable";
  keyed: boolean;
  updatedAt: number;
  cameras: TrafficCamera[];
  hazards: TrafficHazard[];
  reason?: string;
  stale?: boolean;
  stillsAvailable?: boolean;
}
