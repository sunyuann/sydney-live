import { getPosition } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import { sydneyZoneLabel } from "@/lib/nemTime";
import {
  formatMinutesHm,
  sydneyDateAtMinutes,
  sydneyMinutesNow,
} from "@/lib/timePreview";
import { scoreSkyEvent } from "./score";
import type { SkyForecast, SkyHourSample, SkyWindows } from "./types";

export type SkyPhaseLabel =
  | "Night"
  | "First light"
  | "Sunrise"
  | "Golden morning"
  | "Morning"
  | "Midday"
  | "Afternoon"
  | "Golden hour"
  | "Sunset"
  | "Blue hour";

export interface SkyHourlyReadout {
  minutes: number;
  cloudCover: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  humidity: number;
  visibilityM: number;
  precipitationMm: number;
  event: "sunrise" | "sunset" | null;
  score: number | null;
  grade: string | null;
}

function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 0;
  return ((minutes % 1440) + 1440) % 1440;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateHourly(
  hours: SkyHourSample[] | undefined,
  minutes: number,
): SkyHourSample | null {
  if (!hours?.length) return null;
  const t = clampMinutes(minutes);
  const sorted = [...hours].sort((a, b) => a.minutes - b.minutes);
  if (t <= sorted[0]!.minutes) return sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  if (t >= last.minutes) return last;

  for (let i = 0; i < sorted.length - 1; i++) {
    const left = sorted[i]!;
    const right = sorted[i + 1]!;
    if (t >= left.minutes && t <= right.minutes) {
      const span = right.minutes - left.minutes || 1;
      const u = (t - left.minutes) / span;
      return {
        minutes: t,
        cloudCover: Math.round(lerp(left.cloudCover, right.cloudCover, u)),
        cloudLow: Math.round(lerp(left.cloudLow, right.cloudLow, u)),
        cloudMid: Math.round(lerp(left.cloudMid, right.cloudMid, u)),
        cloudHigh: Math.round(lerp(left.cloudHigh, right.cloudHigh, u)),
        humidity: Math.round(lerp(left.humidity, right.humidity, u)),
        visibilityM: Math.round(lerp(left.visibilityM, right.visibilityM, u)),
        precipitationMm:
          Math.round(lerp(left.precipitationMm, right.precipitationMm, u) * 10) /
          10,
      };
    }
  }
  return last;
}

export function skyPhaseLabel(
  at: Date,
  windows: SkyWindows,
): SkyPhaseLabel {
  const t = at.getTime();
  const firstLight = new Date(windows.firstLightAt).getTime();
  const sunrise = new Date(windows.sunriseAt).getTime();
  const goldenAmEnd = new Date(windows.goldenAmEndAt).getTime();
  const goldenPm = new Date(windows.goldenPmAt).getTime();
  const sunset = new Date(windows.sunsetAt).getTime();
  const blueHourEnd = new Date(windows.blueHourEndAt).getTime();

  if (t < firstLight || t > blueHourEnd) return "Night";
  if (t < sunrise) return "First light";
  if (t <= goldenAmEnd) return t - sunrise < 12 * 60_000 ? "Sunrise" : "Golden morning";
  if (t < goldenPm) {
    const middayStart = sunrise + (sunset - sunrise) * 0.38;
    const middayEnd = sunrise + (sunset - sunrise) * 0.62;
    if (t < middayStart) return "Morning";
    if (t <= middayEnd) return "Midday";
    return "Afternoon";
  }
  if (t < sunset) return "Golden hour";
  if (t <= sunset + 8 * 60_000) return "Sunset";
  return "Blue hour";
}

export function sunAnglesAt(at: Date): {
  elevationDeg: number;
  azimuthDeg: number;
} {
  const pos = getPosition(at, SYDNEY.lat, SYDNEY.lng);
  return {
    elevationDeg: pos.altitude,
    azimuthDeg: ((pos.azimuth % 360) + 360) % 360,
  };
}

export function formatSimulatedStamp(
  minutes: number,
  now = new Date(),
): string {
  const at = sydneyDateAtMinutes(minutes, now);
  return `Simulated · ${formatMinutesHm(minutes)} ${sydneyZoneLabel(at.getTime())}`;
}

/** Hour-specific sky score, distinct from the featured sunrise/sunset forecast. */
export function formatScrubbedSkyScore(
  minutes: number,
  score: number,
  grade?: string | null,
): string {
  const clock = formatMinutesHm(minutes);
  return grade?.trim()
    ? `${clock} sky ${Math.round(score)}/100 · ${grade.trim()}`
    : `${clock} sky ${Math.round(score)}/100`;
}

export function formatLiveStamp(now = new Date()): string {
  return `Live · ${formatMinutesHm(sydneyMinutesNow(now))} ${sydneyZoneLabel(now.getTime())}`;
}

export function skyReadoutAt(
  sky: SkyForecast | null,
  minutes: number,
  now = new Date(),
): SkyHourlyReadout {
  const at = sydneyDateAtMinutes(minutes, now);
  const sample = interpolateHourly(sky?.hourly, minutes);
  const clouds = sample
    ? {
        total: sample.cloudCover,
        low: sample.cloudLow,
        mid: sample.cloudMid,
        high: sample.cloudHigh,
      }
    : (sky?.clouds ?? { total: 50, low: 30, mid: 30, high: 30 });
  const atmosphere = sample
    ? {
        humidity: sample.humidity,
        visibilityM: sample.visibilityM,
        precipitationMm: sample.precipitationMm,
      }
    : (sky?.atmosphere ?? {
        humidity: 65,
        visibilityM: 16000,
        precipitationMm: 0,
      });

  const windows = sky?.today;
  let event: "sunrise" | "sunset" | null = null;
  if (windows) {
    const phase = skyPhaseLabel(at, windows);
    if (
      phase === "First light" ||
      phase === "Sunrise" ||
      phase === "Golden morning" ||
      phase === "Morning"
    ) {
      event = "sunrise";
    } else if (
      phase === "Golden hour" ||
      phase === "Sunset" ||
      phase === "Blue hour" ||
      phase === "Afternoon"
    ) {
      event = "sunset";
    }
  }

  const scored = event ? scoreSkyEvent(clouds, atmosphere, event) : null;
  return {
    minutes: clampMinutes(minutes),
    cloudCover: clouds.total,
    cloudLow: clouds.low,
    cloudMid: clouds.mid,
    cloudHigh: clouds.high,
    humidity: atmosphere.humidity,
    visibilityM: atmosphere.visibilityM,
    precipitationMm: atmosphere.precipitationMm,
    event,
    score: scored?.score ?? null,
    grade: scored?.grade ?? null,
  };
}

export function demoHourlyProfile(
  clouds: {
    total: number;
    low: number;
    mid: number;
    high: number;
  },
  atmosphere: {
    humidity: number;
    visibilityM: number;
    precipitationMm: number;
  },
): SkyHourSample[] {
  return Array.from({ length: 24 }, (_, hour) => ({
    minutes: hour * 60,
    cloudCover: clouds.total,
    cloudLow: clouds.low,
    cloudMid: clouds.mid,
    cloudHigh: clouds.high,
    humidity: atmosphere.humidity,
    visibilityM: atmosphere.visibilityM,
    precipitationMm: atmosphere.precipitationMm,
  }));
}
