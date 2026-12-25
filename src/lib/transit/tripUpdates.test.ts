import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { delaySummary } from "./delays";
import { matchTripUpdate, summariseTripUpdate } from "./tripUpdates";
import type { Vehicle } from "./types";

describe("GTFS-RT trip-update matcher", () => {
  it("derives delay seconds and the next upcoming stop", () => {
    const now = Date.parse("2026-12-24T04:00:00Z");
    const parsed = summariseTripUpdate(
      {
        trip: { tripId: "trip-9", routeId: "T1" },
        vehicle: { id: "veh-9" },
        delay: 240,
        stopTimeUpdate: [
          {
            stopId: "200060",
            arrival: { time: now / 1000 - 120, delay: 180 },
          },
          {
            stopId: "200080",
            arrival: { time: now / 1000 + 360, delay: 240 },
          },
        ],
      },
      "train",
      "sydneytrains",
      now,
    );
    assert.ok(parsed);
    assert.equal(parsed?.delaySec, 240);
    const match = matchTripUpdate(
      { id: "sydneytrains:veh-9", tripId: "trip-9", route: "T1", mode: "train" },
      parsed ? [parsed] : [],
      now,
    );
    assert.equal(match?.delaySec, 240);
    assert.equal(match?.nextStopId, "200080");
    assert.equal(match?.nextStopEtaMin, 6);
  });

  it("uses a non-zero upcoming stop delay when trip delay is 0", () => {
    const now = Date.parse("2026-12-24T04:00:00Z");
    const parsed = summariseTripUpdate(
      {
        trip: { tripId: "trip-late", routeId: "T1" },
        delay: 0,
        stopTimeUpdate: [
          {
            stopId: "200080",
            arrival: { time: now / 1000 + 180, delay: 420 },
          },
        ],
      },
      "train",
      "sydneytrains",
      now,
    );
    assert.equal(parsed?.delaySec, 420);
  });

  it("computes ETA from departure.time when arrival.time is 0", () => {
    const now = Date.parse("2026-12-24T04:00:00Z");
    const parsed = summariseTripUpdate(
      {
        trip: { tripId: "trip-dep", routeId: "T1" },
        delay: 0,
        stopTimeUpdate: [
          {
            stopId: "200020",
            arrival: { time: 0, delay: 0 },
            departure: { time: now / 1000 + 240, delay: 60 },
          },
        ],
      },
      "train",
      "sydneytrains",
      now,
    );
    assert.ok(parsed);
    const match = matchTripUpdate(
      { id: "sydneytrains:trip-dep", tripId: "trip-dep", route: "T1", mode: "train" },
      parsed ? [parsed] : [],
      now,
    );
    assert.equal(match?.nextStopId, "200020");
    assert.equal(match?.nextStopEtaMin, 4);
    assert.equal(match?.delaySec, 60);
  });

  it("counts trips delayed by 300s or more", () => {
    const vehicles: Vehicle[] = [
      {
        id: "sydneytrains:a",
        mode: "train",
        route: "T1",
        destination: "City",
        lng: 151.2,
        lat: -33.86,
        bearing: 0,
        speedKmh: 40,
        delaySec: 420,
        updatedAt: 0,
      },
      {
        id: "sydneytrains:b",
        mode: "train",
        route: "T1",
        destination: "City",
        lng: 151.21,
        lat: -33.87,
        bearing: 0,
        speedKmh: 40,
        delaySec: 40,
        updatedAt: 0,
      },
    ];
    assert.deepEqual(delaySummary(vehicles), { onTime: 1, delayed: 1 });
  });
});
