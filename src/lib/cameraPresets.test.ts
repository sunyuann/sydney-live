import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CAMERA_PRESETS,
  cameraPresetById,
  cesiumPoseForPreset,
} from "./cameraPresets";
import { SYDNEY } from "./sydney";

describe("Cesium camera URL presets", () => {
  it("lands Bondi, Bridge, CBD, and Airport on their own 3D poses", () => {
    for (const id of ["bondi", "bridge", "cbd", "airport"] as const) {
      const preset = cameraPresetById(id);
      assert.ok(preset, id);
      const pose = cesiumPoseForPreset(preset);
      assert.equal(pose.lng, preset!.cesium.lng);
      assert.equal(pose.lat, preset!.cesium.lat);
      assert.notEqual(pose.lat, SYDNEY.cesiumHero.lat);
      assert.notEqual(pose.lng, SYDNEY.cesiumHero.lng);
    }
  });

  it("keeps the default Harbour pose on the hero stand", () => {
    const harbour = cesiumPoseForPreset(cameraPresetById("harbour"));
    assert.equal(harbour.lng, SYDNEY.cesiumHero.lng);
    assert.equal(harbour.lat, SYDNEY.cesiumHero.lat);
    assert.equal(harbour.height, SYDNEY.cesiumHero.height);
    assert.equal(cesiumPoseForPreset(null).lng, CAMERA_PRESETS[0]!.cesium.lng);
  });
});
