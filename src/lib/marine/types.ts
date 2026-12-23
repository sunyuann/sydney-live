export interface MarineSite {
  id: "bondi" | "harbour";
  name: string;
  lat: number;
  lng: number;
  waveHeightM: number;
  wavePeriodS: number;
  swellHeightM: number;
  swellPeriodS: number;
  seaTempC: number;
}

export interface MarineSnapshot {
  sites: MarineSite[];
  source: "live" | "demo";
  updatedAt: number;
}

export interface MarineApiResponse extends MarineSnapshot {
  error?: string;
}
