import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import { unzipFirstFile } from "../zip";
import { jsonNoStore } from "../serverCache";
import { parseDispatchIsNsw } from "./dispatchIs";
import { parseDispatchScada } from "./scada";
import {
  aggregateNswFuelMix,
  bucketFuel,
  fuelMixFromDispatchIs,
  type DuidFuel,
} from "./fuel";
import { latestNemwebZip } from "./listing";
import { parseRegistrationXlsx } from "./xlsx";
import { unavailableGrid } from "./types";
import { formatSydneyClock, parseNemTimestamp } from "../nemTime";

const dir = dirname(fileURLToPath(import.meta.url));
const dispatchCsv = readFileSync(join(dir, "fixtures/dispatchis.csv"), "utf8");
const scadaCsv = readFileSync(join(dir, "fixtures/scada.csv"), "utf8");

function crc32(buf: Buffer): number {
  let crc = ~0;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ~crc >>> 0;
}

function makeZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text, "utf8");
    const compressed = deflateRawSync(data);
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const localFull = Buffer.concat([local, nameBuf, compressed]);
    locals.push(localFull);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([central, nameBuf]));
    offset += localFull.length;
  }
  const centralDir = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(centrals.length, 8);
  eocd.writeUInt16LE(centrals.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDir, eocd]);
}

function miniRegistryXlsx(): Buffer {
  const shared = `<?xml version="1.0"?><sst>${[
    "Region",
    "Fuel Source - Primary",
    "Fuel Source - Descriptor",
    "DUID",
    "NSW1",
    "Fossil",
    "Black Coal",
    "BW01",
    "Battery Storage",
    "Grid",
    "WALGRV1",
    "VIC1",
    "YWPS1",
  ]
    .map((value) => `<si><t>${value}</t></si>`)
    .join("")}</sst>`;
  const sheet = `<?xml version="1.0"?><worksheet><sheetData>
    <row r="1">
      <c r="A1" t="s"><v>0</v></c>
      <c r="B1" t="s"><v>1</v></c>
      <c r="C1" t="s"><v>2</v></c>
      <c r="D1" t="s"><v>3</v></c>
    </row>
    <row r="2">
      <c r="A2" t="s"><v>4</v></c>
      <c r="B2" t="s"><v>5</v></c>
      <c r="C2" t="s"><v>6</v></c>
      <c r="D2" t="s"><v>7</v></c>
    </row>
    <row r="3">
      <c r="A3" t="s"><v>4</v></c>
      <c r="B3" t="s"><v>8</v></c>
      <c r="C3" t="s"><v>9</v></c>
      <c r="D3" t="s"><v>10</v></c>
    </row>
    <row r="4">
      <c r="A4" t="s"><v>11</v></c>
      <c r="B4" t="s"><v>5</v></c>
      <c r="C4" t="s"><v>6</v></c>
      <c r="D4" t="s"><v>12</v></c>
    </row>
  </sheetData></worksheet>`;
  return makeZip({
    "xl/workbook.xml":
      '<workbook><sheets><sheet name="PU and Scheduled Loads" r:id="rId6"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships><Relationship Id="rId6" Target="worksheets/sheet6.xml"/></Relationships>',
    "xl/sharedStrings.xml": shared,
    "xl/worksheets/sheet6.xml": sheet,
  });
}

