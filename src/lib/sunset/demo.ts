import { getTimes } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import { scoreSunsetFromClouds } from "./score";
import type { CloudLayers, SunsetForecast } from "./types";

/** Deterministic demo cloud layers — broken mid/high, clear-ish low (epic-leaning). */
export function demoCloudLayers(at = Date.now()): CloudLayers {
  const day = Math.floor(at / 86_400_000) % 5;
  const presets: CloudLayers[] = [
    { total: 48, low: 18, mid: 42, high: 55 }, // epic-ish
    { total: 22, low: 8, mid: 12, high: 20 }, // good clear
    { total: 78, low: 70, mid: 40, high: 30 }, // poor low deck
    { total: 55, low: 30, mid: 50, high: 35 }, // great
    { total: 85, low: 25, mid: 80, high: 75 }, // fair soft overcast
  ];
  return presets[day]!;
}

export function buildDemoSunset(at = new Date()): SunsetForecast {
  const clouds = demoCloudLayers(at.getTime());
  const { score, grade, reason } = scoreSunsetFromClouds(clouds);
  const times = getTimes(at, SYDNEY.lat, SYDNEY.lng);
  const sunset = times.sunset ?? new Date(at.getTime() + 3_600_000);
  const golden = times.goldenHour ?? new Date(sunset.getTime() - 35 * 60_000);
  const now = at.getTime();

  return {
    score,
    grade,
    reason: `${reason} (demo cloud profile)`,
    sunsetAt: sunset.toISOString(),
    goldenHourAt: golden.toISOString(),
    msToSunset: sunset.getTime() - now,
    msToGoldenHour: golden.getTime() - now,
    clouds,
    source: "demo",
    updatedAt: now,
  };
}
