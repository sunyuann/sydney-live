export interface MarineSite {
  id: "bondi" | "harbour";
  name: string;
  lat: number;
  lng: number;
  waveHeightM: number;
  wavePeriodS: number;
  swellHeightM: number;
  swellPeriodS: number;
  swellDirectionDeg: number;
  seaTempC: number;
  windKmh: number;
  windGustKmh: number;
  windDirDeg: number;
}

export interface MarineHourPoint {
  time: string;
  seaSurfaceTempC: number | null;
  seaLevelMslM: number | null;
}

export interface MarineSnapshot {
  sites: MarineSite[];
  source: "live" | "demo";
  updatedAt: number;
  /** Open-Meteo marine model, ~8 km. Estimated / modelled, not a gauge. */
  hourly?: MarineHourPoint[];
  modelled?: boolean;
}

export interface MarineApiResponse extends MarineSnapshot {
  error?: string;
}
