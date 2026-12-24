export type TimeOfDay = "dawn" | "day" | "golden" | "dusk" | "night";

/** Placeholder until Open-Meteo lands in a later stage. */
export type WeatherPlaceholder = "clear" | "cloud" | "rain" | "unknown";

/** Populated by Stage 2 transit aggregate (`/api/transit`). */
export type NetworkHealth = "demo" | "healthy" | "degraded" | "offline";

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
  weather: WeatherPlaceholder;
  /** Reserved for a later sunset-score stage. */
  sunsetScore: number | null;
  networkHealth: NetworkHealth;
  atmosphere: CityAtmosphere;
}

export type CityMoodListener = (mood: CityMood) => void;
