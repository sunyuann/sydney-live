import { NextRequest, NextResponse } from "next/server";
import { buildDemoWeather, getWeatherSnapshot } from "@/lib/weather";
import type { WeatherCondition } from "@/lib/cityMood";

/**
 * Stage 3 weather — Open-Meteo (keyless) with demo fallback.
 * Optional `?force=rain|cloud|clear` forces a demo snapshot (for mood QA).
 */
export async function GET(req: NextRequest) {
  try {
    const force = req.nextUrl.searchParams.get("force");
    if (force === "rain" || force === "cloud" || force === "clear") {
      const demo = buildDemoWeather();
      const label =
        force === "rain"
          ? "Rain · demo"
          : force === "cloud"
            ? "Overcast · demo"
            : "Clear · demo";
      return NextResponse.json(
        {
          ...demo,
          condition: force as WeatherCondition,
          label,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    const weather = await getWeatherSnapshot();
    return NextResponse.json(weather, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Weather unavailable";
    return NextResponse.json(
      {
        condition: "unknown",
        label: "Unavailable",
        tempC: 0,
        feelsLikeC: 0,
        windKmh: 0,
        windDirDeg: 0,
        cloudCover: 0,
        cloudCoverLow: 0,
        cloudCoverMid: 0,
        cloudCoverHigh: 0,
        precipitationMm: 0,
        visibilityM: 0,
        uvIndex: 0,
        source: "demo",
        updatedAt: Date.now(),
        error: message,
      },
      { status: 500 },
    );
  }
}
