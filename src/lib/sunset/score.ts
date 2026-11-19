import type { CloudLayers, SunsetGrade } from "./types";

export function gradeFromScore(score: number): SunsetGrade {
  if (score >= 85) return "Epic";
  if (score >= 70) return "Great";
  if (score >= 55) return "Good";
  if (score >= 35) return "Fair";
  return "Poor";
}

/**
 * Score tonight's sunset from cloud *type* and placement — not just “cloudy”.
 *
 * Heuristic for harbour west sunsets:
 * - Low thick cloud blocks the sun → poor
 * - Clear west with broken mid/high → colour catches → great/epic
 * - Featureless overcast mid+high → muted
 * - Bone-clear sky → pleasant but not dramatic
 */
export function scoreSunsetFromClouds(clouds: CloudLayers): {
  score: number;
  grade: SunsetGrade;
  reason: string;
} {
  const { total, low, mid, high } = clouds;
  const upper = Math.max(mid, high);
  const midHigh = (mid + high) / 2;

  // Heavy low deck — sun buried on the western approach
  if (low >= 75) {
    const score = clamp(12 + (100 - low) * 0.25, 5, 28);
    return {
      score,
      grade: gradeFromScore(score),
      reason:
        "A thick low cloud deck sits on the western approach — the sun will likely stay buried before colour can develop.",
    };
  }

  // Rain-like: very high total with dominant low
  if (total >= 90 && low >= 55) {
    const score = clamp(18, 8, 30);
    return {
      score,
      grade: gradeFromScore(score),
      reason:
        "Near-solid cover with heavy low cloud leaves little room for a coloured western horizon.",
    };
  }

  // Epic window: west relatively open at low level + broken mid/high to catch light
  if (low <= 35 && midHigh >= 25 && midHigh <= 70 && upper >= 20) {
    const openness = 35 - low;
    const structure = 70 - Math.abs(midHigh - 45);
    const score = clamp(78 + openness * 0.35 + structure * 0.2, 85, 97);
    return {
      score: Math.round(score),
      grade: "Epic",
      reason:
        "Broken mid- and high-level cloud over a clearer western sky should catch colour as the sun drops — classic harbour drama.",
    };
  }

  // Great: some high/mid structure, low not blocking
  if (low <= 45 && midHigh >= 15 && midHigh < 80) {
    const score = clamp(68 + (45 - low) * 0.25 + Math.min(midHigh, 50) * 0.15, 70, 84);
    return {
      score: Math.round(score),
      grade: "Great",
      reason:
        "Enough mid/high cloud to paint the west without a solid low wall — expect a strong coloured finish.",
    };
  }

  // Good: mostly clear / light high haze
  if (total <= 30 || (low <= 25 && high <= 40 && mid <= 25)) {
    const score = clamp(58 + (30 - Math.min(total, 30)) * 0.35, 55, 69);
    return {
      score: Math.round(score),
      grade: "Good",
      reason:
        "A mostly clear western sky should give a clean golden fade — lovely, if not highly structured.",
    };
  }

  // Featureless mid/high overcast
  if (low < 50 && midHigh >= 70) {
    const score = clamp(40 + (100 - midHigh) * 0.2, 35, 52);
    return {
      score: Math.round(score),
      grade: "Fair",
      reason:
        "A soft mid/high overcast will diffuse the light — muted tones rather than a sharp colour show.",
    };
  }

  // Mixed leftover
  const score = clamp(
    42 + (50 - low) * 0.2 + Math.min(upper, 40) * 0.15 - Math.max(0, total - 60) * 0.15,
    35,
    54,
  );
  return {
    score: Math.round(score),
    grade: gradeFromScore(score),
    reason:
      "Mixed cloud layers make the western finish uncertain — pockets of colour are possible if gaps open near the horizon.",
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
