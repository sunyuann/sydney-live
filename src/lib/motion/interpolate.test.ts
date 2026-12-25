import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  headingDelta,
  interpolateFix,
  lerp,
  lerpHeading,
} from "./interpolate";

describe("motion interpolation", () => {
  it("lerps and clamps outside 0–1", () => {
    assert.equal(lerp(0, 10, 0.5), 5);
    assert.equal(lerp(0, 10, 2), 10);
    assert.equal(lerp(0, 10, -1), 0);
  });

  it("wraps heading across 359° → 1°", () => {
    assert.equal(headingDelta(359, 1), 2);
    const mid = lerpHeading(359, 1, 0.5);
    assert.ok(mid != null);
    assert.ok(Math.abs((mid ?? 0) - 0) < 0.001 || Math.abs((mid ?? 0) - 360) < 0.001);
  });

  it("snaps instead of overshooting a stale jump", () => {
    const next = interpolateFix(
      { lng: 151.2, lat: -33.86, headingDeg: 90, speedMps: 20 },
      { lng: 151.4, lat: -33.7, headingDeg: 80, speedMps: 20 },
      0.4,
      6,
      1800,
    );
    assert.equal(next.lng, 151.4);
    assert.equal(next.lat, -33.7);
  });
});
