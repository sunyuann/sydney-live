import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  displayCallsign,
  displayVesselName,
  vesselKindLabel,
} from "../display/publicLabels";
import {
  catalogStopName,
  humanStopLabel,
  isRawStopId,
} from "./stopNames";
import {
  attachCachedStopNames,
  parseStopFinderName,
  rememberStopName,
  resetStopNameCache,
} from "./stopLookup";
import type { Vehicle } from "./types";

describe("stop ID resolution", () => {
  it("treats TfNSW transit stop numbers as raw IDs", () => {
    assert.equal(isRawStopId("2000223"), true);
    assert.equal(isRawStopId("206010"), true);
    assert.equal(isRawStopId("200060"), true);
    assert.equal(isRawStopId("Wynyard"), false);
  });

  it("resolves curated parent stops and never returns the raw ID", () => {
    assert.equal(catalogStopName("206010"), "North Sydney");
    assert.equal(catalogStopName("200080"), "Wynyard");
    assert.equal(humanStopLabel(null, "206010"), "North Sydney");
    assert.equal(humanStopLabel("2000223", "2000223"), null);
    assert.equal(humanStopLabel(null, "2000223"), null);
    assert.doesNotMatch(humanStopLabel("2000223", "2000223") ?? "", /\d{4,}/);
  });

  it("prefers a real stop name over a numeric fallback", () => {
    resetStopNameCache();
    rememberStopName("2000223", "Circular Quay, Platform 3");
    assert.equal(humanStopLabel("Circular Quay, Platform 3", "2000223"), "Circular Quay, Platform 3");
    const vehicles = attachCachedStopNames([
      {
        id: "sydneytrains:1",
        mode: "train",
        route: "T1",
        destination: "Hornsby",
        lng: 151.2,
        lat: -33.86,
        bearing: null,
        speedKmh: null,
        delaySec: 0,
        occupancy: null,
        updatedAt: Date.now(),
        nextStopId: "2000223",
        nextStopEtaMin: 4,
      } as Vehicle,
    ]);
    assert.equal(vehicles[0]?.nextStopName, "Circular Quay, Platform 3");
    assert.notEqual(vehicles[0]?.nextStopName, "2000223");
  });

  it("parses TfNSW stop_finder names and ignores numeric leftovers", () => {
    assert.equal(
      parseStopFinderName(
        {
          locations: [
            { id: "2000223", name: "Circular Quay, Platform 3", isBest: true },
          ],
        },
        "2000223",
      ),
      "Circular Quay, Platform 3",
    );
    assert.equal(
      parseStopFinderName(
        { locations: [{ id: "2000223", name: "2000223", isBest: true }] },
        "2000223",
      ),
      null,
    );
  });
});

describe("public display labels", () => {
  it("never shows ICAO hex, MMSI, or AIS type codes as titles", () => {
    assert.equal(
      displayCallsign({ callsign: "7c6b12", registration: "VH-OGA", id: "7c6b12" }),
      "VH-OGA",
    );
    assert.equal(
      displayCallsign({ callsign: "7c6b12", registration: "—", id: "7c6b12" }),
      "Flight",
    );
    assert.equal(displayCallsign({ callsign: "QFA551" }), "QFA551");
    assert.equal(displayVesselName({ name: null }), "Harbour vessel");
    assert.equal(displayVesselName({ name: "QUEENSCLIFF" }), "QUEENSCLIFF");
    assert.equal(vesselKindLabel("cargo"), "Cargo ship");
    assert.equal(vesselKindLabel("other"), "Harbour vessel");
  });
});
