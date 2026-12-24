import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  RAINVIEWER_MAX_ZOOM,
  rainviewerTileUrl,
  selectPastRadarFrames,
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
  });
});
