import { SYDNEY } from "@/lib/sydney";
import type { CloudLayers } from "@/lib/sunset/types";
import {
  featuredSkyDays,
  nextSkyEvent,
  sydneyDayKey,
  todayAndTomorrowWindows,
} from "./windows";
import { scoreSkyEvent } from "./score";
import type { SkyAtmosphere, SkyForecast, SkyHourSample } from "./types";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

interface HourlyBlock {
  time?: string[];
  cloud_cover?: number[];
  cloud_cover_low?: number[];
  cloud_cover_mid?: number[];
  cloud_cover_high?: number[];
  relative_humidity_2m?: number[];
  visibility?: number[];
  precipitation?: number[];
}

interface CurrentBlock {
  cloud_cover?: number;
  cloud_cover_low?: number;
  cloud_cover_mid?: number;
  cloud_cover_high?: number;
  relative_humidity_2m?: number;
  visibility?: number;
  precipitation?: number;
}

function num(v: number | undefined, fallback: number): number {
  if (v == null || Number.isNaN(Number(v))) return fallback;
  return Number(v);
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function hourMinutes(stamp: string): number | null {
  const match = stamp.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function hourlyForToday(
  hourly: HourlyBlock | undefined,
  dayKey: string,
): SkyHourSample[] {
  if (!hourly?.time?.length) return [];
  const samples: SkyHourSample[] = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const stamp = hourly.time[i]!;
    if (!stamp.startsWith(dayKey)) continue;
    const minutes = hourMinutes(stamp);
    if (minutes == null) continue;
    samples.push({
      minutes,
      cloudCover: clampPct(num(hourly.cloud_cover?.[i], 50)),
      cloudLow: clampPct(num(hourly.cloud_cover_low?.[i], 30)),
      cloudMid: clampPct(num(hourly.cloud_cover_mid?.[i], 30)),
      cloudHigh: clampPct(num(hourly.cloud_cover_high?.[i], 30)),
      humidity: clampPct(num(hourly.relative_humidity_2m?.[i], 65)),
      visibilityM: Math.round(num(hourly.visibility?.[i], 16000)),
      precipitationMm: Math.round(num(hourly.precipitation?.[i], 0) * 10) / 10,
    });
  }
  return samples;
}

function pickNear(
  hourly: HourlyBlock | undefined,
  target: Date,
  current: CurrentBlock | undefined,
): { clouds: CloudLayers; atmosphere: SkyAtmosphere } {
  if (hourly?.time?.length) {
    const want = target.getTime();
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < hourly.time.length; i++) {
      const t = new Date(hourly.time[i]!).getTime();
      const d = Math.abs(t - want);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestDist <= 2.5 * 3_600_000) {
      return {
        clouds: {
          total: clampPct(num(hourly.cloud_cover?.[bestIdx], 50)),
          low: clampPct(num(hourly.cloud_cover_low?.[bestIdx], 30)),
          mid: clampPct(num(hourly.cloud_cover_mid?.[bestIdx], 30)),
          high: clampPct(num(hourly.cloud_cover_high?.[bestIdx], 30)),
        },
        atmosphere: {
          humidity: clampPct(num(hourly.relative_humidity_2m?.[bestIdx], 65)),
          visibilityM: Math.round(num(hourly.visibility?.[bestIdx], 16000)),
          precipitationMm:
            Math.round(num(hourly.precipitation?.[bestIdx], 0) * 10) / 10,
        },
      };
    }
  }
  return {
    clouds: {
      total: clampPct(num(current?.cloud_cover, 50)),
      low: clampPct(num(current?.cloud_cover_low, 30)),
      mid: clampPct(num(current?.cloud_cover_mid, 30)),
      high: clampPct(num(current?.cloud_cover_high, 30)),
    },
    atmosphere: {
      humidity: clampPct(num(current?.relative_humidity_2m, 65)),
      visibilityM: Math.round(num(current?.visibility, 16000)),
      precipitationMm: Math.round(num(current?.precipitation, 0) * 10) / 10,
    },
  };
}

export async function fetchOpenMeteoSky(
  at = new Date(),
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): Promise<SkyForecast> {
  const { today, tomorrow } = todayAndTomorrowWindows(at, lat, lng);
  const featured = featuredSkyDays(at, lat, lng);
  const nextEvent = nextSkyEvent(at, lat, lng);
  const sunriseTarget = new Date(featured.sunrise.sunriseAt);
  const sunsetTarget = new Date(featured.sunset.sunsetAt);

  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set(
    "current",
    "cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,visibility,precipitation",
  );
  url.searchParams.set(
    "hourly",
    "cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,visibility,precipitation",
  );
  url.searchParams.set("timezone", "Australia/Sydney");
  url.searchParams.set("forecast_days", "2");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo sky HTTP ${res.status}`);
  const data = (await res.json()) as { current?: CurrentBlock; hourly?: HourlyBlock };

  const sunriseWx = pickNear(data.hourly, sunriseTarget, data.current);
  const sunsetWx = pickNear(data.hourly, sunsetTarget, data.current);
  const clouds = sunsetWx.clouds;
  const atmosphere = sunsetWx.atmosphere;

  return {
    source: "live",
    updatedAt: Date.now(),
    clouds,
    atmosphere,
    sunrise: scoreSkyEvent(sunriseWx.clouds, sunriseWx.atmosphere, "sunrise"),
    sunset: scoreSkyEvent(sunsetWx.clouds, sunsetWx.atmosphere, "sunset"),
    today,
    tomorrow,
    nextEvent,
    featuredSunrise: featured.sunrise,
    featuredSunset: featured.sunset,
    hourly: hourlyForToday(data.hourly, sydneyDayKey(at)),
  };
}
