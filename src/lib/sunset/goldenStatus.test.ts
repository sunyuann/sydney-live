import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatGoldenCountdownMinutes,
  goldenTelemetryLabel,
  sunsetSpotsInWindow,
  sunsetWindowCountdown,
} from "./goldenStatus";
import { sydneyDateAtMinutes } from "../timePreview";

const GOLDEN = "2026-12-24T08:10:00.000Z"; // 19:10 Sydney
const SUNSET = "2026-12-24T09:05:00.000Z"; // 20:05 Sydney

describe("goldenTelemetryLabel", () => {
  it("counts down before golden hour", () => {
    const at = sydneyDateAtMinutes(18 * 60 + 40, new Date("2026-12-24T07:00:00.000Z"));
    const label = goldenTelemetryLabel(at, GOLDEN, SUNSET);
    assert.equal(label?.text, "Golden in 30m");
    assert.equal(label?.muted, false);
  });

  it("formats long countdowns as hours and minutes", () => {
    assert.equal(formatGoldenCountdownMinutes(45), "45m");
    assert.equal(formatGoldenCountdownMinutes(60), "1h");
    assert.equal(formatGoldenCountdownMinutes(192), "3h 12m");
    assert.equal(formatGoldenCountdownMinutes(180), "3h");
    const at = sydneyDateAtMinutes(16 * 60 + 0, new Date("2026-12-24T07:00:00.000Z"));
    const label = goldenTelemetryLabel(at, GOLDEN, SUNSET);
    assert.equal(label?.text, "Golden in 3h 10m");
    assert.equal(label?.muted, false);
  });

  it("says Golden now from golden hour through sunset + 25 min", () => {
    const during = sydneyDateAtMinutes(19 * 60 + 20, new Date("2026-12-24T07:00:00.000Z"));
    assert.equal(goldenTelemetryLabel(during, GOLDEN, SUNSET)?.text, "Golden now");

    const justAfter = sydneyDateAtMinutes(20 * 60 + 20, new Date("2026-12-24T07:00:00.000Z"));
    assert.equal(goldenTelemetryLabel(justAfter, GOLDEN, SUNSET)?.text, "Golden now");
  });

  it("hides Golden now after sunset + 25 min and at night preview 21:30", () => {
    const expired = sydneyDateAtMinutes(20 * 60 + 31, new Date("2026-12-24T07:00:00.000Z"));
    const expiredLabel = goldenTelemetryLabel(expired, GOLDEN, SUNSET);
    assert.notEqual(expiredLabel?.text, "Golden now");
    assert.equal(expiredLabel?.muted, true);
    assert.match(expiredLabel?.text ?? "", /^at /);

    const night = sydneyDateAtMinutes(21 * 60 + 30, new Date("2026-12-24T07:00:00.000Z"));
    const nightLabel = goldenTelemetryLabel(night, GOLDEN, SUNSET);
    assert.notEqual(nightLabel?.text, "Golden now");
    assert.equal(nightLabel?.muted, true);

    const rolledTomorrow = goldenTelemetryLabel(
      night,
      "2026-12-25T08:30:00.000Z",
      "2026-12-25T09:07:00.000Z",
    );
    assert.notEqual(rolledTomorrow?.text, "Golden now");
    assert.doesNotMatch(rolledTomorrow?.text ?? "", /Golden in \d{3,}m/);
    assert.equal(rolledTomorrow?.muted, true);
  });
});

describe("sunsetWindowCountdown", () => {
  it("never prints now for an expired window", () => {
    assert.equal(sunsetWindowCountdown(-1_000, "20:05"), "20:05");
    assert.equal(sunsetWindowCountdown(0, "19:10"), "19:10");
    assert.equal(sunsetWindowCountdown(90_000, "19:10"), "1m 30s");
  });
});

describe("sunsetSpotsInWindow", () => {
  it("auto-shows from 60 minutes before golden hour through sunset", () => {
    const before = sydneyDateAtMinutes(18 * 60 + 5, new Date("2026-12-24T07:00:00.000Z"));
    const lead = sydneyDateAtMinutes(18 * 60 + 15, new Date("2026-12-24T07:00:00.000Z"));
    const after = sydneyDateAtMinutes(20 * 60 + 10, new Date("2026-12-24T07:00:00.000Z"));
    assert.equal(sunsetSpotsInWindow(before, GOLDEN, SUNSET), false);
    assert.equal(sunsetSpotsInWindow(lead, GOLDEN, SUNSET), true);
    assert.equal(sunsetSpotsInWindow(after, GOLDEN, SUNSET), false);
  });
});

describe("sydneyDateAtMinutes", () => {
  it("keeps an evening preview on the current Sydney day", () => {
    const now = new Date("2026-12-24T09:54:00.000Z"); // 20:54 Sydney
    const preview = sydneyDateAtMinutes(18 * 60 + 40, now);
    assert.equal(
      preview.toLocaleString("en-AU", {
        timeZone: "Australia/Sydney",
        hour12: false,
      }),
      "24/12/2026, 18:40:00",
    );
  });
});
