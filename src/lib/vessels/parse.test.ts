import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendVesselWake,
  ingestSseChunk,
  mergeAisEvent,
  pruneStaleVessels,
  resolveHeading,
  sanitizeDestination,
  sanitizeSogKn,
  snapshotVessels,
  vesselWakeRuns,
  type VesselRecord,
} from "./parse";

describe("Open Waters AIS parser/merger", () => {
  it("merges PositionReport and ShipStaticData by MMSI", () => {
    const store = new Map<number, VesselRecord>();
    mergeAisEvent(store, {
      type: "event",
      mmsi: 503000111,
      msg_type: "PositionReport",
      lat: -33.85,
      lon: 151.21,
      time: "2026-12-24T11:00:00Z",
      message: { Sog: 8.2, Cog: 142, TrueHeading: 140 },
    });
    mergeAisEvent(store, {
      type: "event",
      mmsi: 503000111,
      msg_type: "ShipStaticData",
      time: "2026-12-24T11:00:02Z",
      message: {
        Name: "HARBOUR STAR@@@",
        Type: 52,
        Destination: "CIRCULAR QUAY",
        Dimension: { A: 12, B: 8, C: 3, D: 3 },
      },
    });
    const [ship] = snapshotVessels(store, Date.parse("2026-12-24T11:01:00Z"));
    assert.equal(ship?.name, "HARBOUR STAR");
    assert.equal(ship?.kind, "tug");
    assert.equal(ship?.sogKn, 8.2);
    assert.equal(ship?.headingDeg, 140);
    assert.equal(ship?.destination, "CIRCULAR QUAY");
    assert.equal(ship?.lengthM, 20);
  });

  it("falls back to COG when heading is missing or 511", () => {
    assert.equal(resolveHeading(511, 87), 87);
    assert.equal(resolveHeading(null, 210), 210);
    assert.equal(resolveHeading(null, 360), null);
    const store = new Map<number, VesselRecord>();
    ingestSseChunk(
      store,
      `data: {"type":"event","mmsi":503000222,"msg_type":"StandardClassBPositionReport","lat":-33.86,"lon":151.22,"time":"2026-12-24T11:00:00Z","message":{"Sog":0,"Cog":55,"TrueHeading":511}}\n`,
    );
    const [ship] = snapshotVessels(store);
    assert.equal(ship?.headingDeg, 55);
  });

  it("prunes vessels older than the 30 minute TTL", () => {
    const store = new Map<number, VesselRecord>();
    mergeAisEvent(
      store,
      {
        mmsi: 1,
        msg_type: "PositionReport",
        lat: -33.85,
        lon: 151.2,
        time: "2026-12-24T10:00:00Z",
      },
      Date.parse("2026-12-24T10:00:00Z"),
    );
    const removed = pruneStaleVessels(store, Date.parse("2026-12-24T10:31:00Z"));
    assert.equal(removed, 1);
    assert.equal(store.size, 0);
  });

  it("resets a ship wake after a jump and refuses a long streak", () => {
    const start = { lng: 151.21, lat: -33.85, height: 8, t: 1_000 };
    const nearby = { lng: 151.2103, lat: -33.8498, height: 8, t: 2_000 };
    const jumped = { lng: 151.24, lat: -33.84, height: 8, t: 3_000 };
    const grown = appendVesselWake(appendVesselWake([], start), nearby);
    assert.equal(grown.length, 2);
    const reset = appendVesselWake(grown, jumped);
    assert.equal(reset.length, 1);
    assert.equal(vesselWakeRuns([start, jumped]).length, 0);
    assert.equal(vesselWakeRuns([start, nearby]).length, 1);
  });

  it("drops AIS sentinel speeds and garbled destinations", () => {
    assert.equal(sanitizeSogKn(102.3), null);
    assert.equal(sanitizeSogKn(61), null);
    assert.equal(sanitizeSogKn(8.2), 8.2);
    assert.equal(sanitizeDestination("MANLY"), "MANLY");
    assert.equal(sanitizeDestination("@@@@@@PK1B@@^KEEP CL"), null);
    assert.equal(sanitizeDestination("--"), null);
    assert.equal(sanitizeDestination("@@@@@@@@@@@@@@@@@@J"), null);
    assert.equal(sanitizeDestination("@@@*@IZ@@@@@@@@T"), null);
    assert.equal(sanitizeDestination(" YDNEY"), null);
    assert.equal(sanitizeDestination(" ANLY"), null);

    const store = new Map<number, VesselRecord>();
    mergeAisEvent(store, {
      type: "event",
      mmsi: 503000333,
      msg_type: "PositionReport",
      lat: -33.85,
      lon: 151.21,
      time: "2026-12-24T11:00:00Z",
      message: { Sog: 102.3, Cog: 10, TrueHeading: 12 },
    });
    mergeAisEvent(store, {
      type: "event",
      mmsi: 503000333,
      msg_type: "ShipStaticData",
      time: "2026-12-24T11:00:02Z",
      message: { Name: "MANNING", Destination: "@@@@@@PK1B@@^KEEP CL" },
    });
    const [ship] = snapshotVessels(store, Date.parse("2026-12-24T11:01:00Z"));
    assert.equal(ship?.sogKn, null);
    assert.equal(ship?.destination, null);
  });
});
