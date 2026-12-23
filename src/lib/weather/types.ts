import type { WeatherCondition } from "@/lib/cityMood";

export interface WeatherSnapshot {
  condition: WeatherCondition;
  /** Human label, e.g. "Partly cloudy" */
  label: string;
  tempC: number;
  feelsLikeC: number;
  windKmh: number;
  windDirDeg: number;
  /** 0–100 total cloud cover */
  cloudCover: number;
  cloudCoverLow: number;
  cloudCoverMid: number;
  cloudCoverHigh: number;
  precipitationMm: number;
  /** Metres; Open-Meteo visibility */
  visibilityM: number;
  uvIndex: number;
  source: "live" | "demo";
  updatedAt: number;
}

export interface WeatherApiResponse extends WeatherSnapshot {
  error?: string;
}
