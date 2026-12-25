import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Aircraft } from "./types";
import {
  RUNWAY_INFERENCE_NOTE,
  dashedRunwayPath,
  inferYssyRunways,
  runwayPathsForFlow,
} from "./runways";

function craft(
  id: string,
  headingDeg: number,
  extras: Partial<Aircraft> = {},
): Aircraft {
  return {
    id,
    callsign: id,
    type: "B738",
    registration: "VH-AAA",
    lng: 151.177,
    lat: -33.946,
    altitudeM: 600,
    headingDeg,
    speedKt: 150,
    vertRateFpm: -400,
    onGround: false,
    ...extras,
  };
}

describe("YSSY runway-in-use inference", () => {
  it("reads south flow from 16-aligned tracks and southerly wind", () => {
    const result = inferYssyRunways(
      [craft("a", 158), craft("b", 162), craft("c", 155)],
      170,
      22,
    );
    assert.equal(result.flow, "south");
    assert.equal(result.label, "16L/R · South flow");
    assert.equal(result.note, RUNWAY_INFERENCE_NOTE);
  });

  it("reads north flow from 34-aligned tracks and northerly wind", () => {
    const result = inferYssyRunways(
      [craft("a", 338), craft("b", 342)],
      350,
      18,
    );
    assert.equal(result.flow, "north");
    assert.equal(result.label, "34L/R · North flow");
  });

  it("reads the cross-runway when tracks and a strong east-west wind agree", () => {
    const result = inferYssyRunways(
      [craft("a", 70), craft("b", 248), craft("c", 66)],
      90,
      26,
    );
    assert.equal(result.flow, "cross");
    assert.equal(result.label, "07/25 · Cross-runway");
  });

  it("returns Unknown when there is not enough live signal", () => {
    const far = craft("far", 160, { lat: -33.7, lng: 151.3, altitudeM: 4000 });
    const high = craft("high", 160, { altitudeM: 4000 });
    const result = inferYssyRunways([far, high], 40, 6);
    assert.equal(result.flow, "unknown");
    assert.equal(result.label, "Unknown");
    assert.equal(result.note, RUNWAY_INFERENCE_NOTE);
  });

  it("builds dashed centreline extensions for the inferred flow", () => {
    const south = runwayPathsForFlow("south");
    assert.ok(south.length >= 2);
    const dashes = dashedRunwayPath(south[0]!);
    assert.ok(dashes.length >= 2);
    assert.ok(dashes.every((seg) => seg.length >= 2));
  });
});
