import type { CloudLayers } from "@/lib/sunset/types";

export type SkyGrade = "Poor" | "Fair" | "Good" | "Great" | "Epic";

export type SkyEventKind =
  | "firstLight"
  | "sunrise"
  | "goldenAm"
  | "goldenPm"
  | "sunset"
  | "blueHour";

export interface SkyAtmosphere {
  humidity: number;
  visibilityM: number;
  precipitationMm: number;
}

export interface SkyScore {
  score: number;
  grade: SkyGrade;
  reason: string;
}

export interface SkyWindows {
  firstLightAt: string;
  sunriseAt: string;
  goldenAmStartAt: string;
  goldenAmEndAt: string;
  goldenPmAt: string;
  sunsetAt: string;
  blueHourStartAt: string;
  blueHourEndAt: string;
  dayKey: string;
}

export interface SkyEvent {
  kind: SkyEventKind;
  at: string;
  label: string;
  dayKey: string;
  tomorrow: boolean;
}

export interface SkyForecast {
  source: "live" | "unavailable";
  updatedAt: number;
  clouds: CloudLayers;
  atmosphere: SkyAtmosphere;
  sunrise: SkyScore;
  sunset: SkyScore;
  today: SkyWindows;
  tomorrow: SkyWindows;
  nextEvent: SkyEvent;
  featuredSunrise: SkyWindows;
  featuredSunset: SkyWindows;
  reason?: string;
}
