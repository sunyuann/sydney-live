import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  RAINVIEWER_MAX_ZOOM,
  rainviewerTileImageUrl,
  rainviewerTileUrl,
  selectPastRadarFrames,
  tilesCoveringBbox,
} from "./select";

describe("RainViewer past-frame selector", () => {
  it("keeps only past frames and ignores discontinued nowcast", () => {
    const frames = selectPastRadarFrames({
      host: "https://tilecache.rainviewer.com",
      radar: {
        past: [
          { time: 20, path: "/v2/radar/b" },
          { time: 10, path: "/v2/radar/a" },
        ],
        nowcast: [{ time: 30, path: "/v2/radar/now" }],
      },
    });
    assert.deepEqual(
      frames.map((frame) => frame.path),
      ["/v2/radar/a", "/v2/radar/b"],
    );
    assert.equal(RAINVIEWER_MAX_ZOOM, 7);
    assert.match(
      rainviewerTileUrl("https://tilecache.rainviewer.com", "/v2/radar/a"),
      /\{z\}/,
    );
    assert.match(
      rainviewerTileImageUrl(
        "https://tilecache.rainviewer.com",
        "/v2/radar/a",
        7,
        117,
        76,
      ),
      /\/7\/117\/76\//,
    );
    const tiles = tilesCoveringBbox(
      { west: 150.52, south: -34.28, east: 151.48, north: -33.32 },
      7,
    );
    assert.ok(tiles.length >= 1);
    assert.ok(tiles.every((tile) => tile.z === 7));
  });
});
