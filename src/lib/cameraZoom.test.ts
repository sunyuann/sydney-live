import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { zoomCamera3d, zoomPose3d, zoomTargetHeightM } from "./cameraZoom";
import { cesiumLookAtPose } from "./cesium/lookAt";
import { distanceMeters } from "./motion/interpolate";

describe("3D zoom-to camera", () => {
  it("stands off the target so the look-at pose centres the location", () => {
    const target = {
      kind: "spot" as const,
      id: "mrs-macquaries",
      lng: 151.2225,
      lat: -33.8595,
      aspect: "harbour-west",
    };
    const pose = zoomPose3d(target);
    const camera = zoomCamera3d(target);
    const offsetM = distanceMeters(camera.lng, camera.lat, target.lng, target.lat);

    assert.ok(offsetM > 400, `camera should stand off the pin, got ${offsetM}m`);
    assert.ok(
      Math.abs(camera.lng - target.lng) > 0.001 ||
        Math.abs(camera.lat - target.lat) > 0.001,
    );
    assert.equal(camera.height, pose.heightM);

    const look = cesiumLookAtPose(camera, {
      lng: target.lng,
      lat: target.lat,
      height: zoomTargetHeightM(target),
    });
    assert.ok(Math.abs(look.headingDeg - pose.headingDeg) < 1.5);
    assert.ok(Math.abs(look.pitchDeg - pose.pitchDeg) < 1.5);
    assert.ok(look.pitchDeg < 0);
  });

  it("centres vehicles, flights, hubs, and beaches the same way", () => {
    const samples = [
      { kind: "vehicle" as const, id: "v", lng: 151.21, lat: -33.86, headingDeg: 40 },
      { kind: "flight" as const, id: "f", lng: 151.18, lat: -33.94, headingDeg: 70, heightM: 380 },
      { kind: "hub" as const, id: "h", lng: 151.206, lat: -33.883 },
      { kind: "beach" as const, id: "b", lng: 151.2748, lat: -33.8906 },
      { kind: "ship" as const, id: "s", lng: 151.23, lat: -33.85, headingDeg: 120 },
    ];
    for (const target of samples) {
      const camera = zoomCamera3d(target);
      const look = cesiumLookAtPose(camera, {
        lng: target.lng,
        lat: target.lat,
        height: zoomTargetHeightM(target),
      });
      const pose = zoomPose3d(target);
      assert.ok(
        distanceMeters(camera.lng, camera.lat, target.lng, target.lat) > 200,
        target.kind,
      );
      assert.ok(Math.abs(look.headingDeg - pose.headingDeg) < 2, target.kind);
      assert.ok(Math.abs(look.pitchDeg - pose.pitchDeg) < 2, target.kind);
    }
  });
});
