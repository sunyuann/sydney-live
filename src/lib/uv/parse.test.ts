import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseArpansaSydney, uvCategory } from "./parse";

const XML = `<?xml version="1.0"?>
<stations>
  <location id="Melbourne">
    <name>mel</name>
    <index>4.1</index>
    <date>24/12/2026</date>
    <time>1:10 PM</time>
    <status>ok</status>
  </location>
  <location id="Sydney">
    <name>syd</name>
    <index>8.4</index>
    <date>24/12/2026</date>
    <time>1:12 PM</time>
    <utcdatetime>2026/12/24 02:12</utcdatetime>
    <status>ok</status>
  </location>
</stations>`;

describe("ARPANSA UV parser", () => {
  it("reads the Sydney site fields", () => {
    const reading = parseArpansaSydney(XML);
    assert.ok(reading);
    assert.equal(reading?.site, "Sydney");
    assert.equal(reading?.index, 8.4);
    assert.equal(reading?.date, "24/12/2026");
    assert.equal(reading?.time, "1:12 PM");
    assert.equal(reading?.utcdatetime, "2026/12/24 02:12");
    assert.equal(reading?.status, "ok");
    assert.equal(uvCategory(reading!.index), "Very High");
  });

  it("returns null when Sydney is missing", () => {
    assert.equal(parseArpansaSydney("<stations></stations>"), null);
  });
});
