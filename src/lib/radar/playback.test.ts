import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampRadarIndex,
  formatRadarClock,
  latestRadarIndex,
  nextRadarIndex,
  nextRadarPreloadIndex,
  prevRadarIndex,
  radarAutoPlayAllowed,
  radarFrameAt,
  wrapRadarIndex,
} from "./playback";

const frames = [
  { time: 1_735_084_800, path: "/v2/radar/a" },
  { time: 1_735_085_400, path: "/v2/radar/b" },
  { time: 1_735_086_000, path: "/v2/radar/c" },
];

describe("RainViewer radar playback", () => {
  it("steps and wraps across the past-2h frame list", () => {
    assert.equal(wrapRadarIndex(0, 3), 0);
    assert.equal(nextRadarIndex(0, 3), 1);
    assert.equal(nextRadarIndex(2, 3), 0);
    assert.equal(prevRadarIndex(0, 3), 2);
    assert.equal(latestRadarIndex(13), 12);
    assert.equal(clampRadarIndex(99, 13), 12);
    assert.equal(radarFrameAt(frames, 1)?.path, "/v2/radar/b");
    assert.equal(radarFrameAt(frames, 9)?.path, "/v2/radar/c");
    assert.equal(nextRadarPreloadIndex(2, 3), 0);
    assert.equal(nextRadarPreloadIndex(0, 1), null);
  });

  it("formats the selected frame clock in Australia/Sydney", () => {
    const label = formatRadarClock(frames[0]!.time);
    assert.match(label, /^\d{2}:\d{2} A(E)?DT$/);
    const sydneyHour = new Intl.DateTimeFormat("en-AU", {
      timeZone: "Australia/Sydney",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(frames[0]!.time * 1000));
    assert.equal(label.startsWith(sydneyHour), true);
  });

  it("pauses auto-play for reduced motion or a hidden tab", () => {
    assert.equal(
      radarAutoPlayAllowed({ playing: true, reducedMotion: false, hidden: false }),
      true,
    );
    assert.equal(
      radarAutoPlayAllowed({ playing: true, reducedMotion: true, hidden: false }),
      false,
    );
    assert.equal(
      radarAutoPlayAllowed({ playing: true, reducedMotion: false, hidden: true }),
      false,
    );
    assert.equal(
      radarAutoPlayAllowed({ playing: false, reducedMotion: false, hidden: false }),
      false,
    );
  });
});
