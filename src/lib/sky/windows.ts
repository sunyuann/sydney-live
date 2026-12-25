import { getTimes } from "suncalc";
import { SYDNEY } from "@/lib/sydney";
import type { SkyEvent, SkyEventKind, SkyWindows } from "./types";

const EVENT_LABEL: Record<SkyEventKind, string> = {
  firstLight: "First light",
  sunrise: "Sunrise",
  goldenAm: "Golden morning",
  goldenPm: "Golden evening",
  sunset: "Sunset",
  blueHour: "Blue hour",
};

export function sydneyDayKey(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SYDNEY.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

function iso(date: Date | undefined, fallback: Date): string {
  return (date ?? fallback).toISOString();
}

function addDays(at: Date, days: number): Date {
  return new Date(at.getTime() + days * 24 * 3_600_000);
}

/** Civil dawn → sunrise → golden AM → golden PM → sunset → blue hour for a Sydney day. */
export function skyWindowsFor(
  at: Date,
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): SkyWindows {
  const times = getTimes(at, lat, lng);
  const sunrise = times.sunrise ?? new Date(at.getTime() + 6 * 3_600_000);
  const sunset = times.sunset ?? new Date(at.getTime() + 12 * 3_600_000);
  const firstLight = times.dawn ?? new Date(sunrise.getTime() - 28 * 60_000);
  const goldenAmEnd =
    times.goldenHourEnd ?? new Date(sunrise.getTime() + 35 * 60_000);
  const goldenPm = times.goldenHour ?? new Date(sunset.getTime() - 35 * 60_000);
  const dusk = times.dusk ?? new Date(sunset.getTime() + 28 * 60_000);

  return {
    firstLightAt: iso(firstLight, sunrise),
    sunriseAt: sunrise.toISOString(),
    goldenAmStartAt: sunrise.toISOString(),
    goldenAmEndAt: goldenAmEnd.toISOString(),
    goldenPmAt: goldenPm.toISOString(),
    sunsetAt: sunset.toISOString(),
    blueHourStartAt: sunset.toISOString(),
    blueHourEndAt: dusk.toISOString(),
    dayKey: sydneyDayKey(at),
  };
}

export function todayAndTomorrowWindows(
  at: Date,
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): { today: SkyWindows; tomorrow: SkyWindows } {
  return {
    today: skyWindowsFor(at, lat, lng),
    tomorrow: skyWindowsFor(addDays(at, 1), lat, lng),
  };
}

function eventList(windows: SkyWindows, tomorrow: boolean): SkyEvent[] {
  const rows: { kind: SkyEventKind; at: string }[] = [
    { kind: "firstLight", at: windows.firstLightAt },
    { kind: "sunrise", at: windows.sunriseAt },
    { kind: "goldenAm", at: windows.goldenAmStartAt },
    { kind: "goldenPm", at: windows.goldenPmAt },
    { kind: "sunset", at: windows.sunsetAt },
    { kind: "blueHour", at: windows.blueHourStartAt },
  ];
  return rows.map((row) => ({
    kind: row.kind,
    at: row.at,
    label: EVENT_LABEL[row.kind],
    dayKey: windows.dayKey,
    tomorrow,
  }));
}

/**
 * Next upcoming sky event. After tonight's blue hour this rolls to tomorrow's
 * first light / sunrise — never a stale "Golden now".
 */
export function nextSkyEvent(
  at: Date,
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): SkyEvent {
  const { today, tomorrow } = todayAndTomorrowWindows(at, lat, lng);
  const now = at.getTime();
  const upcoming = [
    ...eventList(today, false),
    ...eventList(tomorrow, true),
  ].find((event) => new Date(event.at).getTime() > now);
  return (
    upcoming ?? {
      kind: "sunrise",
      at: tomorrow.sunriseAt,
      label: "Sunrise",
      dayKey: tomorrow.dayKey,
      tomorrow: true,
    }
  );
}

/** After sunset, feature tomorrow's sunrise and sunset together. */
export function featuredSkyDays(
  at: Date,
  lat = SYDNEY.lat,
  lng = SYDNEY.lng,
): { sunrise: SkyWindows; sunset: SkyWindows; rolled: boolean } {
  const { today, tomorrow } = todayAndTomorrowWindows(at, lat, lng);
  const rolled = at.getTime() > new Date(today.sunsetAt).getTime();
  return {
    sunrise: rolled ? tomorrow : today,
    sunset: rolled ? tomorrow : today,
    rolled,
  };
}

export function skyPreviewMinutes(
  kind: "sunrise" | "goldenAm" | "goldenPm" | "sunset" | "night",
  windows: SkyWindows,
): number {
  const isoAt =
    kind === "sunrise"
      ? windows.sunriseAt
      : kind === "goldenAm"
        ? windows.goldenAmStartAt
        : kind === "goldenPm"
          ? windows.goldenPmAt
          : kind === "sunset"
            ? windows.sunsetAt
            : windows.blueHourEndAt;
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: SYDNEY.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(isoAt));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  if (kind === "night") return Math.min(23 * 60 + 30, hour * 60 + minute + 40);
  return hour * 60 + minute;
}

export function formatSkyClock(isoAt: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: SYDNEY.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(isoAt));
}

export function skyEventIsActive(
  at: Date,
  kind: "sunrise" | "sunset",
  windows: SkyWindows,
): boolean {
  const t = at.getTime();
  if (kind === "sunrise") {
    return (
      t >= new Date(windows.firstLightAt).getTime() &&
      t <= new Date(windows.goldenAmEndAt).getTime()
    );
  }
  return (
    t >= new Date(windows.goldenPmAt).getTime() &&
    t <= new Date(windows.blueHourEndAt).getTime()
  );
}
