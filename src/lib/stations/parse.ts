import { formatSydneyClock, parseBomLocalFull } from "@/lib/nemTime";
import { stationByWmo, type StationCatalogEntry } from "./catalog";

export interface GustPoint {
  at: number;
  gustKmh: number;
}

export interface StationObservation {
  wmo: string;
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  jsonLat: number | null;
  jsonLon: number | null;
  airTempC: number | null;
  apparentTempC: number | null;
  windDir: string | null;
  windSpdKmh: number | null;
  gustKmh: number | null;
  rainTraceMm: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  observedAt: number | null;
  observedLabel: string | null;
  localDateTimeFull: string | null;
  gustTrend: GustPoint[];
  source: "live" | "unavailable";
  reason?: string;
}

interface BomRow {
  wmo?: number | string;
  name?: string;
  lat?: number | string | null;
  lon?: number | string | null;
  air_temp?: number | string | null;
  apparent_t?: number | string | null;
  wind_dir?: string | null;
  wind_spd_kmh?: number | string | null;
  gust_kmh?: number | string | null;
  rain_trace?: number | string | null;
  rel_hum?: number | string | null;
  press_msl?: number | string | null;
  local_date_time_full?: string | null;
}

function num(value: unknown): number | null {
  if (value == null || value === "" || value === "-") return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(n) ? n : null;
}

function text(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s || s === "-") return null;
  return s;
}

function pinCoords(
  catalog: StationCatalogEntry,
  jsonLat: number | null,
  jsonLon: number | null,
): { lat: number; lon: number } {
  if (
    jsonLat != null &&
    jsonLon != null &&
    Math.abs(jsonLat) <= 90 &&
    Math.abs(jsonLon) <= 180 &&
    decimalPlaces(jsonLat) >= 2 &&
    decimalPlaces(jsonLon) >= 2
  ) {
    return { lat: jsonLat, lon: jsonLon };
  }
  return { lat: catalog.lat, lon: catalog.lon };
}

function decimalPlaces(value: number): number {
  const s = String(value);
  const i = s.indexOf(".");
  return i === -1 ? 0 : s.length - i - 1;
}

function gustTrend(rows: BomRow[], latestAt: number | null): GustPoint[] {
  if (latestAt == null) return [];
  const windowStart = latestAt - 6 * 60 * 60_000;
  const points: GustPoint[] = [];
  for (const row of rows) {
    const full = text(row.local_date_time_full);
    const at = full ? parseBomLocalFull(full) : null;
    const gust = num(row.gust_kmh);
    if (at == null || gust == null) continue;
    if (at < windowStart || at > latestAt + 60_000) continue;
    points.push({ at, gustKmh: gust });
  }
  points.sort((a, b) => a.at - b.at);
  if (points.length < 3) return [];
  if (points.length <= 12) return points;
  const step = (points.length - 1) / 11;
  const sampled: GustPoint[] = [];
  for (let i = 0; i < 12; i += 1) {
    sampled.push(points[Math.round(i * step)]!);
  }
  return sampled;
}

export function unavailableStation(
  catalog: StationCatalogEntry,
  reason: string,
): StationObservation {
  return {
    wmo: catalog.wmo,
    id: catalog.id,
    name: catalog.name,
    shortName: catalog.shortName,
    lat: catalog.lat,
    lon: catalog.lon,
    jsonLat: null,
    jsonLon: null,
    airTempC: null,
    apparentTempC: null,
    windDir: null,
    windSpdKmh: null,
    gustKmh: null,
    rainTraceMm: null,
    humidityPct: null,
    pressureHpa: null,
    observedAt: null,
    observedLabel: null,
    localDateTimeFull: null,
    gustTrend: [],
    source: "unavailable",
    reason,
  };
}

export function parseBomStationJson(
  payload: unknown,
  wmo: string,
): StationObservation {
  const catalog = stationByWmo(wmo);
  if (!catalog) {
    throw new Error(`Unknown station ${wmo}`);
  }
  if (!payload || typeof payload !== "object") {
    return unavailableStation(catalog, "BoM JSON missing");
  }
  const observations = (payload as { observations?: { data?: unknown } })
    .observations;
  const data = Array.isArray(observations?.data)
    ? (observations!.data as BomRow[])
    : [];
  const latest = data[0];
  if (!latest) return unavailableStation(catalog, "BoM observations empty");

  const jsonLat = num(latest.lat);
  const jsonLon = num(latest.lon);
  const pin = pinCoords(catalog, jsonLat, jsonLon);
  const localDateTimeFull = text(latest.local_date_time_full);
  const observedAt = localDateTimeFull
    ? parseBomLocalFull(localDateTimeFull)
    : null;

  return {
    wmo: catalog.wmo,
    id: catalog.id,
    name: text(latest.name) ?? catalog.name,
    shortName: catalog.shortName,
    lat: pin.lat,
    lon: pin.lon,
    jsonLat,
    jsonLon,
    airTempC: num(latest.air_temp),
    apparentTempC: num(latest.apparent_t),
    windDir: text(latest.wind_dir),
    windSpdKmh: num(latest.wind_spd_kmh),
    gustKmh: num(latest.gust_kmh),
    rainTraceMm: num(latest.rain_trace),
    humidityPct: num(latest.rel_hum),
    pressureHpa: num(latest.press_msl),
    observedAt,
    observedLabel: observedAt ? formatSydneyClock(observedAt) : localDateTimeFull,
    localDateTimeFull,
    gustTrend: gustTrend(data, observedAt),
    source: "live",
  };
}
