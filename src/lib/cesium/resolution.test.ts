import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cesiumResolutionBudget } from "./resolution";

describe("Cesium resolution budget", () => {
  it("caps mobile DPR 2 at 1.5× instead of shrinking to 0.75× CSS pixels", () => {
    const budget = cesiumResolutionBudget(2, true);
    assert.equal(budget.useBrowserRecommendedResolution, false);
    assert.equal(budget.resolutionScale, 0.75);
    assert.equal(budget.effectivePixelRatio, 1.5);
    assert.equal(Math.round(390 * budget.effectivePixelRatio), 585);
    assert.equal(Math.round(844 * budget.effectivePixelRatio), 1266);
  });

  it("caps desktop at 2×", () => {
    const budget = cesiumResolutionBudget(3, false);
    assert.equal(budget.effectivePixelRatio, 2);
    assert.equal(budget.resolutionScale, 2 / 3);
  });
});
