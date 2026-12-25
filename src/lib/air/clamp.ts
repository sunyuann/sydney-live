/** Sensor noise can print negatives such as −2.4; show a clean zero instead. */
export function clampPm25(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (value < 0) return 0;
  return Math.round(value * 10) / 10;
}

export function formatPm25(value: number | null | undefined): string {
  const clamped = clampPm25(value);
  if (clamped == null) return "—";
  if (clamped > 0 && clamped < 1) return "< 1 PM2.5 µg/m³";
  return `${clamped.toFixed(1)} PM2.5 µg/m³`;
}
