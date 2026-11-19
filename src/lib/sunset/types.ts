export type SunsetGrade = "Poor" | "Fair" | "Good" | "Great" | "Epic";

export interface CloudLayers {
  /** 0–100 total cloud cover */
  total: number;
  low: number;
  mid: number;
  high: number;
}

export interface SunsetForecast {
  /** 0–100 */
  score: number;
  grade: SunsetGrade;
  /** Plain-English reason from cloud type/placement */
  reason: string;
  /** ISO times in Sydney local sense via Date */
  sunsetAt: string;
  goldenHourAt: string;
  /** ms remaining; negative if past */
  msToSunset: number;
  msToGoldenHour: number;
  clouds: CloudLayers;
  source: "live" | "demo";
  updatedAt: number;
}
