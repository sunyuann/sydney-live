import { inBbox, pointFromGeometry, SYDNEY_METRO_BBOX } from "@/lib/feed";
import type { HazardKind, TrafficCamera, TrafficHazard } from "./types";

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeCameras(geojson: unknown): TrafficCamera[] {
  if (!geojson || typeof geojson !== "object") return [];
  const features = (geojson as { features?: unknown[] }).features;
  if (!Array.isArray(features)) return [];
  const cameras: TrafficCamera[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const f = feature as {
      id?: unknown;
      geometry?: unknown;
      properties?: Record<string, unknown>;
    };
    const point = pointFromGeometry(f.geometry);
    if (!point) continue;
    const [lng, lat] = point;
    if (!inBbox(lng, lat, SYDNEY_METRO_BBOX)) continue;
    const props = f.properties ?? {};
    const href = str(props.href);
    cameras.push({
      id: String(f.id ?? props.title ?? `${lng},${lat}`),
      title: str(props.title) || "Traffic camera",
      view: str(props.view),
      direction: str(props.direction),
      region: str(props.region),
      href: href.startsWith("https://") ? href : null,
      lat,
      lng,
      pageUrl: "https://www.livetraffic.com/",
    });
  }
  return cameras;
}

export function normalizeHazards(
  geojson: unknown,
  kind: HazardKind,
): TrafficHazard[] {
  if (!geojson || typeof geojson !== "object") return [];
  const features = (geojson as { features?: unknown[] }).features;
  if (!Array.isArray(features)) return [];
  const hazards: TrafficHazard[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const f = feature as {
      id?: unknown;
      geometry?: unknown;
      properties?: Record<string, unknown>;
    };
    const point = pointFromGeometry(f.geometry);
    if (!point) continue;
    const [lng, lat] = point;
    if (!inBbox(lng, lat, SYDNEY_METRO_BBOX)) continue;
    const props = f.properties ?? {};
    const headline =
      str(props.headline) ||
      str(props.displayName) ||
      str(props.mainCategory) ||
      kind;
    const advice = [str(props.adviceA), str(props.adviceB), str(props.adviceC)]
      .filter(Boolean)
      .join(" · ");
    hazards.push({
      id: `${kind}:${String(f.id ?? headline)}`,
      kind,
      headline,
      advice: advice || str(props.otherAdvice) || "See Live Traffic NSW for detail.",
      category: str(props.mainCategory) || kind,
      lat,
      lng,
    });
  }
  return hazards;
}

export function hazardTone(kind: HazardKind): "amber" | "crimson" | "slate" {
  if (kind === "incident" || kind === "fire") return "crimson";
  if (kind === "flood" || kind === "roadwork") return "amber";
  return "slate";
}

export function isCameraStillImage(
  contentType: string | null | undefined,
  byteLength: number,
): boolean {
  const type = (contentType ?? "").toLowerCase();
  return type.startsWith("image/") && byteLength >= 400;
}

export function isAllowedCameraImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "www.livetraffic.com" ||
      host === "livetraffic.com" ||
      host === "data.livetraffic.com" ||
      host.endsWith(".livetraffic.com") ||
      host.endsWith(".transport.nsw.gov.au")
    );
  } catch {
    return false;
  }
}
