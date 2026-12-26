import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampPm25, formatPm25 } from "./air/clamp";
import { normalizeAirQuality } from "./air/normalize";
import { shouldFlyOnSelect, zoomPose2d, zoomPose3d } from "./cameraZoom";
import { formatDurationMinutes, formatInDuration, formatSlackBefore } from "./format/duration";
import { formatRefreshClock } from "./format/clock";
import { clampFuelMw, formatFuelMw, fuelBarWidthPct } from "./grid/clamp";
import { formatScoreBadge, gradeFromScore } from "./sky/grade";
import { skyGradeFromScore } from "./sky/score";
import { gradeFromScore as sunsetGradeFromScore } from "./sunset/score";
import { catchKindForView, resolveCatchTarget } from "./spots/catchEvent";
import {
  DEFAULT_CATCH_ORIGIN,
  googleMapsDirectionsUrl,
  originFromGeolocation,
  roughTravelMinutes,
} from "./spots/origin";
import { sydneyDateAtMinutes } from "./timePreview";
import { buildDemoSky } from "./sky/demo";

describe("unified colour grades", () => {
  it("uses the same Epic/Great/Good/Fair/Poor bands for Sky and Sunset", () => {
    assert.equal(gradeFromScore(85), "Epic");
    assert.equal(gradeFromScore(70), "Great");
    assert.equal(gradeFromScore(66), "Good");
    assert.equal(gradeFromScore(47), "Fair");
    assert.equal(gradeFromScore(20), "Poor");
    assert.equal(skyGradeFromScore(66), sunsetGradeFromScore(66));
    assert.equal(skyGradeFromScore(80), "Great");
  });

  it("formats the header badge with event, /100, and grade", () => {
    assert.equal(formatScoreBadge("Sunset", 66, "Good"), "Sunset 66/100 · Good");
    assert.equal(formatScoreBadge("Sunrise", 47, "Fair"), "Sunrise 47/100 · Fair");
    assert.equal(formatScoreBadge("Sunset", null), "Sunset —");
  });
});

describe("human duration formatting", () => {
  it("prints hours and minutes instead of raw 455 min", () => {
    assert.equal(formatDurationMinutes(455), "7 h 35 min");
    assert.equal(formatDurationMinutes(21), "21 min");
    assert.equal(formatDurationMinutes(60), "1 h");
    assert.equal(formatInDuration(455), "in 7 h 35 min");
    assert.equal(
      formatSlackBefore(455, "golden hour"),
      "arrive 7 h 35 min before golden hour",
    );
  });
});

describe("refresh clock", () => {
  it("formats midnight as 00:46 AEDT, never 00:46 pm", () => {
    const midnightish = Date.parse("2026-12-24T13:46:00.000Z"); // 00:46 AEDT on 25 Dec
    const label = formatRefreshClock(midnightish);
    assert.match(label, /^00:46 AEST|AEDT$/);
    assert.equal(label.includes("pm"), false);
    assert.equal(label.includes("am"), false);
  });
});

describe("fuel and PM2.5 clamping", () => {
  it("clamps −0 and tiny negative solar to 0", () => {
    assert.equal(clampFuelMw(-0), 0);
    assert.equal(clampFuelMw(-0.02), 0);
    assert.equal(clampFuelMw(-1.4), 0);
    assert.equal(formatFuelMw(-0.01), "0");
    assert.equal(formatFuelMw(-0), "0");
    assert.equal(clampFuelMw(-6.4, true), -6.4);
  });

  it("keeps fuel-bar widths proportional without a 1.5% floor", () => {
    assert.equal(fuelBarWidthPct(0.004), 0.4);
    assert.equal(fuelBarWidthPct(0.62), 62);
    assert.equal(fuelBarWidthPct(0), 0);
  });

  it("clamps negative PM2.5 sensor noise and labels the unit", () => {
    assert.equal(clampPm25(-2.4), 0);
    assert.equal(formatPm25(-2.4), "0.0 PM2.5 µg/m³");
    assert.equal(formatPm25(0.4), "< 1 PM2.5 µg/m³");
    assert.equal(formatPm25(8.2), "8.2 PM2.5 µg/m³");
    const regions = normalizeAirQuality([
      {
        Site_Id: 33,
        Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
        Value: -2.4,
      },
    ]);
    assert.equal(regions.find((row) => row.id === "east")?.pm25, 0);
  });
});

