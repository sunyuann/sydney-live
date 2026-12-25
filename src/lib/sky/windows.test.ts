import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sydneyDateAtMinutes } from "../timePreview";
import { scoreSkyEvent, skyGradeFromScore } from "./score";
import {
  featuredSkyDays,
  nextSkyEvent,
  skyWindowsFor,
} from "./windows";

describe("sky windows and next event", () => {
  it("computes first light, sunrise, golden hours, sunset, and blue hour", () => {
    const at = sydneyDateAtMinutes(10 * 60, new Date("2026-12-24T00:00:00.000Z"));
    const windows = skyWindowsFor(at);
    assert.ok(new Date(windows.firstLightAt).getTime() < new Date(windows.sunriseAt).getTime());
    assert.ok(new Date(windows.sunriseAt).getTime() < new Date(windows.goldenAmEndAt).getTime());
    assert.ok(new Date(windows.goldenPmAt).getTime() < new Date(windows.sunsetAt).getTime());
    assert.ok(new Date(windows.sunsetAt).getTime() <= new Date(windows.blueHourEndAt).getTime());
  });

  it("picks tomorrow's sunrise at 22:25 AEDT instead of a stale golden label", () => {
    const at = sydneyDateAtMinutes(22 * 60 + 25, new Date("2026-12-24T00:00:00.000Z"));
    const next = nextSkyEvent(at);
    assert.equal(next.kind === "firstLight" || next.kind === "sunrise", true);
    assert.equal(next.tomorrow, true);
    const featured = featuredSkyDays(at);
    assert.equal(featured.rolled, true);
    assert.equal(featured.sunrise.dayKey, featured.sunset.dayKey);
    assert.notEqual(featured.sunrise.dayKey, skyWindowsFor(at).dayKey);
  });

  it("keeps today's sunset as the featured evening event at 16:00", () => {
    const at = sydneyDateAtMinutes(16 * 60, new Date("2026-12-24T00:00:00.000Z"));
    const next = nextSkyEvent(at);
    assert.equal(next.tomorrow, false);
    assert.ok(["goldenPm", "sunset", "blueHour"].includes(next.kind));
    assert.equal(featuredSkyDays(at).rolled, false);
  });
});

describe("sky scoring", () => {
  it("labels a vivid broken-cloud sunrise and a rain-hit sunset lower", () => {
    const vivid = scoreSkyEvent(
      { total: 42, low: 12, mid: 40, high: 48 },
      { humidity: 60, visibilityM: 20000, precipitationMm: 0 },
      "sunrise",
    );
    assert.equal(vivid.grade, "Epic");
    const wet = scoreSkyEvent(
      { total: 88, low: 80, mid: 40, high: 20 },
      { humidity: 95, visibilityM: 3000, precipitationMm: 1.2 },
      "sunset",
    );
    assert.equal(wet.grade, "Poor");
    assert.equal(skyGradeFromScore(80), "Great");
    assert.equal(skyGradeFromScore(60), "Good");
    assert.equal(skyGradeFromScore(86), "Epic");
  });
});
