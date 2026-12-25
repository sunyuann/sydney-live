import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBomFortDenisonHtml } from "./parse";

const HTML = `
<table cellpadding="0" cellspacing="0" summary="Times and Heights of High (H) and Low (L) waters for Sydney (Fort Denison), 24 December 2026">
  <tbody>
    <tr>
      <th rowspan="2" class="instance low-tide">Low</th>
      <td data-time-utc="2026-12-23T15:21:00Z" data-time-local="2026-12-24T02:21:00+11:00" class="localtime low-tide">2:21 am</td>
    </tr>
    <tr>
      <td class="height low-tide">0.44 m</td>
    </tr>
    <tr>
      <th rowspan="2" class="instance high-tide">High</th>
      <td data-time-utc="2026-12-23T21:58:00Z" data-time-local="2026-12-24T08:58:00+11:00" class="localtime high-tide">8:58 am</td>
    </tr>
    <tr>
      <td class="height high-tide">2.07 m</td>
    </tr>
  </tbody>
</table>`;

describe("BoM Fort Denison tide parser", () => {
  it("extracts high and low times with heights", () => {
    const days = parseBomFortDenisonHtml(HTML);
    assert.equal(days.length, 1);
    assert.equal(days[0]?.events.length, 2);
    assert.equal(days[0]?.events[0]?.kind, "Low");
    assert.equal(days[0]?.events[0]?.heightM, 0.44);
    assert.equal(days[0]?.events[0]?.atLocal, "2026-12-24T02:21:00+11:00");
    assert.equal(days[0]?.events[1]?.kind, "High");
    assert.equal(days[0]?.events[1]?.heightM, 2.07);
  });

  it("returns an empty list when the print format changes", () => {
    assert.deepEqual(parseBomFortDenisonHtml("<html>blocked</html>"), []);
  });
});
