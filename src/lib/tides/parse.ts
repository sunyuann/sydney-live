export type TideKind = "High" | "Low";

export interface TideEvent {
  kind: TideKind;
  atLocal: string;
  atUtc: string | null;
  heightM: number;
  label: string;
}

export interface TideDay {
  date: string;
  summary: string;
  events: TideEvent[];
}

const TABLE_RE =
  /<table\b[^>]*summary="[^"]*?(\d{1,2}\s+\w+\s+\d{4})"[^>]*>([\s\S]*?)<\/table>/gi;

function parseHeight(text: string): number | null {
  const match = text.match(/(-?\d+(?:\.\d+)?)\s*m/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function parseDayTable(summaryDate: string, tableHtml: string): TideDay | null {
  const events: TideEvent[] = [];
  const rowRe =
    /<th\b[^>]*class="[^"]*(high-tide|low-tide)[^"]*"[^>]*>\s*(High|Low)\s*<\/th>[\s\S]*?<td\b([^>]*)>([\s\S]*?)<\/td>[\s\S]*?<td\b[^>]*class="[^"]*height[^"]*"[^>]*>([\s\S]*?)<\/td>/gi;
  let match: RegExpExecArray | null;
  while ((match = rowRe.exec(tableHtml))) {
    const kind = match[2] === "High" ? "High" : "Low";
    const attrs = match[3] ?? "";
    const local =
      attrs.match(/data-time-local="([^"]+)"/i)?.[1] ??
      match[4]?.replace(/<[^>]+>/g, "").trim() ??
      "";
    const utc = attrs.match(/data-time-utc="([^"]+)"/i)?.[1] ?? null;
    const heightM = parseHeight(match[5] ?? "");
    if (!local || heightM == null) continue;
    events.push({
      kind,
      atLocal: local,
      atUtc: utc,
      heightM,
      label: match[4]?.replace(/<[^>]+>/g, "").trim() || local,
    });
  }
  if (events.length === 0) return null;
  return {
    date: summaryDate,
    summary: events
      .map((event) => `${event.kind} ${event.label} ${event.heightM.toFixed(2)} m`)
      .join(" · "),
    events,
  };
}

/** Parse BoM Fort Denison print HTML into daily high/low events. */
export function parseBomFortDenisonHtml(html: string): TideDay[] {
  const days: TideDay[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(TABLE_RE.source, "gi");
  while ((match = re.exec(html))) {
    const day = parseDayTable(match[1] ?? "", match[2] ?? "");
    if (day) days.push(day);
  }
  return days;
}

export function sydneyDateStamp(at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}
