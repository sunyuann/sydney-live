import { CATCH_ORIGIN } from "./catalog";

export type CatchOriginSource = "default" | "user";

export interface CatchOrigin {
  name: string;
  lng: number;
  lat: number;
  source: CatchOriginSource;
}

export const DEFAULT_CATCH_ORIGIN: CatchOrigin = {
  name: CATCH_ORIGIN.name,
  lng: CATCH_ORIGIN.lng,
  lat: CATCH_ORIGIN.lat,
  source: "default",
};

export interface OriginResolution {
  origin: CatchOrigin;
  note: string | null;
}

const EARTH_KM = 6371;

export function haversineKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Crow-flies stand-in with a Sydney detour factor for harbour crossings and
 * the road/transit grid. Always labelled as a rough estimate in the UI.
 */
export const ROUGH_DETOUR_FACTOR = 1.58;
export const ROUGH_EFFECTIVE_KMH = 16;

export function roughTravelMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 8;
  const routedKm = distanceKm * ROUGH_DETOUR_FACTOR;
  return Math.max(8, Math.round((routedKm / ROUGH_EFFECTIVE_KMH) * 60 + 7));
}

export function googleMapsDirectionsUrl(input: {
  destLat: number;
  destLng: number;
  originLat?: number | null;
  originLng?: number | null;
}): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", `${input.destLat},${input.destLng}`);
  url.searchParams.set("travelmode", "transit");
  if (
    input.originLat != null &&
    input.originLng != null &&
    Number.isFinite(input.originLat) &&
    Number.isFinite(input.originLng)
  ) {
    url.searchParams.set("origin", `${input.originLat},${input.originLng}`);
  }
  return url.toString();
}

export function originFromGeolocation(
  coords: { latitude: number; longitude: number } | null,
  error?: "denied" | "unavailable" | "timeout" | null,
): OriginResolution {
  if (
    coords &&
    Number.isFinite(coords.latitude) &&
    Number.isFinite(coords.longitude)
  ) {
    return {
      origin: {
        name: "Your location",
        lat: coords.latitude,
        lng: coords.longitude,
        source: "user",
      },
      note: null,
    };
  }
  if (error === "denied") {
    return {
      origin: { ...DEFAULT_CATCH_ORIGIN },
      note: "Location permission denied — using Circular Quay / CBD.",
    };
  }
  if (error === "timeout" || error === "unavailable") {
    return {
      origin: { ...DEFAULT_CATCH_ORIGIN },
      note: "Location unavailable — using Circular Quay / CBD.",
    };
  }
  return { origin: { ...DEFAULT_CATCH_ORIGIN }, note: null };
}

export function geolocationErrorKind(
  code: number | undefined,
): "denied" | "unavailable" | "timeout" {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}
