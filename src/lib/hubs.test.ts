import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SYDNEY_HUBS } from "./hubs";

describe("Sydney hub stop IDs", () => {
  it("uses verified GTFS parent IDs for Circular Quay and the other hubs", () => {
    const byId = Object.fromEntries(SYDNEY_HUBS.map((hub) => [hub.id, hub.stopId]));
    assert.equal(byId["circular-quay"], "200020");
    assert.equal(byId.central, "200060");
    assert.equal(byId["town-hall"], "200070");
    assert.equal(byId.wynyard, "200080");
    assert.equal(byId["martin-place"], "200030");
    assert.equal(byId.chatswood, "206710");
    assert.equal(byId.parramatta, "215020");
    assert.equal(byId.barangaroo, "2000441");
    assert.equal(byId.manly, "209573");
    assert.notEqual(byId["circular-quay"], "10102002");
    assert.notEqual(byId["martin-place"], "10101331");
  });
});
