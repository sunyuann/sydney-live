import { getTimes } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import { scoreSunsetFromClouds } from "./score";
import type { CloudLayers, SunsetForecast } from "./types";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

interface HourlyBlock {
  time?: string[];
  cloud_cover?: number[];
  cloud_cover_low?: number[];
  cloud_cover_mid?: number[];
  cloud_cover_high?: number[];
}

interface CurrentBlock {
  cloud_cover?: number;
  cloud_cover_low?: number;
  cloud_cover_mid?: number;
  cloud_cover_high?: number;
}

interface OpenMeteoCloudResponse {
  current?: CurrentBlock;
  hourly?: HourlyBlock;
}

function pickCloudsNearSunset(
  hourly: HourlyBlock | undefined,
  sunset: Date,
  current: CurrentBlock | undefined,
): CloudLayers {
  if (hourly?.time?.length) {
    const target = sunset.getTime();
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < hourly.time.length; i++) {
      const t = new Date(hourly.time[i]!).getTime();
      const d = Math.abs(t - target);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    // Prefer samples within ~2h of sunset
    if (bestDist <= 2.5 * 3_600_000) {
      return {
        total: num(hourly.cloud_cover?.[bestIdx], 50),
        low: num(hourly.cloud_cover_low?.[bestIdx], 30),
        mid: num(hourly.cloud_cover_mid?.[bestIdx], 30),
        high: num(hourly.cloud_cover_high?.[bestIdx], 30),
      };
    }
  }

  return {
    total: num(current?.cloud_cover, 50),
    low: num(current?.cloud_cover_low, 30),
    mid: num(current?.cloud_cover_mid, 30),
    high: num(current?.cloud_cover_high, 30),
  };
}

function num(v: number | undefined, fallback: number): number {
  if (v == null || Number.isNaN(Number(v))) return fallback;
  return Math.max(0, Math.min(100, Math.round(Number(v))));
}

/**
 * Fetch cloud-layer profile from Open-Meteo and score tonight's sunset.
 */
export async function fetchOpenMeteoSunset(
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
  at = new Date(),
): Promise<SunsetForecast> {
  const times = getTimes(at, lat, lng);
  let sunset = times.sunset ?? new Date(at.getTime() + 3_600_000);
  let golden = times.goldenHour ?? new Date(sunset.getTime() - 35 * 60_000);
  // If we're already past sunset, score tomorrow evening
  if (sunset.getTime() < at.getTime() - 30 * 60_000) {
    const tomorrow = new Date(at.getTime() + 24 * 3_600_000);
    const t2 = getTimes(tomorrow, lat, lng);
    sunset = t2.sunset ?? new Date(tomorrow.getTime() + 12 * 3_600_000);
    golden = t2.goldenHour ?? new Date(sunset.getTime() - 35 * 60_000);
  }

  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set(
    "current",
    "cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high",
  );
  url.searchParams.set(
    "hourly",
    "cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high",
  );
  url.searchParams.set("timezone", "Australia/Sydney");
  url.searchParams.set("forecast_days", "2");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo clouds HTTP ${res.status}`);

  const data = (await res.json()) as OpenMeteoCloudResponse;
  const clouds = pickCloudsNearSunset(data.hourly, sunset, data.current);
  const { score, grade, reason } = scoreSunsetFromClouds(clouds);
  const now = at.getTime();

  return {
    score,
    grade,
    reason,
    sunsetAt: sunset.toISOString(),
    goldenHourAt: golden.toISOString(),
    msToSunset: sunset.getTime() - now,
    msToGoldenHour: golden.getTime() - now,
    clouds,
    source: "live",
    updatedAt: now,
  };
}
