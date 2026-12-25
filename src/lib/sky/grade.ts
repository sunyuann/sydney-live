export type ColourGrade = "Poor" | "Fair" | "Good" | "Great" | "Epic";

/** Unified colour-score bands used by both Sky and Sunset. */
export function gradeFromScore(score: number): ColourGrade {
  if (score >= 85) return "Epic";
  if (score >= 70) return "Great";
  if (score >= 55) return "Good";
  if (score >= 35) return "Fair";
  return "Poor";
}

export function formatScoreBadge(
  event: "Sunrise" | "Sunset",
  score: number | null | undefined,
  grade?: string | null,
): string {
  if (score == null || !Number.isFinite(score)) return `${event} —`;
  const rounded = Math.round(score);
  const label = grade?.trim() || gradeFromScore(rounded);
  return `${event} ${rounded}/100 · ${label}`;
}

export const SCORE_CLOUD_TOOLTIP =
  "Colour score from cloud layers: low cloud can block the horizon, while broken mid and high cloud often catch gold and pink. Rain, haze, and humidity lower the score.";

export function gradeToneClass(grade: string): string {
  switch (grade) {
    case "Epic":
    case "Vivid":
      return "text-[#ffb060]";
    case "Great":
      return "text-[#ffc878]";
    case "Good":
      return "text-[var(--accent-live)]";
    case "Fair":
      return "text-[#c8b090]";
    default:
      return "text-[var(--text-muted)]";
  }
}
