import type { NetworkHealth } from "@/lib/cityMood";
import type {
  ReachVerdict,
  SpotReachability,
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
  slackGolden: number | null,
  slackSunset: number | null,
): string {
  switch (verdict) {
    case "golden":
      return `~${totalMinutes} min door-to-spot — arrive ~${Math.round(slackGolden ?? 0)} min before golden hour.`;
    case "sunset":
      return `~${totalMinutes} min — miss golden hour, but still ~${Math.round(slackSunset ?? 0)} min before sunset.`;
    case "miss":
      return `~${totalMinutes} min from CBD — you’ll likely miss tonight’s colour from here.`;
    default:
      return `~${totalMinutes} min from CBD — waiting on sunset timing.`;
  }
}

export function reachabilityForSpot(
  spot: SunsetSpot,
  ctx: ReachContext,
): SpotReachability {
  const { total, walk, pt } = sumLegs(spot);
  const pad = networkPaddingMinutes(ctx.networkHealth);
  const totalMinutes = total + pad;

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
    bufferMinutes: spot.bufferMinutes + pad,
    slackGoldenMinutes:
      slackGolden != null ? Math.round(slackGolden) : null,
    slackSunsetMinutes:
      slackSunset != null ? Math.round(slackSunset) : null,
    verdict,
    summary: summaryFor(verdict, totalMinutes, slackGolden, slackSunset),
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
