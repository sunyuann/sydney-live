import { clampPm25 } from "./clamp";

export type AirRegionId = "east" | "cbd" | "west";

export interface AirRegionReading {
  id: AirRegionId;
  label: string;
  siteName: string;
  pm25: number | null;
  category: string;
  hour: string | null;
}

export interface AirSnapshot {
  source: "live" | "unavailable";
  updatedAt: number;
  regions: AirRegionReading[];
  reason?: string;
}

interface Observation {
  Site_Id?: number;
  Parameter?: { ParameterCode?: string; Frequency?: string };
  HourDescription?: string;
  Value?: number | null;
  AirQualityCategory?: string | null;
}

const REGION_SITES: Record<
  AirRegionId,
  { label: string; siteIds: number[]; fallbackName: string }
> = {
  east: { label: "Sydney East", siteIds: [33, 39, 70], fallbackName: "Randwick" },
  cbd: { label: "CBD", siteIds: [1001, 1007, 15], fallbackName: "Cook and Phillip" },
  west: { label: "Sydney West", siteIds: [919, 107, 190, 1141, 765], fallbackName: "Parramatta North" },
};

function categoryFromPm25(pm25: number | null, given: string | null): string {
  if (given) return given.replace(/_/g, " ");
  if (pm25 == null) return "Unknown";
  if (pm25 <= 25) return "Good";
  if (pm25 <= 50) return "Fair";
  if (pm25 <= 100) return "Poor";
  return "Hazardous";
}

export function normalizeAirQuality(
  observations: unknown,
  siteNames: Map<number, string> = new Map(),
): AirRegionReading[] {
  const rows = Array.isArray(observations) ? (observations as Observation[]) : [];
  return (Object.keys(REGION_SITES) as AirRegionId[]).map((id) => {
    const spec = REGION_SITES[id]!;
    let pm25: number | null = null;
    let category: string | null = null;
    let hour: string | null = null;
    let siteName = spec.fallbackName;
    for (const siteId of spec.siteIds) {
      const hourly = rows.find(
        (row) =>
          row.Site_Id === siteId &&
          row.Parameter?.ParameterCode === "PM2.5" &&
          row.Parameter?.Frequency === "Hourly average",
      );
      const aqc = rows.find(
        (row) =>
          row.Site_Id === siteId && row.Parameter?.ParameterCode === "AQC",
      );
      const hourlyValue =
        hourly?.Value != null && Number.isFinite(Number(hourly.Value))
          ? Number(hourly.Value)
          : null;
      if (hourlyValue != null) {
        pm25 = clampPm25(hourlyValue);
        category = aqc?.AirQualityCategory ?? hourly?.AirQualityCategory ?? null;
        hour = hourly?.HourDescription ?? aqc?.HourDescription ?? null;
        siteName = siteNames.get(siteId) ?? spec.fallbackName;
        break;
      }
    }
    return {
      id,
      label: spec.label,
      siteName,
      pm25,
      category: categoryFromPm25(pm25, category),
      hour,
    };
  });
}
