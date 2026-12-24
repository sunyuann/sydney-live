import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRequire } from "node:module";
import { parseGtfsRtVehicleFeed } from "./tfnsw";
import { corridorRibbonEllipsoidM, sydneyEllipsoidHeight } from "../cesium/heights";
import { corridorLines, densifyCorridorPath } from "./corridors";
import {
  corridorOverlaySamples,
  corridorSampleStepM,
} from "../cesium/corridorOverlay";
import { DEFAULT_MODE_VISIBILITY } from "./types";

const require = createRequire(import.meta.url);
const loaded = require("gtfs-realtime-bindings") as {
  transit_realtime?: {
    FeedMessage: {
      fromObject: (value: unknown) => unknown;
      encode: (value: unknown) => { finish: () => Uint8Array };
    };
  };
  default?: {
    transit_realtime: {
      FeedMessage: {
        fromObject: (value: unknown) => unknown;
        encode: (value: unknown) => { finish: () => Uint8Array };
      };
    };
  };
};
const transit_realtime =
  loaded.transit_realtime ?? loaded.default?.transit_realtime;
if (!transit_realtime) {
  throw new Error("gtfs-realtime-bindings missing transit_realtime");
}
const FeedMessage = transit_realtime.FeedMessage;

function encodeFeed(feed: unknown): ArrayBuffer {
  const message = FeedMessage.fromObject(feed);
  const bytes = FeedMessage.encode(message).finish();
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

describe("parseGtfsRtVehicleFeed", () => {
  it("treats omitted Sydney Trains bearing/speed as unknown, not 0", async () => {
    const buffer = encodeFeed({
      header: { gtfsRealtimeVersion: "2.0", timestamp: 1 },
      entity: [
        {
          id: "186",
          vehicle: {
            trip: { tripId: "W754", routeId: "T1" },
            position: { latitude: -33.8688, longitude: 151.2093 },
            vehicle: { id: "7829", label: "T1" },
          },
        },
      ],
    });
    const parsed = await parseGtfsRtVehicleFeed(buffer, "train", "sydneytrains");
    assert.equal(parsed.vehicles.length, 1);
    assert.equal(parsed.vehicles[0]?.bearing, null);
    assert.equal(parsed.vehicles[0]?.speedKmh, null);
  });

  it("keeps a real ferry bearing and converts m/s to km/h", async () => {
    const buffer = encodeFeed({
      header: { gtfsRealtimeVersion: "2.0", timestamp: 1 },
      entity: [
        {
          id: "F8-1",
          vehicle: {
            trip: { routeId: "F8" },
            position: {
              latitude: -33.85,
              longitude: 151.22,
              bearing: 301,
              speed: 6.111,
            },
          },
        },
      ],
    });
    const parsed = await parseGtfsRtVehicleFeed(buffer, "ferry", "ferries");
    assert.equal(parsed.vehicles[0]?.bearing, 301);
    assert.equal(parsed.vehicles[0]?.speedKmh, 22);
  });

  it("reports an empty CSELR-style feed without inventing vehicles", async () => {
    const buffer = encodeFeed({
      header: { gtfsRealtimeVersion: "2.0", timestamp: 1 },
      entity: [],
    });
    const parsed = await parseGtfsRtVehicleFeed(
      buffer,
      "light_rail",
      "lightrail-cbdandsoutheast",
    );
    assert.equal(parsed.entityCount, 0);
    assert.equal(parsed.vehicles.length, 0);
  });

  it("skips TfNSW 0,0 no-GPS fixes", async () => {
    const buffer = encodeFeed({
      header: { gtfsRealtimeVersion: "2.0", timestamp: 1 },
      entity: [
        {
          id: "lr-1",
          vehicle: {
            trip: { routeId: "L2" },
            position: { latitude: 0, longitude: 0, bearing: 90, speed: 4 },
          },
        },
      ],
    });
    const parsed = await parseGtfsRtVehicleFeed(
      buffer,
      "light_rail",
      "lightrail-cbdandsoutheast",
    );
    assert.equal(parsed.vehicleEntityCount, 1);
    assert.equal(parsed.skippedNoPosition, 1);
    assert.equal(parsed.vehicles.length, 0);
  });
});

describe("3D corridor heights", () => {
  it("lifts harbour ribbons above the Sydney geoid", () => {
    assert.ok(sydneyEllipsoidHeight(0) > 22);
    assert.ok(corridorRibbonEllipsoidM("ferry") > 27);
    assert.ok(corridorRibbonEllipsoidM("train") > corridorRibbonEllipsoidM("ferry"));
  });

  it("densifies long corridor segments", () => {
    const path: [number, number][] = [
      [151.2108, -33.861],
      [151.284, -33.8],
    ];
    const dense = densifyCorridorPath(path, 80);
    assert.ok(dense.length > path.length);
    assert.deepEqual(dense[0], path[0]);
    assert.deepEqual(dense[dense.length - 1], path[1]);
  });

  it("samples ferry ribbons as always-on-top harbour points", () => {
    const ferries = corridorLines({
      ...DEFAULT_MODE_VISIBILITY,
      train: false,
      nsw_train: false,
      metro: false,
      light_rail: false,
      bus: false,
      ferry: true,
    });
    const samples = corridorOverlaySamples(ferries);
    assert.ok(ferries.length > 0);
    assert.ok(samples.length > ferries.length);
    assert.ok(samples.every((sample) => sample.height > 27));
    assert.ok(samples.every((sample) => sample.coreAlpha > 0.9));
    assert.equal(corridorSampleStepM("ferry"), 18);
    const harbour = samples.some(
      (sample) =>
        sample.lng > 151.2 &&
        sample.lng < 151.29 &&
        sample.lat > -33.87 &&
        sample.lat < -33.79,
    );
    assert.equal(harbour, true);
  });
});