describe("camera zoom rules", () => {
  it("keeps single-click inspect-only and preserves previous fly poses for Zoom to", () => {
    assert.equal(shouldFlyOnSelect(), false);
    const spot2d = zoomPose2d({ kind: "spot", id: "a", lng: 151, lat: -33 });
    const spot3d = zoomPose3d({ kind: "spot", id: "a", lng: 151, lat: -33 });
    const veh2d = zoomPose2d({ kind: "vehicle", id: "v", lng: 151, lat: -33 });
    const veh3d = zoomPose3d({ kind: "vehicle", id: "v", lng: 151, lat: -33 });
    assert.equal(spot2d.zoom, 14.8);
    assert.equal(spot3d.heightM, 980);
    assert.equal(spot3d.pitchDeg, -32);
    assert.equal(veh2d.zoom, 14.2);
    assert.equal(veh2d.pitch, 64);
    assert.equal(veh3d.heightM, 720);
    assert.equal(veh3d.pitchDeg, -18);
  });
});

describe("catch origin fallback", () => {
  it("falls back to Circular Quay / CBD when location is denied or missing", () => {
    const denied = originFromGeolocation(null, "denied");
    assert.equal(denied.origin.name, DEFAULT_CATCH_ORIGIN.name);
    assert.equal(denied.origin.source, "default");
    assert.match(denied.note ?? "", /Circular Quay/);
    const granted = originFromGeolocation({ latitude: -33.89, longitude: 151.27 });
    assert.equal(granted.origin.source, "user");
    assert.equal(granted.note, null);
    assert.ok(roughTravelMinutes(4.2) >= 8);
    assert.ok(roughTravelMinutes(4.2) > Math.round((4.2 / 22) * 60 + 6));
  });

  it("builds a transit Google Maps link and includes origin when granted", () => {
    const bare = googleMapsDirectionsUrl({ destLat: -33.85, destLng: 151.22 });
    assert.match(bare, /destination=-33.85%2C151.22/);
    assert.match(bare, /travelmode=transit/);
    assert.equal(bare.includes("origin="), false);
    const withOrigin = googleMapsDirectionsUrl({
      destLat: -33.85,
      destLng: 151.22,
      originLat: -33.86,
      originLng: 151.21,
    });
    assert.match(withOrigin, /origin=-33.86%2C151.21/);
  });
});

describe("night-time Catch event", () => {
  it("keeps Live on sunset after dark and names tomorrow's sunrise on Sky", () => {
    const at = sydneyDateAtMinutes(21 * 60 + 46, new Date("2026-12-24T00:00:00.000Z"));
    const sky = buildDemoSky(at);
    assert.equal(catchKindForView("live", sky.nextEvent.kind), "sunset");
    assert.equal(catchKindForView("sky", sky.nextEvent.kind), "sunrise");
    const live = resolveCatchTarget({
      focusView: "live",
      at,
      sky,
      sunsetGoldenAt: sky.featuredSunset.goldenPmAt,
      sunsetAt: sky.featuredSunset.sunsetAt,
    });
    assert.equal(live.kind, "sunset");
    assert.match(live.eventLine, /sunset · golden from/);
    const skyCatch = resolveCatchTarget({ focusView: "sky", at, sky });
    assert.equal(skyCatch.kind, "sunrise");
    assert.match(skyCatch.title, /sunrise/i);
    assert.match(skyCatch.eventLine, /sunrise · golden from/);
  });
});

describe("catch reachability copy", () => {
  it("uses natural tomorrow wording and makes/too-late verdicts", async () => {
    const { reachabilityForSpot } = await import("./spots/reachability");
    const { SUNSET_SPOTS } = await import("./spots/catalog");
    const spot = SUNSET_SPOTS[0]!;
    const reach = reachabilityForSpot(spot, {
      msToGoldenHour: 20 * 60 * 60_000 + 14 * 60_000,
      msToSunset: 20 * 60 * 60_000 + 40 * 60_000,
      eventKind: "sunset",
      eventAt: "2026-12-26T08:30:00.000Z",
      eventTomorrow: true,
    });
    assert.match(reach.summary, /Tomorrow's sunset at /);
    assert.match(reach.summary, /in 20 h/);
    assert.match(reach.summary, /trip from Circular Quay/);
    assert.equal(reach.summary.includes("before golden hour"), false);
  });
});
