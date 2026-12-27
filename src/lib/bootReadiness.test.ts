import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOOT_EXIT_MS,
  BOOT_EXIT_REDUCED_MS,
  BOOT_MIN_VISIBLE_MS,
  BOOT_TIMEOUT_MS,
  bootCanDismiss,
  bootExitDurationMs,
  bootMilestones,
  bootPhaseAfterExit,
  bootScreenMounted,
  bootStatusCopy,
  coreFeedsReady,
  nextBootPhase,
  type BootSignals,
} from "./bootReadiness";

const waiting: BootSignals = {
  capsSettled: false,
  sceneReady: false,
  weatherReady: false,
  transitReady: false,
  sunsetReady: false,
  skyReady: false,
  marineReady: false,
  flightsReady: false,
  timedOut: false,
  elapsedMs: BOOT_MIN_VISIBLE_MS,
};

const ready: BootSignals = {
  capsSettled: true,
  sceneReady: true,
  weatherReady: true,
  transitReady: true,
  sunsetReady: true,
  skyReady: true,
  marineReady: true,
  flightsReady: true,
  timedOut: false,
  elapsedMs: BOOT_MIN_VISIBLE_MS,
};

describe("boot readiness state machine", () => {
  it("keeps the window closed until the scene and every core feed settle", () => {
    assert.equal(coreFeedsReady(waiting), false);
    assert.equal(bootCanDismiss(waiting), false);
    assert.equal(
      bootCanDismiss({ ...ready, sceneReady: false }),
      false,
    );
    assert.equal(
      bootCanDismiss({ ...ready, weatherReady: false }),
      false,
    );
    assert.equal(bootCanDismiss(ready), true);
  });

  it("honours a minimum visible hold even when everything is already ready", () => {
    assert.equal(
      bootCanDismiss({ ...ready, elapsedMs: BOOT_MIN_VISIBLE_MS - 1 }),
      false,
    );
    assert.equal(bootCanDismiss(ready), true);
  });

  it("falls back after the timeout so a slow tile or API cannot hang the screen", () => {
    assert.equal(BOOT_TIMEOUT_MS, 12_000);
    assert.equal(
      bootCanDismiss({ ...waiting, timedOut: true, elapsedMs: BOOT_TIMEOUT_MS }),
      true,
    );
    assert.match(
      bootStatusCopy({ ...waiting, timedOut: true, elapsedMs: BOOT_TIMEOUT_MS }),
      /Opening the harbour/,
    );
  });

  it("advances visible → exiting → gone and then unmounts", () => {
    assert.equal(nextBootPhase("visible", false), "visible");
    assert.equal(nextBootPhase("visible", true), "exiting");
    assert.equal(nextBootPhase("exiting", true), "exiting");
    assert.equal(bootPhaseAfterExit("exiting"), "gone");
    assert.equal(bootPhaseAfterExit("visible"), "visible");
    assert.equal(nextBootPhase("gone", true), "gone");
    assert.equal(bootScreenMounted("visible"), true);
    assert.equal(bootScreenMounted("exiting"), true);
    assert.equal(bootScreenMounted("gone"), false);
  });

  it("shortens the exit when the viewer prefers reduced motion", () => {
    assert.equal(bootExitDurationMs(false), BOOT_EXIT_MS);
    assert.equal(bootExitDurationMs(true), BOOT_EXIT_REDUCED_MS);
    assert.ok(BOOT_EXIT_REDUCED_MS < BOOT_EXIT_MS);
  });

  it("reports harbour scene and live feed milestones from real signals", () => {
    const pending = bootMilestones(waiting);
    assert.deepEqual(
      pending.map((item) => [item.id, item.ready]),
      [
        ["scene", false],
        ["feeds", false],
      ],
    );
    const mid = bootMilestones({ ...ready, weatherReady: false });
    assert.equal(mid[0]?.ready, true);
    assert.equal(mid[1]?.ready, false);
    assert.equal(bootStatusCopy({ ...ready, sceneReady: false }), "Lighting the harbour");
    assert.equal(
      bootStatusCopy({ ...ready, flightsReady: false }),
      "Gathering live Sydney",
    );
    assert.equal(bootStatusCopy(ready), "The window is ready");
  });
});
