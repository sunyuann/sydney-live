import { SYDNEY_HUBS } from "@/lib/hubs";

/** TfNSW parent / platform IDs that must never appear as user-facing copy. */
const RAW_STOP_ID = /^(?:RS)?\d{4,}[A-Z]?$/i;
const RAW_HEX_ID = /^[0-9a-f]{6}$/i;

/**
 * Curated Sydney rail, metro, ferry, and light-rail parent stops.
 * Platform / child IDs are resolved live when a TfNSW key is present.
 */
export const SYDNEY_STOP_NAMES: Record<string, string> = {
  "200060": "Central",
  "200070": "Town Hall",
  "200080": "Wynyard",
  "200020": "Circular Quay",
  "200030": "Martin Place",
  "200050": "St James",
  "200040": "Museum",
  "201010": "Kings Cross",
  "201110": "Edgecliff",
  "202210": "Bondi Junction",
  "206010": "North Sydney",
  "206110": "Milsons Point",
  "206210": "Waverton",
  "206310": "Wollstonecraft",
  "206410": "St Leonards",
  "206510": "Artarmon",
  "206710": "Chatswood",
  "207010": "Roseville",
  "207210": "Lindfield",
  "207310": "Killara",
  "207410": "Gordon",
  "207510": "Pymble",
  "207610": "Turramurra",
  "207710": "Warrawee",
  "207810": "Wahroonga",
  "207910": "Waitara",
  "208010": "Hornsby",
  "213010": "Redfern",
  "214010": "Strathfield",
  "215020": "Parramatta",
  "212010": "Burwood",
  "211010": "Ashfield",
  "210010": "Croydon",
  "209010": "Lidcombe",
  "216010": "Blacktown",
  "217010": "Penrith",
  "218010": "Emu Plains",
  "219010": "Richmond",
  "220010": "Macarthur",
  "221010": "Campbelltown",
  "222010": "Glenfield",
  "223010": "Liverpool",
  "224010": "Cabramatta",
  "225010": "Fairfield",
  "226010": "Granville",
  "10101100": "Central",
  "10101101": "Town Hall",
  "10101102": "Wynyard",
  "10101103": "Circular Quay",
  "10101104": "Martin Place",
  "10101105": "St James",
  "10101106": "Museum",
  "10101331": "Domestic Airport",
  "10101332": "International Airport",
  "10101425": "Chatswood",
  "10101200": "North Sydney",
  "2000441": "Barangaroo",
  "209573": "Manly Wharf",
  "200033": "Circular Quay Wharf",
  "20951": "Milsons Point Wharf",
  "20952": "McMahons Point Wharf",
  "20954": "Balmain Wharf",
  "20955": "Balmain East Wharf",
  "20956": "Birchgrove Wharf",
  "20957": "Greenwich Wharf",
  "20958": "Woolwich Wharf",
  "20959": "Huntleys Point Wharf",
  "209510": "Drummoyne Wharf",
  "209511": "Abbotsford Wharf",
  "209512": "Cabarita Wharf",
  "209513": "Chiswick Wharf",
  "209514": "Kissing Point Wharf",
  "209515": "Sydney Olympic Park Wharf",
  "209516": "Parramatta Wharf",
  "209517": "Cockatoo Island Wharf",
  "209518": "Mosman Bay Wharf",
  "209519": "South Mosman Wharf",
  "209520": "Old Cremorne Wharf",
  "209521": "Cremorne Point Wharf",
  "209522": "Garden Island Wharf",
  "209523": "Darling Point Wharf",
  "209524": "Double Bay Wharf",
  "209525": "Rose Bay Wharf",
  "209526": "Watsons Bay Wharf",
  "209527": "Neutral Bay Wharf",
  "209528": "Kurraba Point Wharf",
  "209529": "Taronga Zoo Wharf",
  "215538": "Central Grand Concourse",
  "200921": "Capitol Square",
  "200922": "Paddy's Markets",
  "200923": "Exhibition Centre",
  "200924": "Convention",
  "200925": "Pyrmont Bay",
  "200926": "The Star",
  "200927": "John Street Square",
  "200928": "Fish Market",
  "200929": "Wentworth Park",
  "200930": "Glebe",
  "200931": "Jubilee Park",
  "200932": "Rozelle Bay",
  "200933": "Lilyfield",
  "200934": "Leichhardt North",
  "200935": "Hawthorne",
  "200936": "Marion",
  "200937": "Taverners Hill",
  "200938": "Lewisham West",
  "200939": "Waratah Mills",
  "200940": "Arlington",
  "200941": "Dulwich Grove",
  "200942": "Dulwich Hill",
  "200951": "Circular Quay Light Rail",
  "200952": "Bridge Street",
  "200953": "Wynyard Light Rail",
  "200954": "QVB",
  "200955": "Town Hall Light Rail",
  "200956": "Chinatown",
  "200957": "Haymarket",
  "200958": "Central Chalmers Street",
  "200959": "Surry Hills",
  "200960": "Moore Park",
  "200961": "Royal Randwick",
  "200962": "Wansey Road",
  "200963": "UNSW High Street",
  "200964": "Randwick",
  "200965": "Juniors Kingsford",
  "200966": "Kingsford",
};

for (const hub of SYDNEY_HUBS) {
  if (hub.stopId && !SYDNEY_STOP_NAMES[hub.stopId]) {
    SYDNEY_STOP_NAMES[hub.stopId] = hub.name;
  }
}

export function isRawStopId(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  if (!text) return false;
  return RAW_STOP_ID.test(text);
}

export function isRawHexId(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  return RAW_HEX_ID.test(text);
}

export function cleanStopName(value: string | null | undefined): string | null {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";
  if (!text || isRawStopId(text) || isRawHexId(text)) return null;
  return text
    .replace(/,?\s*Sydney$/i, "")
    .replace(/\s+Station$/i, "")
    .trim() || null;
}

export function catalogStopName(stopId: string | null | undefined): string | null {
  const id = stopId?.trim();
  if (!id) return null;
  const exact = SYDNEY_STOP_NAMES[id];
  if (exact) return exact;
  if (/^\d{7,}$/.test(id)) {
    const parent = SYDNEY_STOP_NAMES[id.slice(0, 6)];
    if (parent) return parent;
  }
  return null;
}

/**
 * Human-readable next-stop label. Never returns a raw numeric stop ID.
 * Unresolved IDs become null so the UI can omit the row.
 */
export function humanStopLabel(
  name?: string | null,
  stopId?: string | null,
): string | null {
  return cleanStopName(name) ?? catalogStopName(stopId) ?? catalogStopName(name);
}

export function looksLikeRawBackendId(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  if (!text) return false;
  return isRawStopId(text) || isRawHexId(text) || /^\d{6,}$/.test(text);
}
