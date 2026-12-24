import { NextResponse } from "next/server";
import { getFlightSnapshot } from "@/lib/flights";

/**
 * Stage 6 live aircraft over Sydney — ADSB.lol keyless proxy.
 * Server cache + daily budget keep us inside the ~500 req/day limit.
 */
export async function GET() {
  try {
    const snapshot = await getFlightSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Flights unavailable";
    return NextResponse.json(
      {
        at: Date.now(),
        source: "demo",
        aircraft: [],
        error: message,
      },
      { status: 200 },
    );
  }
}
