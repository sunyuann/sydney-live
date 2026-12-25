import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_VIEW_URL,
  parseViewUrl,
  serializeViewUrl,
} from "./viewUrl";

describe("shareable view URL params", () => {
  it("reads Stage 10B view, camera, kiosk, and key flags", () => {
    assert.deepEqual(parseViewUrl("?view=sky&cam=bondi&kiosk=1&key=1"), {
      focus: "sky",
      mapMode: null,
      cam: "bondi",
      kiosk: true,
      keyOpen: true,
    });
    assert.equal(parseViewUrl("view=city&cam=cbd").focus, "city");
    assert.equal(parseViewUrl("?view=roads").focus, "roads");
    assert.equal(parseViewUrl("?view=coast").focus, "coast");
    assert.equal(parseViewUrl("?view=live").focus, "live");
  });

  it("keeps legacy focus and 2d/3d view params working", () => {
    assert.equal(parseViewUrl("?focus=sky").focus, "sky");
    assert.equal(parseViewUrl("?view=2d").mapMode, "2d");
    assert.equal(parseViewUrl("?view=3d").focus, "live");
    assert.equal(parseViewUrl("?view=sky&mode=2d").mapMode, "2d");
  });

  it("falls back safely for unknown values", () => {
    assert.deepEqual(parseViewUrl("?view=harbour&cam=narnia&kiosk=maybe&key=2"), {
      ...DEFAULT_VIEW_URL,
    });
    assert.equal(parseViewUrl("?focus=nope").focus, "live");
    assert.equal(parseViewUrl("").cam, null);
  });

  it("serializes clean params and preserves unrelated keys", () => {
    const next = serializeViewUrl("?spot=mrs-macquaries&forceCatch=make&focus=sky", {
      focus: "sky",
      mapMode: "2d",
      cam: "harbour",
      kiosk: true,
      keyOpen: true,
    });
    const parsed = new URLSearchParams(next.slice(1));
    assert.equal(parsed.get("view"), "sky");
    assert.equal(parsed.get("focus"), null);
    assert.equal(parsed.get("mode"), "2d");
    assert.equal(parsed.get("cam"), "harbour");
    assert.equal(parsed.get("kiosk"), "1");
    assert.equal(parsed.get("key"), "1");
    assert.equal(parsed.get("spot"), "mrs-macquaries");
    assert.equal(parsed.get("forceCatch"), "make");
  });

  it("omits default flags instead of writing empty noise", () => {
    assert.equal(
      serializeViewUrl("?kiosk=1&key=1&cam=bondi&mode=3d", {
        focus: "live",
        mapMode: null,
        cam: null,
        kiosk: false,
        keyOpen: false,
      }),
      "?view=live",
    );
  });
});
