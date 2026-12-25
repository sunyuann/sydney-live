import { unzipEntries } from "@/lib/zip";
import type { DuidFuel } from "./fuel";

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function colIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const items = xml.match(/<si\b[\s\S]*?<\/si>/g) ?? [];
  for (const item of items) {
    const texts = [...item.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
      decodeXml(m[1] ?? ""),
    );
    out.push(texts.join(""));
  }
  return out;
}

function cellValue(cellXml: string, shared: string[]): string {
  const type = /\bt="([^"]+)"/.exec(cellXml)?.[1];
  if (type === "inlineStr") {
    const texts = [...cellXml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
      decodeXml(m[1] ?? ""),
    );
    return texts.join("");
  }
  const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cellXml)?.[1] ?? "";
  if (type === "s") {
    const idx = Number(raw);
    return Number.isInteger(idx) ? (shared[idx] ?? "") : "";
  }
  return decodeXml(raw);
}

function parseSheetRows(xml: string, shared: string[]): Map<number, string>[] {
  const rows: Map<number, string>[] = [];
  const rowXml = xml.match(/<row\b[\s\S]*?<\/row>/g) ?? [];
  for (const row of rowXml) {
    const cells = new Map<number, string>();
    const cellXml = row.match(/<c\b[\s\S]*?(?:\/>|<\/c>)/g) ?? [];
    for (const cell of cellXml) {
      const ref = /\br="([A-Z]+[0-9]+)"/.exec(cell)?.[1];
      if (!ref) continue;
      cells.set(colIndex(ref), cellValue(cell, shared).trim());
    }
    rows.push(cells);
  }
  return rows;
}

function sheetPathForName(workbookXml: string, relsXml: string, name: string): string | null {
  const sheet = [
    ...workbookXml.matchAll(/<sheet\b([^>]*)\/?>/g),
  ].find((m) => {
    const attrs = m[1] ?? "";
    const sheetName = /\bname="([^"]+)"/.exec(attrs)?.[1];
    return sheetName === name;
  });
  if (!sheet) return null;
  const relId = /\br:id="([^"]+)"/.exec(sheet[0])?.[1];
  if (!relId) return null;
  const rel = [
    ...relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g),
  ].find((m) => new RegExp(`\\bId="${relId}"`).test(m[1] ?? ""));
  const target = rel ? /\bTarget="([^"]+)"/.exec(rel[1] ?? "")?.[1] : null;
  if (!target) return null;
  return target.startsWith("/")
    ? target.slice(1)
    : `xl/${target.replace(/^\.\//, "")}`;
}

/** Parse AEMO registration list sheet `PU and Scheduled Loads`. */
export function parseRegistrationXlsx(xlsx: Buffer): Map<string, DuidFuel> {
  const meta = unzipEntries(
    xlsx,
    ["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml"],
    {
      maxFiles: 96,
      maxUncompressedEach: 1_500_000,
      maxUncompressedTotal: 4_000_000,
    },
  );
  const workbook = meta.get("xl/workbook.xml")?.toString("utf8");
  const rels = meta.get("xl/_rels/workbook.xml.rels")?.toString("utf8");
  const sharedXml = meta.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  if (!workbook || !rels) throw new Error("Registration workbook missing sheets");
  const sheetPath = sheetPathForName(workbook, rels, "PU and Scheduled Loads");
  if (!sheetPath) throw new Error("PU and Scheduled Loads sheet missing");
  const sheetXml = unzipEntries(xlsx, [sheetPath], {
    maxFiles: 96,
    maxUncompressedEach: 1_500_000,
    maxUncompressedTotal: 2_000_000,
  })
    .get(sheetPath)
    ?.toString("utf8");
  if (!sheetXml) throw new Error("Registration sheet XML missing");

  const shared = parseSharedStrings(sharedXml);
  const rows = parseSheetRows(sheetXml, shared);
  if (rows.length < 2) throw new Error("Registration sheet empty");

  const header = rows[0]!;
  const colByName = new Map<string, number>();
  for (const [col, name] of header) colByName.set(name.trim(), col);
  const regionCol = colByName.get("Region");
  const primaryCol = colByName.get("Fuel Source - Primary");
  const descriptorCol = colByName.get("Fuel Source - Descriptor");
  const duidCol = colByName.get("DUID");
  if (!regionCol || !primaryCol || !descriptorCol || !duidCol) {
    throw new Error("Registration columns missing");
  }

  const registry = new Map<string, DuidFuel>();
  for (const row of rows.slice(1)) {
    const duid = (row.get(duidCol) ?? "").trim();
    const region = (row.get(regionCol) ?? "").trim();
    if (!duid || !region) continue;
    registry.set(duid, {
      duid,
      region,
      primary: row.get(primaryCol) ?? "",
      descriptor: row.get(descriptorCol) ?? "",
    });
  }
  if (registry.size === 0) throw new Error("Registration list empty");
  return registry;
}
