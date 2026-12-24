import { inBbox, pointFromGeometry } from "@/lib/feed";

export const SYDNEY_RFS_BBOX = {
  west: 150.52,
  south: -34.28,
  east: 151.48,
  north: -33.32,
} as const;

export interface RfsIncident {
  id: string;
  title: string;
  category: string;
  status: string;
  location: string;
  council: string;
  updated: string;
  lat: number;
  lng: number;
}

export interface RfsSnapshot {
  source: "live" | "unavailable";
  updatedAt: number;
  incidents: RfsIncident[];
  nearSydney: number;
  reason?: string;
}

function field(description: string, label: string): string {
  const match = description.match(
    new RegExp(`${label}:\\s*([^<]+)`, "i"),
  );
  return match?.[1]?.replace(/&nbsp;/g, " ").trim() ?? "";
}

export function normalizeRfsIncidents(geojson: unknown): RfsIncident[] {
  if (!geojson || typeof geojson !== "object") return [];
  const features = (geojson as { features?: unknown[] }).features;
  if (!Array.isArray(features)) return [];
  const incidents: RfsIncident[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const f = feature as {
      geometry?: unknown;
      properties?: Record<string, unknown>;
    };
    const point = pointFromGeometry(f.geometry);
    if (!point) continue;
    const [lng, lat] = point;
    if (!inBbox(lng, lat, SYDNEY_RFS_BBOX)) continue;
    const props = f.properties ?? {};
    const description = String(props.description ?? "");
    incidents.push({
      id: String(props.guid ?? props.title ?? `${lng},${lat}`),
      title: String(props.title ?? "Incident"),
      category: String(props.category ?? "Advice"),
      status: field(description, "STATUS") || "Unknown",
      location: field(description, "LOCATION") || String(props.title ?? ""),
      council: field(description, "COUNCIL AREA"),
      updated: field(description, "UPDATED") || String(props.pubDate ?? ""),
      lat,
      lng,
    });
  }
  return incidents;
}

export function rfsTone(category: string): "amber" | "crimson" | "slate" {
  const value = category.toLowerCase();
  if (value.includes("emergency")) return "crimson";
  if (value.includes("watch")) return "amber";
  return "slate";
}

function usableRfsLabel(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^not applicable$/i.test(trimmed) || /^unknown$/i.test(trimmed)) return null;
  return trimmed;
}

/** Prefer alert level, then incident status; hide empty / Not Applicable fields. */
export function rfsIncidentMeta(incident: Pick<RfsIncident, "category" | "status">): string {
  const bits = [usableRfsLabel(incident.category), usableRfsLabel(incident.status)].filter(
    (value): value is string => Boolean(value),
  );
  return [...new Set(bits)].join(" · ");
}
