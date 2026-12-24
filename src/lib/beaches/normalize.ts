import { inBbox, pointFromGeometry, SYDNEY_METRO_BBOX } from "@/lib/feed";
import type { BeachRating, BeachSite } from "./types";

export function beachGuidance(
  rating: BeachRating,
  forecast: string,
): string {
  if (rating === "Poor" || rating === "Bad") {
    return "Avoid swimming — water quality is poor. Wait for a cleaner sample.";
  }
  if (forecast === "Likely") {
    return "Pollution is likely. Prefer a different beach today.";
  }
  if (rating === "Fair" || forecast === "Possible") {
    return "Fair conditions. Avoid swimming during and after heavy rain.";
  }
  if (rating === "Good") {
    return "Good water quality. Still avoid swimming for a day after heavy rain.";
  }
  return "Check the latest Beachwatch sample before swimming.";
}

export function normalizeBeachRating(value: unknown): BeachRating {
  const text = String(value ?? "").trim();
  if (text === "Good" || text === "Fair" || text === "Poor" || text === "Bad") {
    return text;
  }
  return "Unknown";
}

export function beachTone(rating: BeachRating): "emerald" | "amber" | "crimson" {
  if (rating === "Good") return "emerald";
  if (rating === "Fair") return "amber";
  return "crimson";
}

/** Keep Sydney metro Beachwatch sites from the statewide GeoJSON. */
export function normalizeBeaches(geojson: unknown): BeachSite[] {
  if (!geojson || typeof geojson !== "object") return [];
  const features = (geojson as { features?: unknown[] }).features;
  if (!Array.isArray(features)) return [];
  const sites: BeachSite[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const f = feature as {
      geometry?: unknown;
      properties?: Record<string, unknown>;
    };
    const point = pointFromGeometry(f.geometry);
    if (!point) continue;
    const [lng, lat] = point;
    if (!inBbox(lng, lat, SYDNEY_METRO_BBOX)) continue;
    const props = f.properties ?? {};
    const rating = normalizeBeachRating(props.latestResult);
    const forecast = String(props.pollutionForecast ?? "Forecast not available");
    const score = Number(props.latestResultRating);
    sites.push({
      id: String(props.id ?? props.siteName ?? `${lng},${lat}`),
      name: String(props.siteName ?? "Beach"),
      lat,
      lng,
      rating,
      ratingScore: Number.isFinite(score) ? score : null,
      forecast,
      sampledAt:
        typeof props.latestResultObservationDate === "string"
          ? props.latestResultObservationDate
          : null,
      guidance: beachGuidance(rating, forecast),
    });
  }
  return sites;
}
