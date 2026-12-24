import { NextResponse } from "next/server";
import { getTrafficSnapshot } from "@/lib/traffic/getTraffic";

/** TfNSW Live Traffic cameras + open hazards. Key stays on the server. */
export async function GET() {
  try {
    const snapshot = await getTrafficSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "unavailable",
        keyed: false,
        updatedAt: Date.now(),
        cameras: [],
        hazards: [],
        reason: err instanceof Error ? err.message : "Traffic unavailable",
      },
      { status: 200 },
    );
  }
}
