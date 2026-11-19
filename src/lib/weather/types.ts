import type { WeatherCondition } from "@/lib/cityMood";

export interface WeatherSnapshot {
  condition: WeatherCondition;
  /** Human label, e.g. "Partly cloudy" */
  label: string;
  tempC: number;
  feelsLikeC: number;
  windKmh: number;
  windDirDeg: number;
  source: "live" | "demo";
  updatedAt: number;
}

export interface WeatherApiResponse extends WeatherSnapshot {
  error?: string;
}
