import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { modeFromClass, platformFromDeparture } from "./departures";

describe("TfNSW departure product class", () => {
  it("maps Trip Planner product.class values to modes", () => {
    assert.equal(modeFromClass(1), "train");
    assert.equal(modeFromClass(2), "metro");
    assert.equal(modeFromClass(4), "light_rail");
    assert.equal(modeFromClass(5), "bus");
    assert.equal(modeFromClass(9), "ferry");
  });

  it("reads platform names from TfNSW location.properties", () => {
    assert.equal(
      platformFromDeparture({
        location: { properties: { platformName: "Platform 4" } },
      }),
      "Platform 4",
    );
    assert.equal(
      platformFromDeparture({
        location: { platform: "Stand B" },
      }),
      "Stand B",
    );
  });
});
