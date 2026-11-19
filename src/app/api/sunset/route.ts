import { NextRequest, NextResponse } from "next/server";
import { buildDemoSunset, getSunsetForecast, scoreSunsetFromClouds } from "@/lib/sunset";
import type { CloudLayers } from "@/lib/sunset";

/**
 * Stage 4 sunset predictor — Open-Meteo cloud layers + score.
 * Optional `?force=epic|poor|clear` for demo mood QA.
 */
export async function GET(req: NextRequest) {
  try {
    const force = req.nextUrl.searchParams.get("force");
    if (force === "epic" || force === "poor" || force === "clear") {
      const demo = buildDemoSunset();
      const clouds: CloudLayers =
        force === "epic"
          ? { total: 48, low: 15, mid: 45, high: 58 }
          : force === "poor"
            ? { total: 88, low: 82, mid: 40, high: 25 }
            : { total: 12, low: 5, mid: 8, high: 10 };
      const { score, grade, reason } = scoreSunsetFromClouds(clouds);
      return NextResponse.json(
        {
          ...demo,
          score,
          grade,
          reason: `${reason} (demo)`,
          clouds,
          source: "demo",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    const forecast = await getSunsetForecast();
    return NextResponse.json(forecast, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sunset unavailable";
    const demo = buildDemoSunset();
    return NextResponse.json(
      { ...demo, error: message },
      { status: 200 },
    );
  }
}
