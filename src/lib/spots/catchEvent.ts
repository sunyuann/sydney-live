import type { FocusView } from "@/lib/focusView";
import type { SkyEventKind, SkyForecast } from "@/lib/sky/types";
import { formatHm } from "@/lib/format/clock";
import { sydneyDayKey } from "@/lib/sky/windows";

export type CatchKind = "sunrise" | "sunset";

export interface CatchTarget {
  kind: CatchKind;
  tomorrow: boolean;
  title: string;
  eventLine: string;
  goldenAt: string | null;
  eventAt: string | null;
  msToGoldenHour: number | null;
  msToEvent: number | null;
}

function morningKind(kind: SkyEventKind | undefined): boolean {
  return kind === "sunrise" || kind === "firstLight" || kind === "goldenAm";
}

export function catchKindForView(
  focusView: FocusView,
  nextKind?: SkyEventKind | null,
): CatchKind {
  if (focusView !== "sky") return "sunset";
  return morningKind(nextKind ?? undefined) ? "sunrise" : "sunset";
}

function dayPhrase(kind: CatchKind, at: Date, eventAt: string | null): {
  tomorrow: boolean;
  phrase: string;
} {
  if (!eventAt) {
    return {
      tomorrow: false,
      phrase: kind === "sunrise" ? "This morning's sunrise" : "Tonight's sunset",
    };
  }
  const eventDay = sydneyDayKey(new Date(eventAt));
  const today = sydneyDayKey(at);
  const tomorrow = eventDay !== today;
  if (kind === "sunrise") {
    return {
      tomorrow,
      phrase: tomorrow ? "Tomorrow's sunrise" : "This morning's sunrise",
    };
  }
  return {
    tomorrow,
    phrase: tomorrow ? "Tomorrow's sunset" : "Tonight's sunset",
  };
}

export function resolveCatchTarget(input: {
  focusView: FocusView;
  at: Date;
  sky?: SkyForecast | null;
  sunsetGoldenAt?: string | null;
  sunsetAt?: string | null;
}): CatchTarget {
  const kind = catchKindForView(input.focusView, input.sky?.nextEvent.kind);
  let goldenAt: string | null = null;
  let eventAt: string | null = null;

  if (kind === "sunrise" && input.sky) {
    goldenAt = input.sky.featuredSunrise.goldenAmStartAt;
    eventAt = input.sky.featuredSunrise.sunriseAt;
  } else if (kind === "sunset" && input.focusView === "sky" && input.sky) {
    goldenAt = input.sky.featuredSunset.goldenPmAt;
    eventAt = input.sky.featuredSunset.sunsetAt;
  } else {
    goldenAt = input.sunsetGoldenAt ?? input.sky?.featuredSunset.goldenPmAt ?? null;
    eventAt = input.sunsetAt ?? input.sky?.featuredSunset.sunsetAt ?? null;
  }

  const { tomorrow, phrase } = dayPhrase(kind, input.at, eventAt);
  const goldenClock = goldenAt ? formatHm(goldenAt) : "—";
  const now = input.at.getTime();

  return {
    kind,
    tomorrow,
    title: kind === "sunrise" ? "Catch the sunrise" : "Catch the sunset",
    eventLine: `${phrase} · golden from ${goldenClock}`,
    goldenAt,
    eventAt,
    msToGoldenHour: goldenAt ? new Date(goldenAt).getTime() - now : null,
    msToEvent: eventAt ? new Date(eventAt).getTime() - now : null,
  };
}
