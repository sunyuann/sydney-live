export type TimeOfDay = "dawn" | "day" | "golden" | "dusk" | "night";

/** Coarse sky bucket used for map mood (Open-Meteo / demo). */
export type WeatherCondition = "clear" | "cloud" | "rain" | "unknown";

/** @deprecated alias — prefer WeatherCondition */
export type WeatherPlaceholder = WeatherCondition;

/** Populated by Stage 2 transit aggregate (`/api/transit`). */
export type NetworkHealth = "demo" | "healthy" | "degraded" | "offline";

export type SunsetGrade = "Poor" | "Fair" | "Good" | "Great" | "Epic";

export interface WeatherNow {
  condition: WeatherCondition;
  label: string;
  tempC: number;
  feelsLikeC: number;
  windKmh: number;
  windDirDeg: number;
  cloudCover?: number;
  cloudCoverLow?: number;
  cloudCoverMid?: number;
  cloudCoverHigh?: number;
  precipitationMm?: number;
  visibilityM?: number;
  uvIndex?: number;
  source: "live" | "demo";
  updatedAt: number;
}

/** Stage 4 sunset predictor snapshot. */
export interface SunsetNow {
  score: number;
  grade: SunsetGrade;
  reason: string;
  sunsetAt: string;
  goldenHourAt: string;
  msToSunset: number;
  msToGoldenHour: number;
  source: "live" | "demo";
  updatedAt: number;
}

export interface CityAtmosphere {
  /** Short human label for UI / future sound mode. */
  label: string;
  /** 0–1 ambient sky wash strength. */
  ambientIntensity: number;
  /** 0–1 warm (golden) vs cool (night) bias. */
  glowWarmth: number;
  skyTint: string;
  horizonTint: string;
  buildingTint: string;
  overlayTint: string;
}

export interface CityMood {
  at: Date;
  lat: number;
  lng: number;
  timeOfDay: TimeOfDay;
  /** Degrees above horizon; negative = below. */
  solarElevationDeg: number;
  /** Degrees clockwise from north. */
  solarAzimuthDeg: number;
  /** Coarse condition for atmosphere / map greying. */
  weather: WeatherCondition;
  /** Live or demo observation detail (Stage 3). */
  weatherNow: WeatherNow | null;
  /** 0–100 sunset quality score (Stage 4). */
  sunsetScore: number | null;
  /** Full predictor detail (Stage 4). */
  sunsetNow: SunsetNow | null;
  networkHealth: NetworkHealth;
  atmosphere: CityAtmosphere;
}

export type CityMoodListener = (mood: CityMood) => void;
