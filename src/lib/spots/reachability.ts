import type { NetworkHealth } from "@/lib/cityMood";
import { formatDurationMinutes } from "@/lib/format/duration";
import { formatHm } from "@/lib/format/clock";
import {
  DEFAULT_CATCH_ORIGIN,
  haversineKm,
  roughTravelMinutes,
  type CatchOrigin,
} from "./origin";
import type { ParsedTrip } from "./tripPlanner";
import type {
  ReachVerdict,
  SpotReachability,
  SpotRoutingSource,
  SunsetSpot,
} from "./types";

export interface ReachContext {
  /** ms until golden hour (can be negative if past) */
  msToGoldenHour: number | null;
  msToSunset: number | null;
  networkHealth?: NetworkHealth;
  /**
   * Demo QA override — force all spots to make golden / miss sunset.
   */
  force?: "make" | "miss" | null;
  /** Mark reachability source */
  source?: "demo" | "live";
  origin?: CatchOrigin | null;
  eventKind?: "sunrise" | "sunset";
  eventAt?: string | null;
  eventTomorrow?: boolean;
  /** Live TfNSW journeys keyed by spot id, used when origin is the user's GPS. */
  trips?: Record<string, ParsedTrip | null | undefined> | null;
}

function sumLegs(spot: SunsetSpot): {
  total: number;
  walk: number;
  pt: number;
} {
  let walk = 0;
  let pt = 0;
  for (const leg of spot.legs) {
    if (leg.mode === "walk") walk += leg.minutes;
    else pt += leg.minutes;
  }
  return {
    total: walk + pt + spot.bufferMinutes,
    walk,
    pt,
  };
}

/**
 * Slight live-feel padding when the network looks degraded — no Trip Planner API.
 */
function networkPaddingMinutes(health?: NetworkHealth): number {
  switch (health) {
    case "degraded":
      return 6;
    case "offline":
      return 10;
    case "demo":
    case "healthy":
    default:
      return 0;
  }
}

function verdictFromSlack(
  slackGolden: number | null,
  slackSunset: number | null,
): ReachVerdict {
  if (slackGolden == null && slackSunset == null) return "unknown";
  if (slackGolden != null && slackGolden >= 0) return "golden";
  if (slackSunset != null && slackSunset >= 0) return "sunset";
  return "miss";
}

function summaryFor(
  verdict: ReachVerdict,
  totalMinutes: number,
  eventKind: "sunrise" | "sunset",
  fromUser: boolean,
  originName: string,
  eventAt: string | null | undefined,
  eventTomorrow: boolean,
  msToEvent: number | null,
  routingSource: SpotRoutingSource,
): string {
  const travel = formatDurationMinutes(totalMinutes);
  const colour = eventKind === "sunrise" ? "sunrise" : "sunset";
  const day = eventTomorrow
    ? `Tomorrow's ${colour}`
    : eventKind === "sunrise"
      ? "This morning's sunrise"
      : "Tonight's sunset";
  const clock = eventAt ? formatHm(eventAt) : null;
  const until =
    msToEvent != null && msToEvent > 0
      ? `in ${formatDurationMinutes(msToEvent / 60_000)}`
      : null;
  const when =
    clock && until ? `${day} at ${clock} (${until})` : clock ? `${day} at ${clock}` : day;
  const trip =
    routingSource === "tfnsw"
      ? `${travel} live TfNSW trip from ${originName}`
      : fromUser
        ? `~${travel} rough trip from ${originName}`
        : `~${travel} trip from ${originName}`;
  switch (verdict) {
    case "golden":
      return `${when} · ${trip} · makes golden hour.`;
    case "sunset":
      return `${when} · ${trip} · makes ${colour}, misses golden hour.`;
    case "miss":
      return `${when} · ${trip} · too late for this ${colour}.`;
    default:
      return `${when} · ${trip} · waiting on ${colour} timing.`;
  }
}

export function reachabilityForSpot(
  spot: SunsetSpot,
  ctx: ReachContext,
): SpotReachability {
  const origin = ctx.origin ?? DEFAULT_CATCH_ORIGIN;
  const fromUser = origin.source === "user";
  const liveTrip = fromUser ? ctx.trips?.[spot.id] ?? null : null;
  const curated = sumLegs(spot);
  const pad = networkPaddingMinutes(ctx.networkHealth);
  const distanceKm = fromUser
    ? haversineKm(origin, { lat: spot.lat, lng: spot.lng })
    : null;
  const routingSource: SpotRoutingSource = liveTrip
    ? "tfnsw"
    : fromUser
      ? "estimate"
      : "curated";
  const walk = liveTrip ? liveTrip.walkMinutes : curated.walk;
  const pt = liveTrip ? liveTrip.ptMinutes : curated.pt;
  const totalMinutes = liveTrip
    ? liveTrip.durationMinutes
    : fromUser
      ? roughTravelMinutes(distanceKm ?? 0)
      : curated.total + pad;

  const goldenMins =
    ctx.msToGoldenHour != null ? ctx.msToGoldenHour / 60_000 : null;
  const sunsetMins =
    ctx.msToSunset != null ? ctx.msToSunset / 60_000 : null;

  let slackGolden =
    goldenMins != null ? goldenMins - totalMinutes : null;
  let slackSunset =
    sunsetMins != null ? sunsetMins - totalMinutes : null;
  let verdict = verdictFromSlack(slackGolden, slackSunset);

  // QA overrides keep curated travel times; only flip the verdict/slack.
  if (ctx.force === "make") {
    verdict = "golden";
    slackGolden = Math.max(12, slackGolden ?? 12);
    slackSunset = Math.max(slackGolden + 20, slackSunset ?? slackGolden + 20);
  } else if (ctx.force === "miss") {
    verdict = "miss";
    slackGolden = -Math.max(15, Math.abs(slackGolden ?? 15));
    slackSunset = -Math.max(8, Math.abs(slackSunset ?? 8));
  }

  return {
    spotId: spot.id,
    totalMinutes,
    walkMinutes: walk,
    ptMinutes: pt,
    bufferMinutes: liveTrip || fromUser ? 0 : spot.bufferMinutes + pad,
    distanceKm: distanceKm != null ? Math.round(distanceKm * 10) / 10 : null,
    roughEstimate: routingSource === "estimate",
    routingSource,
    modesSummary: liveTrip?.modesSummary ?? null,
    arrivalAt: liveTrip?.arrivalAt ?? null,
    liveLegs: liveTrip?.legs,
    slackGoldenMinutes:
      slackGolden != null ? Math.round(slackGolden) : null,
    slackSunsetMinutes:
      slackSunset != null ? Math.round(slackSunset) : null,
    verdict,
    summary: summaryFor(
      verdict,
      totalMinutes,
      ctx.eventKind ?? "sunset",
      fromUser,
      origin.name,
      ctx.eventAt,
      Boolean(ctx.eventTomorrow),
      ctx.msToSunset,
      routingSource,
    ),
    source: ctx.source ?? "demo",
  };
}

export function rankSpots(
  spots: SunsetSpot[],
  ctx: ReachContext,
): SpotReachability[] {
  const order: Record<ReachVerdict, number> = {
    golden: 0,
    sunset: 1,
    unknown: 2,
    miss: 3,
  };
  return spots
    .map((s) => reachabilityForSpot(s, ctx))
    .sort((a, b) => {
      const vo = order[a.verdict] - order[b.verdict];
      if (vo !== 0) return vo;
      return a.totalMinutes - b.totalMinutes;
    });
}
