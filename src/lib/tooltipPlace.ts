/** Place a map hover tooltip so it stays in the free canvas and off HUD panels. */

export interface TooltipPlaceInput {
  x: number;
  y: number;
  tipWidth: number;
  tipHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  /** Left edge of a right-hand overlay to avoid, if present. */
  avoidLeft?: number | null;
  /** Top edge of a bottom overlay to avoid, if present. */
  avoidBottom?: number | null;
  margin?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface TooltipPlace {
  left: number;
  top: number;
  flipped: boolean;
}

const SM_BREAKPOINT = 640;
const PANEL_RIGHT_SM = 1.75 * 16;
const PANEL_WIDTH_SM = 19.5 * 16;
const PANEL_INSET = 0.75 * 16;

/** Left edge of the open focus panel (`hud-panel`) for the current viewport. */
export function focusPanelAvoidLeft(viewportWidth: number): number {
  if (viewportWidth >= SM_BREAKPOINT) {
    return viewportWidth - PANEL_RIGHT_SM - PANEL_WIDTH_SM;
  }
  return PANEL_INSET;
}

export function placeMapTooltip(input: TooltipPlaceInput): TooltipPlace {
  const margin = input.margin ?? 8;
  const offsetX = input.offsetX ?? 12;
  const offsetY = input.offsetY ?? 28;
  const tipWidth = Math.max(0, input.tipWidth);
  const tipHeight = Math.max(0, input.tipHeight);
  const viewportRight = input.viewportWidth - margin;
  const avoidRight =
    input.avoidLeft != null && Number.isFinite(input.avoidLeft)
      ? input.avoidLeft - margin
      : viewportRight;
  const maxRight = Math.min(viewportRight, avoidRight);
  const minLeft = margin;

  const rightLeft = input.x + offsetX;
  const fitsRight = rightLeft + tipWidth <= maxRight;
  let left = fitsRight ? rightLeft : input.x - offsetX - tipWidth;
  const flipped = !fitsRight;

  const maxLeft = Math.max(minLeft, maxRight - tipWidth);
  left = Math.min(Math.max(left, minLeft), maxLeft);

  let top = input.y - offsetY;
  const avoidTop =
    input.avoidBottom != null && Number.isFinite(input.avoidBottom)
      ? input.avoidBottom - margin
      : input.viewportHeight - margin;
  const maxTop = Math.max(margin, Math.min(input.viewportHeight - margin, avoidTop) - tipHeight);
  top = Math.min(Math.max(top, margin), maxTop);

  return { left, top, flipped };
}
