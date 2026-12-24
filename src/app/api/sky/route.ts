import { NextResponse } from "next/server";
import { getSkyForecast } from "@/lib/sky";

/** Stage 7 sunrise + sunset sky predictor. */
export async function GET() {
  try {
    const forecast = await getSkyForecast();
    return NextResponse.json(forecast, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const { buildDemoSky } = await import("@/lib/sky");
    return NextResponse.json(
      {
        ...buildDemoSky(),
        reason: err instanceof Error ? err.message : "Sky unavailable",
      },
      { status: 200 },
    );
  }
}
