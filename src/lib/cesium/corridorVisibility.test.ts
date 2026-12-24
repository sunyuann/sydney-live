import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_MODE_VISIBILITY } from "../transit/types";
import {
  corridorStrokesForPaint,
  getCorridorLinesVisible,
  setCorridorLinesVisible,
} from "./corridorVisibility";

const visibility = {
  ...DEFAULT_MODE_VISIBILITY,
  bus: false,
};

describe("corridor Lines toggle paint path", () => {
  it("draws the network only while Lines is on, including after a camera-shift repaint", () => {
    setCorridorLinesVisible(false);
    assert.equal(getCorridorLinesVisible(), false);
    assert.equal(
      corridorStrokesForPaint(visibility, getCorridorLinesVisible(), null, null, "night").length,
      0,
    );

    setCorridorLinesVisible(true);
    const on = corridorStrokesForPaint(
      visibility,
      getCorridorLinesVisible(),
      null,
      null,
      "night",
    );
    assert.ok(on.length > 0);
    assert.ok(on.every((stroke) => stroke.coreAlpha <= 0.22));

    setCorridorLinesVisible(false);
    const off = corridorStrokesForPaint(
      visibility,
      getCorridorLinesVisible(),
      null,
      null,
      "night",
    );
    assert.equal(off.length, 0);

    // Camera preset changes repaint from the same toggle state.
    const afterCameraShift = corridorStrokesForPaint(
      visibility,
      getCorridorLinesVisible(),
      null,
      null,
      "night",
    );
    assert.equal(afterCameraShift.length, 0);
  });

  it("keeps the Lines toggle on a process-wide store so a second reader sees OFF", () => {
    setCorridorLinesVisible(true);
    assert.equal(getCorridorLinesVisible(), true);
    setCorridorLinesVisible(false);
    assert.equal(
      (globalThis as { __sydneyLiveCorridorLinesVisible?: { visible: boolean } })
        .__sydneyLiveCorridorLinesVisible?.visible,
      false,
    );
    assert.equal(
      corridorStrokesForPaint(visibility, getCorridorLinesVisible(), null, null, "night")
        .length,
      0,
    );
  });
});
