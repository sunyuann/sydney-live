/** Minimal CSV splitter that respects AEMO quoted timestamps. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === ",") {
      out.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out;
}

export function parseNumber(value: string | undefined): number | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export interface AemoTableRow {
  table: string;
  fields: Record<string, string>;
}

/** Parse AEMO MMS I/D tables. Malformed rows are skipped. */
export function parseAemoTables(csv: string): AemoTableRow[] {
  const headers = new Map<string, string[]>();
  const rows: AemoTableRow[] = [];
  for (const raw of csv.split(/\r?\n/)) {
    if (!raw) continue;
    const parts = splitCsvLine(raw);
    const kind = parts[0];
    if (kind === "I" && parts.length >= 5) {
      headers.set(`${parts[1]}:${parts[2]}`, parts);
      continue;
    }
    if (kind !== "D" || parts.length < 5) continue;
    const key = `${parts[1]}:${parts[2]}`;
    const header = headers.get(key);
    if (!header) continue;
    const fields: Record<string, string> = {};
    const n = Math.min(header.length, parts.length);
    for (let i = 4; i < n; i += 1) {
      const name = header[i];
      if (!name) continue;
      fields[name] = parts[i] ?? "";
    }
    rows.push({ table: parts[2] ?? "", fields });
  }
  return rows;
}
