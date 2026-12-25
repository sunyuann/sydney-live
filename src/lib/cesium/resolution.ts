export interface CesiumResolutionBudget {
  useBrowserRecommendedResolution: boolean;
  resolutionScale: number;
  effectivePixelRatio: number;
}

/**
 * Cesium defaults to `useBrowserRecommendedResolution: true`, which renders at
 * 1× CSS pixels and ignores devicePixelRatio. Scale against the real DPR so
 * mobile stays at most 1.5× and desktop at most 2×.
 */
export function cesiumResolutionBudget(
  devicePixelRatio: number,
  mobile: boolean,
): CesiumResolutionBudget {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const cap = mobile ? 1.5 : 2;
  const effectivePixelRatio = Math.min(dpr, cap);
  return {
    useBrowserRecommendedResolution: false,
    resolutionScale: effectivePixelRatio / dpr,
    effectivePixelRatio,
  };
}
