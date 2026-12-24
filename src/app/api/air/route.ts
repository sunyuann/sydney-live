import { NextResponse } from "next/server";
import { getAirSnapshot } from "@/lib/air/getAir";

/** Air Quality NSW hourly PM2.5 / AQI for Sydney East, CBD, and West. */
export async function GET() {
  const snapshot = await getAirSnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
