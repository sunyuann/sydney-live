import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { jsonNoStore } from "../serverCache";
import { parseBomLocalFull, formatSydneyClock } from "../nemTime";
import { parseBomStationJson, unavailableStation } from "./parse";
import { BOM_STATIONS } from "./catalog";

const dir = dirname(fileURLToPath(import.meta.url));
const observatory = JSON.parse(
  readFileSync(join(dir, "fixtures/observatory.json"), "utf8"),
) as unknown;
const airport = JSON.parse(
  readFileSync(join(dir, "fixtures/airport.json"), "utf8"),
) as unknown;

describe("BoM station observation parser", () => {
  it("reads latest Observatory Hill fields and keeps precise pin coords", () => {
    const station = parseBomStationJson(observatory, "94768");
    assert.equal(station.source, "live");
    assert.equal(station.airTempC, 17.4);
    assert.equal(station.apparentTempC, 12.2);
    assert.equal(station.windDir, "SSW");
    assert.equal(station.windSpdKmh, 35);
    assert.equal(station.gustKmh, null);
    assert.equal(station.rainTraceMm, 7.8);
    assert.equal(station.humidityPct, 83);
    assert.equal(station.pressureHpa, 1011.1);
    assert.equal(station.jsonLat, -33.9);
    assert.equal(station.jsonLon, 151.2);
    assert.equal(station.lat, -33.8593);
    assert.equal(station.lon, 151.2048);
    assert.equal(station.localDateTimeFull, "20261225180000");
    const at = parseBomLocalFull("20261225180000");
    assert.ok(at);
    assert.equal(station.observedLabel, formatSydneyClock(at!));
    assert.ok(station.gustTrend.length >= 3);
    assert.equal(station.gustTrend.at(-1)?.gustKmh, 48);
  });

  it("uses JSON lat/lon when they are precise, and treats missing rain as null", () => {
    const station = parseBomStationJson(airport, "94767");
    assert.equal(station.lat, -33.9465);
    assert.equal(station.lon, 151.1731);
    assert.equal(station.gustKmh, 65);
    assert.equal(station.rainTraceMm, null);
    assert.equal(station.gustTrend.length, 3);
  });

  it("fails a single station without throwing", () => {
    const station = parseBomStationJson({ observations: { data: [] } }, "95765");
    assert.equal(station.source, "unavailable");
    assert.equal(station.shortName, "Olympic Park");
    const missing = unavailableStation(BOM_STATIONS[2]!, "BoM 95765 HTTP 403");
    assert.equal(missing.source, "unavailable");
    assert.match(missing.reason ?? "", /403/);
  });

  it("returns no-store cache headers for station payloads", async () => {
    const res = jsonNoStore({
      source: "unavailable",
      stations: [],
      attribution: "Data © BoM",
    });
    assert.equal(res.headers.get("Cache-Control"), "no-store, max-age=0");
    const body = (await res.json()) as { attribution: string };
    assert.equal(body.attribution, "Data © BoM");
  });
});
