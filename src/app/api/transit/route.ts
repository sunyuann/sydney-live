import { NextResponse } from "next/server";
import { getTransitSnapshot } from "@/lib/transit/aggregate";

/**
 * Live transit snapshot for the Stage 2 map layer.
 * - Demo simulator when TFNSW_API_KEY is absent (zero keys).
 * - Proxied TfNSW GTFS-RT when key is present (key never reaches the browser).
 *
 * Note: avoid `dynamic`/`revalidate` route segment config — incompatible with
 * `cacheComponents` in this Next.js setup. Freshness comes from no-store + wall clock.
 */
export async function GET() {
  try {
    const snapshot = await getTransitSnapshot();
    return NextResponse.json(snapshot, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transit unavailable";
    return NextResponse.json(
      {
        at: Date.now(),
        mode: "demo",
        vehicles: [],
        sources: [],
        alerts: [],
        keyed: false,
        networkHealth: "offline",
        error: message,
      },
      { status: 500 },
    );
  }
}
