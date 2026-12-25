/** Treat −0 and tiny negative generation as a clean zero. Battery may stay negative while charging. */
export function clampFuelMw(mw: number, allowNegative = false): number {
  if (!Number.isFinite(mw) || Object.is(mw, -0)) return 0;
  if (Math.abs(mw) < 0.05) return 0;
  if (!allowNegative && mw < 0) return 0;
  return mw;
}

export function formatFuelMw(mw: number, allowNegative = false): string {
  const clamped = clampFuelMw(mw, allowNegative);
  const rounded = Math.round(clamped);
  if (rounded === 0) return "0";
  return rounded.toLocaleString("en-AU");
}

/** Bar slices use the real share — no 1.5% minimum that inflates Hydro/Gas. */
export function fuelBarWidthPct(share: number): number {
  if (!Number.isFinite(share) || share <= 0) return 0;
  return share * 100;
}
