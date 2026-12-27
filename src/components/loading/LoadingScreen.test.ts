import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LoadingScreen } from "./LoadingScreen";

describe("LoadingScreen", () => {
  it("renders the harbour wordmark, coordinates, and waiting milestones", () => {
    const html = renderToStaticMarkup(createElement(LoadingScreen));
    assert.match(html, /Sydney/);
    assert.match(html, /Live/);
    assert.match(html, /A living window onto the harbour/);
    assert.match(html, /33\.8568° S/);
    assert.match(html, /151\.2153° E/);
    assert.match(html, /Harbour scene/);
    assert.match(html, /Live Sydney feeds/);
    assert.match(html, /Waiting/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /Opening Sydney Live/);
    assert.doesNotMatch(html, /HTTP \d+/);
    assert.doesNotMatch(html, /cesiumFailed|RAW_/);
  });

  it("marks milestones ready from live boot signals", () => {
    const html = renderToStaticMarkup(
      createElement(LoadingScreen, {
        sceneReady: true,
        feeds: {
          capsSettled: true,
          weatherReady: true,
          transitReady: true,
          sunsetReady: true,
          skyReady: true,
          marineReady: true,
          flightsReady: true,
        },
      }),
    );
    assert.match(html, /The window is ready/);
    assert.match(html, /is-ready/);
    assert.match(html, /Ready/);
  });

  it("sets pointer-safe exit classes and reduced-motion styling", () => {
    const html = renderToStaticMarkup(
      createElement(LoadingScreen, {
        exiting: true,
        reducedMotion: true,
      }),
    );
    assert.match(html, /boot-screen-exiting/);
    assert.match(html, /boot-screen-reduced/);
    assert.match(html, /aria-busy="false"/);
  });
});
