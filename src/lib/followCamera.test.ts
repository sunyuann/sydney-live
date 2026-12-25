import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Aircraft } from "@/lib/flights";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { HarbourVessel } from "@/lib/vessels";
import {
  chaseCameraPose,
  dampChasePose,
  followButtonLabel,
  followPillText,
  isFollowStale,
  nextFollowMisses,
  matchFollowVehicle,
  resolveFollowFix,
  shouldCancelFollow,
  stableVehicleFollowKey,
} from "./followCamera";

const vehicle = {
  id: "sydneytrains:T1-1",
  mode: "train",
  route: "T1",
  destination: "City",
  lng: 151.21,
  lat: -33.86,
  bearing: 90,
  speedKmh: 40,
  delaySec: 0,
  updatedAt: 0,
  displayLng: 151.211,
  displayLat: -33.861,
  displayBearing: 92,
} as GlideVehicle;

const craft: Aircraft = {
  id: "abc",
  callsign: "QFA1",
  type: "A388",
  registration: "VH-OQA",
  lng: 151.18,
  lat: -33.94,
  altitudeM: 900,
  headingDeg: 160,
  speedKt: 180,
  vertRateFpm: -700,
  onGround: false,
};

const ship: HarbourVessel = {
  mmsi: 503000111,
  name: "Harbour Star",
  kind: "passenger",
  typeCode: 60,
  lat: -33.85,
  lon: 151.22,
  sogKn: 8,
  headingDeg: 40,
  cogDeg: 42,
  destination: null,
  lengthM: 40,
  beamM: 8,
  lastSeenAt: 0,
  ageMs: 0,
};

describe("follow camera helpers", () => {
  it("places the chase camera behind the entity and above the surface", () => {
    const pose = chaseCameraPose(
      { lng: 151.21, lat: -33.86, heightM: 18, headingDeg: 90 },
      "vehicle",
    );
    assert.ok(pose.lng < 151.21, "eastbound chase sits west of the vehicle");
    assert.ok(pose.height >= 120);
    assert.equal(Math.round(pose.headingDeg), 90);
    assert.ok(pose.pitchDeg < 0);
  });

  it("damps toward the next pose instead of snapping", () => {
    const from = {
      lng: 151.2,
      lat: -33.86,
      height: 200,
      headingDeg: 10,
      pitchDeg: -20,
    };
    const to = {
      lng: 151.22,
      lat: -33.85,
      height: 260,
      headingDeg: 40,
      pitchDeg: -16,
    };
    const mid = dampChasePose(from, to, 0.25);
    assert.ok(mid.lng > from.lng && mid.lng < to.lng);
    assert.ok(mid.height > from.height && mid.height < to.height);
    assert.ok(mid.headingDeg > from.headingDeg && mid.headingDeg < to.headingDeg);
  });

  it("cancels on user drag/zoom/preset/view/escape and ignores programmatic moves", () => {
    assert.equal(shouldCancelFollow({ reason: "drag", userInitiated: true }), true);
    assert.equal(shouldCancelFollow({ reason: "zoom", userInitiated: true }), true);
    assert.equal(shouldCancelFollow({ reason: "zoom", userInitiated: false }), false);
    assert.equal(shouldCancelFollow({ reason: "preset" }), true);
    assert.equal(shouldCancelFollow({ reason: "view" }), true);
    assert.equal(shouldCancelFollow({ reason: "escape" }), true);
    assert.equal(shouldCancelFollow({ reason: "stale" }), true);
  });

  it("treats a dropped live entity as stale after a short miss window", () => {
    let misses = 0;
    misses = nextFollowMisses(true, misses);
    assert.equal(isFollowStale(true, misses), false);
    misses = nextFollowMisses(false, misses);
    misses = nextFollowMisses(false, misses);
    misses = nextFollowMisses(false, misses);
    assert.equal(isFollowStale(false, misses), false);
    misses = nextFollowMisses(false, misses);
    assert.equal(isFollowStale(false, misses), true);
  });

  it("resolves live vehicle, flight, and AIS fixes and labels the follow chrome", () => {
    const v = resolveFollowFix(
      { kind: "vehicle", id: vehicle.id, label: "T1" },
      [vehicle],
      [],
      [],
    );
    assert.equal(v?.lng, vehicle.displayLng);
    const f = resolveFollowFix(
      { kind: "flight", id: craft.id, label: craft.callsign },
      [],
      [craft],
      [],
    );
    assert.equal(f?.heightM, 900);
    const s = resolveFollowFix(
      { kind: "ship", id: String(ship.mmsi), label: ship.name ?? "" },
      [],
      [],
      [ship],
    );
    assert.equal(s?.lng, ship.lon);
    assert.equal(
      resolveFollowFix(
        { kind: "vehicle", id: "missing", label: "T1" },
        [vehicle],
        [],
        [],
      ),
      null,
    );
    assert.equal(followButtonLabel(false), "Follow");
    assert.equal(followButtonLabel(true), "Following · Stop");
    assert.equal(followPillText("QFA1"), "Following QFA1 · Stop");
  });

  it("keeps Follow locked when a Metro id rotates its embedded timestamp", () => {
    const first = {
      ...vehicle,
      id: "metro:1/2026-12-25T05:49:47Z/RS008",
      mode: "metro",
      route: "M1",
    } as GlideVehicle;
    const rolled = {
      ...first,
      id: "metro:1/2026-12-25T05:50:02Z/RS008",
      displayLng: 151.214,
      displayLat: -33.862,
    } as GlideVehicle;
    assert.equal(
      stableVehicleFollowKey(first.id),
      stableVehicleFollowKey(rolled.id),
    );
    const locked = matchFollowVehicle(first.id, [rolled]);
    assert.equal(locked?.id, rolled.id);
    const fix = resolveFollowFix(
      { kind: "vehicle", id: first.id, label: "M1 Metro" },
      [rolled],
      [],
      [],
    );
    assert.equal(fix?.lng, rolled.displayLng);
    assert.equal(
      resolveFollowFix(
        { kind: "flight", id: craft.id, label: craft.callsign },
        [],
        [craft],
        [],
      )?.lat,
      craft.lat,
    );
    assert.equal(
      resolveFollowFix(
        { kind: "ship", id: String(ship.mmsi), label: ship.name ?? "" },
        [],
        [],
        [ship],
      )?.lng,
      ship.lon,
    );
  });

  it("still counts a genuine Metro disappearance as a stale miss", () => {
    const gone = resolveFollowFix(
      {
        kind: "vehicle",
        id: "metro:1/2026-12-25T05:49:47Z/RS008",
        label: "M1 Metro",
      },
      [
        {
          ...vehicle,
          id: "metro:1/2026-12-25T05:50:02Z/RS099",
          mode: "metro",
          route: "M1",
        } as GlideVehicle,
      ],
      [],
      [],
    );
    assert.equal(gone, null);
    let misses = 0;
    misses = nextFollowMisses(false, misses);
    misses = nextFollowMisses(false, misses);
    misses = nextFollowMisses(false, misses);
    misses = nextFollowMisses(false, misses);
    assert.equal(isFollowStale(false, misses), true);
  });
});
