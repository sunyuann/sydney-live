import type { CloudLayers } from "@/lib/sunset/types";
import type { SkyAtmosphere, SkyGrade, SkyScore } from "./types";

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function skyGradeFromScore(score: number): SkyGrade {
  if (score >= 78) return "Vivid";
  if (score >= 58) return "Good";
  if (score >= 38) return "Fair";
  return "Poor";
}

function weatherPenalty(atmosphere: SkyAtmosphere): {
  penalty: number;
  note: string | null;
} {
  let penalty = 0;
  const notes: string[] = [];
  if (atmosphere.precipitationMm >= 0.6) {
    penalty += 22;
    notes.push("rain on the horizon");
  } else if (atmosphere.precipitationMm >= 0.2) {
    penalty += 10;
    notes.push("a chance of showers");
  }
  if (atmosphere.visibilityM > 0 && atmosphere.visibilityM < 4000) {
    penalty += 16;
    notes.push("poor visibility");
  } else if (atmosphere.visibilityM > 0 && atmosphere.visibilityM < 8000) {
    penalty += 7;
    notes.push("haze");
  }
  if (atmosphere.humidity >= 92) {
    penalty += 6;
    notes.push("heavy humidity");
  }
  return { penalty, note: notes[0] ?? null };
}

/**
 * Score a sunrise or sunset from cloud placement plus humidity / visibility / rain.
 * Harbour west sunsets and east-coast sunrises share the same layer heuristic.
 */
export function scoreSkyEvent(
  clouds: CloudLayers,
  atmosphere: SkyAtmosphere,
  event: "sunrise" | "sunset",
): SkyScore {
  const { total, low, mid, high } = clouds;
  const upper = Math.max(mid, high);
  const midHigh = (mid + high) / 2;
  const horizon = event === "sunrise" ? "eastern" : "western";

  let score: number;
  let reason: string;

  if (low >= 75) {
    score = clamp(14 + (100 - low) * 0.22, 6, 30);
    reason = `A thick low deck sits on the ${horizon} approach — colour is unlikely to break through.`;
  } else if (total >= 90 && low >= 55) {
    score = 20;
    reason = `Near-solid cover with heavy low cloud leaves little room for a coloured ${horizon} horizon.`;
  } else if (low <= 35 && midHigh >= 25 && midHigh <= 70 && upper >= 20) {
    score = clamp(80 + (35 - low) * 0.3 + (70 - Math.abs(midHigh - 45)) * 0.16, 78, 96);
    reason = `Broken mid- and high-level cloud over a clearer ${horizon} sky should catch colour — classic Sydney drama.`;
  } else if (low <= 45 && midHigh >= 15 && midHigh < 80) {
    score = clamp(64 + (45 - low) * 0.22 + Math.min(midHigh, 50) * 0.14, 58, 77);
    reason = `Enough mid/high cloud to paint the ${horizon} sky without a solid low wall.`;
  } else if (total <= 30 || (low <= 25 && high <= 40 && mid <= 25)) {
    score = clamp(56 + (30 - Math.min(total, 30)) * 0.3, 52, 72);
    reason = `A mostly clear ${horizon} sky should give a clean golden fade — lovely, if quieter.`;
  } else if (low < 50 && midHigh >= 70) {
    score = clamp(40 + (100 - midHigh) * 0.18, 34, 54);
    reason = `A soft mid/high overcast will diffuse the light — muted tones rather than a sharp colour show.`;
  } else {
    score = clamp(
      42 + (50 - low) * 0.18 + Math.min(upper, 40) * 0.12 - Math.max(0, total - 60) * 0.12,
      34,
      56,
    );
    reason = `Mixed cloud layers make the ${horizon} finish uncertain — pockets of colour if gaps open near the horizon.`;
  }

  const weather = weatherPenalty(atmosphere);
  score = clamp(Math.round(score - weather.penalty), 4, 98);
  if (weather.note) {
    reason = `${reason} ${weather.note[0]!.toUpperCase()}${weather.note.slice(1)} will soften the show.`;
  }

  return { score, grade: skyGradeFromScore(score), reason };
}
