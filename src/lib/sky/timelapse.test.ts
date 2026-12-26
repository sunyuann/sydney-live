import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TIMELAPSE_DAY_MS,
  advanceTimelapse,
  clampDayMinutes,
  nextTimelapseSpeed,
  timelapseAutoPlayAllowed,
  timelapseDurationMs,
  wrapDayMinutes,
} from "./timelapse";

describe("simulated sky timelapse helpers", () => {
  it("sweeps a full day in about 28 seconds at 1×", () => {
    assert.equal(TIMELAPSE_DAY_MS, 28_000);
    assert.equal(timelapseDurationMs(1), 28_000);
    assert.equal(timelapseDurationMs(2), 14_000);
    const mid = advanceTimelapse({ startMinutes: 0, elapsedMs: 14_000 });
    assert.equal(Math.round(mid.minutes), 720);
    assert.equal(mid.done, false);
    const end = advanceTimelapse({ startMinutes: 0, elapsedMs: 28_000 });
    assert.equal(end.minutes, 1439);
    assert.equal(end.done, true);
  });

  it("loops past midnight and wraps minute values", () => {
    const looped = advanceTimelapse({
      startMinutes: 1400,
      elapsedMs: 2_000,
      loop: true,
    });
    assert.equal(looped.done, false);
    assert.ok(looped.minutes < 1400);
    assert.equal(wrapDayMinutes(1440), 0);
    assert.equal(clampDayMinutes(-10), 1430);
    assert.equal(nextTimelapseSpeed(1), 2);
    assert.equal(nextTimelapseSpeed(2), 1);
  });

  it("stops playback when leaving Sky view or hiding the tab", () => {
    assert.equal(
      timelapseAutoPlayAllowed({ playing: true, hidden: false, skyView: true }),
      true,
    );
    assert.equal(
      timelapseAutoPlayAllowed({ playing: true, hidden: true, skyView: true }),
      false,
    );
    assert.equal(
      timelapseAutoPlayAllowed({ playing: true, hidden: false, skyView: false }),
      false,
    );
    assert.equal(
      timelapseAutoPlayAllowed({
        playing: true,
        hidden: false,
        skyView: false,
        scrubberVisible: true,
      }),
      true,
    );
  });
});
