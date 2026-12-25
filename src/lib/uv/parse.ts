export type UvCategory =
  | "Low"
  | "Moderate"
  | "High"
  | "Very High"
  | "Extreme";

export interface ArpansaUvReading {
  site: string;
  index: number;
  date: string;
  time: string;
  utcdatetime: string | null;
  status: string;
}

export function uvCategory(index: number): UvCategory {
  if (index < 3) return "Low";
  if (index < 6) return "Moderate";
  if (index < 8) return "High";
  if (index < 11) return "Very High";
  return "Extreme";
}

function tagText(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return match?.[1]?.trim() ?? "";
}

function locationBlocks(xml: string): string[] {
  return xml.match(/<location\b[\s\S]*?<\/location>/gi) ?? [];
}

function locationId(block: string): string {
  const attr = block.match(/<location\b[^>]*\bid\s*=\s*["']([^"']+)["']/i);
  return attr?.[1]?.trim() ?? "";
}

/** Parse ARPANSA `uvvalues.xml` and return the Sydney site. */
export function parseArpansaSydney(xml: string): ArpansaUvReading | null {
  for (const block of locationBlocks(xml)) {
    const id = locationId(block);
    const name = tagText(block, "name");
    const sydney =
      /^sydney$/i.test(id) ||
      /^syd$/i.test(name) ||
      /^sydney$/i.test(name);
    if (!sydney) continue;
    const index = Number(tagText(block, "index"));
    if (!Number.isFinite(index)) return null;
    return {
      site: id || "Sydney",
      index: Math.round(index * 10) / 10,
      date: tagText(block, "date"),
      time: tagText(block, "time"),
      utcdatetime: tagText(block, "utcdatetime") || tagText(block, "fulldate") || null,
      status: tagText(block, "status") || "unknown",
    };
  }
  return null;
}
