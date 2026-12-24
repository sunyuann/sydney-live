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

export interface MarineSnapshot {
  sites: MarineSite[];
  source: "live" | "demo";
  updatedAt: number;
}

export interface MarineApiResponse extends MarineSnapshot {
  error?: string;
}
