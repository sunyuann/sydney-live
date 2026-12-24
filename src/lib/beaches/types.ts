export type BeachRating = "Good" | "Fair" | "Poor" | "Bad" | "Unknown";

export interface BeachSite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rating: BeachRating;
  ratingScore: number | null;
  forecast: string;
  sampledAt: string | null;
  guidance: string;
}

export interface BeachSnapshot {
  source: "live" | "unavailable";
  updatedAt: number;
  sites: BeachSite[];
  reason?: string;
}