describe("AEMO DispatchIS / SCADA parsers", () => {
  it("reads NSW1 demand, price, interchange, and optional cleared MW", () => {
    const parsed = parseDispatchIsNsw(dispatchCsv);
    assert.ok(parsed);
    assert.equal(parsed?.demandMw, 6330.05);
    assert.equal(parsed?.rrp, 58.31);
    assert.equal(parsed?.netInterchangeMw, -25.14);
    assert.equal(parsed?.ssSolarMw, 1827.62);
    assert.equal(parsed?.ssWindMw, 1533.28);
    assert.equal(parsed?.bduGenMw, 28);
    assert.equal(parsed?.bduLoadMw, 12);
    const at = parseNemTimestamp(parsed!.settlementDate);
    assert.ok(at);
    assert.match(formatSydneyClock(at!), /AEDT|AEST/);
  });

  it("returns null for truncated DispatchIS CSV", () => {
    assert.equal(parseDispatchIsNsw("C,bad\nD,DISPATCH,PRICE,5,x"), null);
  });

  it("aggregates NSW1 SCADA MW by fuel, including battery charging", () => {
    const scada = parseDispatchScada(scadaCsv);
    assert.ok(scada);
    assert.equal(scada?.mwByDuid.get("WALGRV1"), -18.4);
    assert.equal(scada?.mwByDuid.has("BADROW"), false);

    const registry = new Map<string, DuidFuel>([
      ["BW01", { duid: "BW01", region: "NSW1", primary: "Fossil", descriptor: "Black Coal" }],
      ["ER01", { duid: "ER01", region: "NSW1", primary: "Fossil", descriptor: "Black Coal" }],
      ["CAPTL_WF", { duid: "CAPTL_WF", region: "NSW1", primary: "Wind", descriptor: "Wind" }],
      ["MOREESF1", { duid: "MOREESF1", region: "NSW1", primary: "Solar", descriptor: "Solar" }],
      ["UPPTUMUT", { duid: "UPPTUMUT", region: "NSW1", primary: "Hydro", descriptor: "Water" }],
      ["TALWA1", { duid: "TALWA1", region: "NSW1", primary: "Fossil", descriptor: "Natural Gas" }],
      ["WALGRV1", { duid: "WALGRV1", region: "NSW1", primary: "Battery Storage", descriptor: "Grid" }],
      ["LDBESS1", { duid: "LDBESS1", region: "NSW1", primary: "Battery Storage", descriptor: "Grid" }],
      ["BWTR1", { duid: "BWTR1", region: "NSW1", primary: "Renewable/ Biomass / Waste", descriptor: "Bagasse" }],
      ["YWPS1", { duid: "YWPS1", region: "VIC1", primary: "Fossil", descriptor: "Brown Coal" }],
    ]);
    const mix = aggregateNswFuelMix(scada!.mwByDuid, registry);
    assert.ok(mix);
    const byId = Object.fromEntries(mix!.buckets.map((bucket) => [bucket.id, bucket.mw]));
    assert.equal(byId.coal, 800.5);
    assert.equal(byId.wind, 66.9);
    assert.equal(byId.solar, 110.2);
    assert.equal(byId.hydro, 90);
    assert.equal(byId.gas, 200);
    assert.ok(Math.abs((byId.battery ?? 0) + 6.4) < 1e-9);
    assert.equal(byId.other, 4.2);
    assert.ok(Math.abs((mix?.batteryMw ?? 0) + 6.4) < 1e-9);
    assert.equal(bucketFuel("Fossil", "Black Coal"), "coal");
  });

  it("falls back to DispatchIS summary totals when SCADA mapping is missing", () => {
    const parsed = parseDispatchIsNsw(dispatchCsv)!;
    const mix = fuelMixFromDispatchIs(parsed);
    assert.equal(mix.source, "dispatchis");
    const byId = Object.fromEntries(mix.buckets.map((bucket) => [bucket.id, bucket.mw]));
    assert.equal(byId.solar, 1827.62);
    assert.equal(byId.wind, 1533.28);
    assert.equal(byId.battery, 16);
    assert.ok((byId.other ?? 0) > 0);
  });

  it("picks the latest NEMWeb zip and unzips a bounded CSV", () => {
    const html = `
      <a href="/Reports/CURRENT/DispatchIS_Reports/PUBLIC_DISPATCHIS_202612251700_1.zip">a</a>
      <a href="/Reports/CURRENT/DispatchIS_Reports/PUBLIC_DISPATCHIS_202612251735_9.zip">b</a>
    `;
    assert.equal(
      latestNemwebZip(html, "PUBLIC_DISPATCHIS_"),
      "/Reports/CURRENT/DispatchIS_Reports/PUBLIC_DISPATCHIS_202612251735_9.zip",
    );
    const zip = makeZip({ "PUBLIC_DISPATCHIS.CSV": dispatchCsv });
    const file = unzipFirstFile(zip);
    assert.match(file.data.toString("utf8"), /TOTALDEMAND/);
  });

  it("parses the registration workbook and keeps NSW DUIDs", () => {
    const registry = parseRegistrationXlsx(miniRegistryXlsx());
    assert.equal(registry.get("BW01")?.descriptor, "Black Coal");
    assert.equal(registry.get("WALGRV1")?.primary, "Battery Storage");
    assert.equal(registry.get("YWPS1")?.region, "VIC1");
  });

  it("returns a graceful unavailable payload and no-store cache header", async () => {
    const snap = unavailableGrid("AEMO timeout");
    assert.equal(snap.source, "unavailable");
    assert.equal(snap.demandMw, null);
    assert.equal(snap.attribution, "Data © AEMO");
    const res = jsonNoStore(snap);
    assert.equal(res.headers.get("Cache-Control"), "no-store, max-age=0");
    const body = (await res.json()) as { source: string };
    assert.equal(body.source, "unavailable");
  });
});
