import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sydneyDateAtMinutes } from "../timePreview";
import { skyWindowsFor } from "./windows";
import {
  formatScrubbedSkyScore,
  formatSimulatedStamp,
  interpolateHourly,
  skyPhaseLabel,
  skyReadoutAt,
  sunAnglesAt,
} from "./scrubber";
import { buildDemoSky } from "./demo";

const hours = [
  {
    minutes: 0,
    cloudCover: 10,
    cloudLow: 5,
    cloudMid: 8,
    cloudHigh: 12,
    humidity: 60,
    visibilityM: 20000,
    precipitationMm: 0,
  },
  {
    minutes: 60,
    cloudCover: 50,
    cloudLow: 25,
    cloudMid: 40,
    cloudHigh: 30,
    humidity: 80,
    visibilityM: 10000,
    precipitationMm: 1,
  },
];

describe("24h sky scrubber helpers", () => {
  it("interpolates hourly Open-Meteo samples across the day", () => {
    const mid = interpolateHourly(hours, 30);
    assert.ok(mid);
    assert.equal(mid.cloudCover, 30);
    assert.equal(mid.humidity, 70);
    assert.equal(interpolateHourly(hours, 0)?.cloudCover, 10);
    assert.equal(interpolateHourly(hours, 90)?.cloudCover, 50);
    assert.equal(interpolateHourly([], 12), null);
  });

  it("labels Sydney sun phases from first light through night", () => {
    const noon = sydneyDateAtMinutes(12 * 60, new Date("2026-12-24T00:00:00.000Z"));
    const windows = skyWindowsFor(noon);
    const at = (mins: number) => sydneyDateAtMinutes(mins, noon);

    const firstLightMins = Math.max(
      0,
      Math.round(
        (new Date(windows.firstLightAt).getTime() - sydneyDateAtMinutes(0, noon).getTime()) /
          60_000,
      ) + 4,
    );
    assert.equal(skyPhaseLabel(at(firstLightMins), windows), "First light");
    assert.equal(skyPhaseLabel(at(12 * 60), windows), "Midday");
    assert.equal(skyPhaseLabel(at(2 * 60), windows), "Night");

    const goldenPmMins = Math.round(
      (new Date(windows.goldenPmAt).getTime() - sydneyDateAtMinutes(0, noon).getTime()) /
        60_000,
    ) + 8;
    assert.equal(skyPhaseLabel(at(goldenPmMins), windows), "Golden hour");
  });

  it("formats a simulated stamp in Sydney local time", () => {
    const stamp = formatSimulatedStamp(
      19 * 60 + 42,
      new Date("2026-12-24T00:00:00.000Z"),
    );
    assert.match(stamp, /^Simulated · 19:42 A(E)?DT$/);
    assert.equal(formatScrubbedSkyScore(19 * 60 + 35, 96, "Epic"), "19:35 sky 96/100 · Epic");
  });

  it("reads cloud cover and a sunrise or sunset score at the scrubbed hour", () => {
    const sky = buildDemoSky(sydneyDateAtMinutes(18 * 60, new Date("2026-12-24T00:00:00.000Z")));
    const sunset = skyReadoutAt(sky, 19 * 60 + 40, new Date("2026-12-24T00:00:00.000Z"));
    assert.ok(sunset.cloudCover >= 0 && sunset.cloudCover <= 100);
    assert.equal(sunset.event, "sunset");
    assert.ok(sunset.score != null && sunset.score >= 0);
    const night = skyReadoutAt(sky, 2 * 60, new Date("2026-12-24T00:00:00.000Z"));
    assert.equal(night.event, null);
    const sun = sunAnglesAt(sydneyDateAtMinutes(12 * 60, new Date("2026-12-24T00:00:00.000Z")));
    assert.ok(sun.elevationDeg > 20);
  });
});
