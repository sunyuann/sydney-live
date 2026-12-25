import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { focusPanelAvoidLeft, placeMapTooltip } from "./tooltipPlace";

describe("map tooltip placement", () => {
  it("keeps the tooltip to the right when it clears the Sky panel", () => {
    const placed = placeMapTooltip({
      x: 400,
      y: 376,
      tipWidth: 240,
      tipHeight: 28,
      viewportWidth: 1440,
      viewportHeight: 900,
      avoidLeft: focusPanelAvoidLeft(1440),
    });
    assert.equal(placed.flipped, false);
    assert.equal(placed.left, 412);
    assert.ok(placed.left + 240 < focusPanelAvoidLeft(1440));
  });

  it("flips left when Observatory Hill hover would overlap the right Sky panel", () => {
    const avoidLeft = focusPanelAvoidLeft(1440);
    assert.equal(avoidLeft, 1100);
    const placed = placeMapTooltip({
      x: 830,
      y: 376,
      tipWidth: 323,
      tipHeight: 28,
      viewportWidth: 1440,
      viewportHeight: 900,
      avoidLeft,
    });
    assert.equal(placed.flipped, true);
    assert.equal(placed.left, 830 - 12 - 323);
    assert.ok(placed.left + 323 <= avoidLeft - 8);
    assert.ok(placed.left >= 8);
  });

  it("clamps inside viewport margins on a narrower screen", () => {
    const placed = placeMapTooltip({
      x: 360,
      y: 40,
      tipWidth: 280,
      tipHeight: 28,
      viewportWidth: 390,
      viewportHeight: 844,
      avoidLeft: focusPanelAvoidLeft(390),
    });
    assert.ok(placed.left >= 8);
    assert.ok(placed.left + 280 <= 390 - 8);
    assert.ok(placed.top >= 8);
  });
});
