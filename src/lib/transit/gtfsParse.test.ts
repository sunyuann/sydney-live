import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRequire } from "node:module";
import { parseGtfsRtVehicleFeed } from "./tfnsw";
import { corridorRibbonEllipsoidM, sydneyEllipsoidHeight } from "../cesium/heights";
import {
  corridorLines,
  densifyCorridorPath,
  mergeFerryCorridors,
  splitCorridorJumps,
} from "./corridors";
import {
  appendWakePoint,
  corridorHudStrokes,
  corridorInk,
  splitProjectedRuns,
  wakeDrawableRuns,
  type WakePoint,
} from "../cesium/corridorOverlay";
import { distanceMeters } from "./kinematics";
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

  it("draws real ferry corridors and keeps bus spokes off the network", () => {
    const ferries = corridorLines({
      ...DEFAULT_MODE_VISIBILITY,
      train: false,
      nsw_train: false,
      metro: false,
      light_rail: false,
      bus: true,
      ferry: true,
    });
    assert.ok(ferries.length > 0);
    assert.ok(ferries.every((line) => line.mode === "ferry"));
    assert.ok(ferries.every((line) => line.path.length >= 2));
    const strokes = corridorHudStrokes(ferries, {
      timeOfDay: "day",
      linesVisible: true,
    });
    assert.ok(strokes.every((stroke) => stroke.height > 27));
    assert.ok(strokes.every((stroke) => stroke.coreAlpha <= 0.14));
    assert.ok(strokes.every((stroke) => stroke.coreWidth <= 0.9));
    assert.ok(strokes.every((stroke) => stroke.color === "#5AB031"));
    assert.equal(
      corridorHudStrokes(ferries, { timeOfDay: "day", linesVisible: false }).length,
      0,
    );
    const linesOn = corridorHudStrokes(ferries, {
      timeOfDay: "day",
      linesVisible: true,
    });
    assert.ok(linesOn.length > 0);
    const linesOff = corridorHudStrokes(ferries, {
      timeOfDay: "day",
      linesVisible: false,
    });
    assert.equal(linesOff.length, 0);
    const merged = mergeFerryCorridors(ferries);
    const ferryPoints = ferries.reduce((sum, line) => sum + line.path.length, 0);
    const mergedPoints = merged.reduce((sum, line) => sum + line.path.length, 0);
    assert.ok(merged.length > 0);
    assert.ok(mergedPoints <= ferryPoints);

    const f1 = ferries.find((line) => line.route === "F1");
    assert.ok(f1);
    assert.ok(f1.path.length > 8);
    const operaHouse: [number, number] = [151.2153, -33.8568];
    const closest = Math.min(
      ...f1.path.map((point) =>
        distanceMeters(point[0], point[1], operaHouse[0], operaHouse[1]),
      ),
    );
    assert.ok(closest > 180);

    const trains = corridorLines({
      ...DEFAULT_MODE_VISIBILITY,
      ferry: false,
      bus: false,
      metro: false,
      light_rail: false,
      nsw_train: false,
      train: true,
    });
    const bridge = trains.some((line) =>
      line.path.some(
        (point) =>
          point[0] > 151.205 &&
          point[0] < 151.216 &&
          point[1] > -33.853 &&
          point[1] < -33.847,
      ),
    );
    assert.equal(bridge, true);
    assert.equal(
      corridorLines({ ...DEFAULT_MODE_VISIBILITY, bus: true }).some(
        (line) => line.mode === "bus",
      ),
      false,
    );
  });

  it("keeps projected corridor strokes continuous between camera clips", () => {
    const runs = splitProjectedRuns([
      { x: 10, y: 10 },
      { x: 40, y: 18 },
      { x: 80, y: 22 },
      null,
      { x: 120, y: 30 },
      { x: 160, y: 36 },
    ]);
    assert.equal(runs.length, 2);
    assert.equal(runs[0]?.length, 3);
    assert.equal(runs[1]?.length, 2);
    assert.ok(corridorInk("night").core > corridorInk("day").core);
    assert.ok(corridorInk("day").core >= 0.14);
    assert.ok(corridorInk("day").core <= 0.18);
    assert.ok(corridorInk("night").core >= 0.18);
    assert.ok(corridorInk("night").core <= 0.26);
    assert.ok(corridorInk("golden").core < corridorInk("night").core);
  });

  it("splits corridor jumps instead of drawing a city-crossing chord", () => {
    const pieces = splitCorridorJumps(
      [
        [151.212, -33.85],
        [151.2118, -33.8504],
        [151.15, -33.9],
        [151.1504, -33.9003],
      ],
      500,
    );
    assert.equal(pieces.length, 2);
    assert.equal(pieces[0]?.length, 2);
    assert.equal(pieces[1]?.length, 2);
  });

  it("resets a wake after a teleport and refuses to draw a long streak", () => {
    const start: WakePoint = {
      lng: 151.209,
      lat: -33.868,
      height: 38,
      t: 1_000,
    };
    const nearby: WakePoint = {
      lng: 151.2094,
      lat: -33.8677,
      height: 38,
      t: 2_000,
    };
    const jumped: WakePoint = {
      lng: 151.23,
      lat: -33.85,
      height: 38,
      t: 3_000,
    };
    const grown = appendWakePoint(appendWakePoint([], start), nearby);
    assert.equal(grown.length, 2);
    const reset = appendWakePoint(grown, jumped);
    assert.equal(reset.length, 1);
    assert.equal(reset[0]?.lng, jumped.lng);

    const streak = wakeDrawableRuns([start, jumped]);
    assert.equal(streak.length, 0);

    const short = wakeDrawableRuns([start, nearby]);
    assert.equal(short.length, 1);
    assert.equal(short[0]?.length, 2);
  });
});
