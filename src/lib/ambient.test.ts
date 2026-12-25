import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AMBIENT_IDLE_MS,
  ambientChromeHidden,
  ambientDriftAllowed,
  nextAmbientPreset,
} from "./ambient";

describe("ambient / kiosk helpers", () => {
  it("cycles Harbour → Bridge → CBD → Bondi → Airport", () => {
    assert.equal(nextAmbientPreset("harbour").id, "bridge");
    assert.equal(nextAmbientPreset("airport").id, "harbour");
    assert.equal(nextAmbientPreset(null).id, "harbour");
  });

  it("hides chrome only after idle, and never auto-drifts with reduced motion", () => {
    assert.equal(
      ambientChromeHidden({ ambient: true, idleMs: AMBIENT_IDLE_MS, hiddenTab: false }),
      true,
    );
    assert.equal(
      ambientChromeHidden({ ambient: true, idleMs: 1200, hiddenTab: false }),
      false,
    );
    assert.equal(
      ambientDriftAllowed({
        ambient: true,
        reducedMotion: true,
        hiddenTab: false,
        paused: false,
        following: false,
      }),
      false,
    );
    assert.equal(
      ambientDriftAllowed({
        ambient: true,
        reducedMotion: false,
        hiddenTab: true,
        paused: false,
        following: false,
      }),
      false,
    );
  });
});
