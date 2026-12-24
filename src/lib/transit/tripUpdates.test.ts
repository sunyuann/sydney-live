import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchTripUpdate, summariseTripUpdate } from "./tripUpdates";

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
});
