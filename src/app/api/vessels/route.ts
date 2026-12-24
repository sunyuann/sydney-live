import { NextResponse } from "next/server";
import { getVesselSnapshot, OPEN_WATERS_ATTRIBUTION } from "@/lib/vessels";

/** Harbour AIS from Open Waters (CC0-1.0). Never uses aisstream.io. */
export async function GET() {
  try {
    const snapshot = await getVesselSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "unavailable",
        attribution: OPEN_WATERS_ATTRIBUTION,
        updatedAt: Date.now(),
        vessels: [],
        stale: true,
        connected: false,
        reason: err instanceof Error ? err.message : "AIS unavailable",
      },
      { status: 200 },
    );
  }
}
