import type { MarineSnapshot } from "./types";

export function buildDemoMarine(at = Date.now()): MarineSnapshot {
  return {
    source: "demo",
    updatedAt: at,
    sites: [
      {
        id: "bondi",
        name: "Bondi",
        lat: -33.891,
        lng: 151.277,
        waveHeightM: 1.2,
        wavePeriodS: 8.4,
        swellHeightM: 1.1,
        swellPeriodS: 9.2,
        swellDirectionDeg: 168,
        seaTempC: 21.4,
        windKmh: 18,
        windGustKmh: 28,
        windDirDeg: 150,
      },
      {
        id: "harbour",
        name: "Sydney Harbour",
        lat: -33.848,
        lng: 151.268,
        waveHeightM: 0.4,
        wavePeriodS: 4.1,
        swellHeightM: 0.3,
        swellPeriodS: 5.0,
        swellDirectionDeg: 140,
        seaTempC: 21.1,
        windKmh: 12,
        windGustKmh: 18,
        windDirDeg: 145,
      },
    ],
    hourly: Array.from({ length: 12 }, (_, i) => ({
      time: new Date(at + i * 3600_000).toISOString(),
      seaSurfaceTempC: 21.1,
      seaLevelMslM: Math.sin(i / 2) * 0.4,
    })),
    modelled: true,
  };
}
