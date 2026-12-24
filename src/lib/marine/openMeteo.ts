import type { MarineSite, MarineSnapshot } from "./types";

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
  sea_surface_temperature?: number;
}

interface MarineBlock {
  current?: MarineCurrent;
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
      "sea_surface_temperature",
    ].join(","),
  );
  url.searchParams.set("timezone", "Australia/Sydney");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo Marine HTTP ${res.status}`);

  const raw = (await res.json()) as MarineBlock | MarineBlock[];
  const blocks = Array.isArray(raw) ? raw : [raw];

  const sites: MarineSite[] = SITES.map((site, i) => {
    const cur = blocks[i]?.current ?? blocks[0]?.current;
    return {
      ...site,
      waveHeightM: n(cur?.wave_height, 1),
      wavePeriodS: n(cur?.wave_period, 7),
      swellHeightM: n(cur?.swell_wave_height, 0.9),
      swellPeriodS: n(cur?.swell_wave_period, 8),
      seaTempC: n(cur?.sea_surface_temperature, 21),
    };
  });

  return { sites, source: "live", updatedAt: Date.now() };
}
