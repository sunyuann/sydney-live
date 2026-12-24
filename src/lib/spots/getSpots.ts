import { getSunsetForecast } from "@/lib/sunset";
import { CATCH_ORIGIN, SUNSET_SPOTS } from "./catalog";
import { rankSpots } from "./reachability";
import type { SpotsPayload } from "./types";

export interface GetSpotsOptions {
  force?: "make" | "miss" | null;
  /** Override clocks for deterministic demos */
  msToGoldenHour?: number | null;
  msToSunset?: number | null;
  sunsetAt?: string | null;
  goldenHourAt?: string | null;
  networkHealth?: "healthy" | "degraded" | "offline" | "demo";
}

export async function getCatchSpots(
  options: GetSpotsOptions = {},
): Promise<SpotsPayload> {
  let sunsetAt = options.sunsetAt ?? null;
  let goldenHourAt = options.goldenHourAt ?? null;
  let msToSunset = options.msToSunset ?? null;
  let msToGoldenHour = options.msToGoldenHour ?? null;
  let source: "demo" | "live" = "demo";

  if (
    sunsetAt == null ||
    goldenHourAt == null ||
    msToSunset == null ||
    msToGoldenHour == null
  ) {
    try {
      const forecast = await getSunsetForecast();
      sunsetAt = sunsetAt ?? forecast.sunsetAt;
      goldenHourAt = goldenHourAt ?? forecast.goldenHourAt;
      msToSunset = msToSunset ?? forecast.msToSunset;
      msToGoldenHour = msToGoldenHour ?? forecast.msToGoldenHour;
      source = forecast.source === "live" ? "live" : "demo";
    } catch {
      // curated travel times still work without sunset clocks
      source = "demo";
    }
  } else {
    source = "live";
  }

  const reachability = rankSpots(SUNSET_SPOTS, {
    msToGoldenHour,
    msToSunset,
    networkHealth: options.networkHealth ?? "demo",
    force: options.force ?? null,
    source,
  });

  return {
    origin: { ...CATCH_ORIGIN },
    spots: SUNSET_SPOTS,
    reachability,
    sunsetAt,
    goldenHourAt,
    source,
    updatedAt: Date.now(),
  };
}
