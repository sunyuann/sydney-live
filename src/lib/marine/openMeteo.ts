import type { MarineHourPoint, MarineSite, MarineSnapshot } from "./types";

const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";

const SITES: { id: MarineSite["id"]; name: string; lat: number; lng: number }[] =
  [
    { id: "bondi", name: "Bondi", lat: -33.891, lng: 151.277 },
    { id: "harbour", name: "Sydney Harbour", lat: -33.848, lng: 151.268 },
  ];

interface MarineCurrent {
  wave_height?: number;
  wave_period?: number;
  swell_wave_height?: number;
  swell_wave_period?: number;
  swell_wave_direction?: number;
  wind_wave_height?: number;
  sea_surface_temperature?: number;
}

/** Harbour coords snap to the ocean marine cell; show local wind chop instead of ocean wave height. */
export function harbourChopHeightM(current: MarineCurrent | undefined): number {
  const windWave = current?.wind_wave_height;
  if (windWave != null && Number.isFinite(Number(windWave))) {
    return Math.round(Number(windWave) * 100) / 100;
  }
  const wave = current?.wave_height;
  if (wave != null && Number.isFinite(Number(wave))) {
    return Math.min(0.8, Math.round(Number(wave) * 100) / 100);
  }
  return 0.4;
}

interface MarineBlock {
  current?: MarineCurrent;
  hourly?: {
    time?: string[];
    sea_surface_temperature?: (number | null)[];
    sea_level_height_msl?: (number | null)[];
  };
}

function n(v: number | undefined, fallback: number): number {
  if (v == null || Number.isNaN(Number(v))) return fallback;
  return Math.round(Number(v) * 100) / 100;
}

export async function fetchOpenMeteoMarine(): Promise<MarineSnapshot> {
  const url = new URL(MARINE_URL);
  url.searchParams.set("latitude", SITES.map((s) => s.lat).join(","));
  url.searchParams.set("longitude", SITES.map((s) => s.lng).join(","));
  url.searchParams.set(
    "current",
    [
      "wave_height",
      "wave_period",
      "swell_wave_height",
      "swell_wave_period",
      "swell_wave_direction",
      "wind_wave_height",
      "sea_surface_temperature",
    ].join(","),
  );
  url.searchParams.set(
    "hourly",
    ["sea_surface_temperature", "sea_level_height_msl"].join(","),
  );
  url.searchParams.set("forecast_days", "2");
  url.searchParams.set("timezone", "Australia/Sydney");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo Marine HTTP ${res.status}`);

  const raw = (await res.json()) as MarineBlock | MarineBlock[];
  const blocks = Array.isArray(raw) ? raw : [raw];

  const wind = await fetchHarbourWind().catch(() => ({
    windKmh: 14,
    windGustKmh: 22,
    windDirDeg: 160,
  }));

  const sites: MarineSite[] = SITES.map((site, i) => {
    const cur = blocks[i]?.current ?? blocks[0]?.current;
    return {
      ...site,
      waveHeightM:
        site.id === "harbour" ? harbourChopHeightM(cur) : n(cur?.wave_height, 1),
      wavePeriodS: n(cur?.wave_period, 7),
      swellHeightM: n(cur?.swell_wave_height, 0.9),
      swellPeriodS: n(cur?.swell_wave_period, 8),
      swellDirectionDeg: n(cur?.swell_wave_direction, 160),
      seaTempC: n(cur?.sea_surface_temperature, 21),
      windKmh: wind.windKmh,
      windGustKmh: wind.windGustKmh,
      windDirDeg: wind.windDirDeg,
    };
  });

  const hourlyBlock = blocks[1]?.hourly ?? blocks[0]?.hourly;
  const hourly: MarineHourPoint[] = (hourlyBlock?.time ?? []).slice(0, 24).map(
    (time, i) => ({
      time,
      seaSurfaceTempC:
        hourlyBlock?.sea_surface_temperature?.[i] != null
          ? n(hourlyBlock.sea_surface_temperature[i] ?? undefined, 21)
          : null,
      seaLevelMslM:
        hourlyBlock?.sea_level_height_msl?.[i] != null
          ? n(hourlyBlock.sea_level_height_msl[i] ?? undefined, 0)
          : null,
    }),
  );

  return { sites, source: "live", updatedAt: Date.now(), hourly, modelled: true };
}

async function fetchHarbourWind(): Promise<{
  windKmh: number;
  windGustKmh: number;
  windDirDeg: number;
}> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", "-33.86");
  url.searchParams.set("longitude", "151.27");
  url.searchParams.set(
    "current",
    "wind_speed_10m,wind_gusts_10m,wind_direction_10m",
  );
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Australia/Sydney");
  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo wind HTTP ${res.status}`);
  const data = (await res.json()) as {
    current?: {
      wind_speed_10m?: number;
      wind_gusts_10m?: number;
      wind_direction_10m?: number;
    };
  };
  return {
    windKmh: Math.round(n(data.current?.wind_speed_10m, 14)),
    windGustKmh: Math.round(n(data.current?.wind_gusts_10m, 22)),
    windDirDeg: Math.round(n(data.current?.wind_direction_10m, 160)),
  };
}
