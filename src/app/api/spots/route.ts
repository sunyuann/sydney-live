import { NextRequest, NextResponse } from "next/server";
import { getCatchSpots } from "@/lib/spots";

/**
 * Stage 5 Catch-the-sunset — curated spots + PT reachability vs golden/sunset.
 * Optional `?force=make|miss` for demo QA.
 */
export async function GET(req: NextRequest) {
  try {
    const forceParam = req.nextUrl.searchParams.get("force");
    const force =
      forceParam === "make" || forceParam === "miss" ? forceParam : null;

    const payload = await getCatchSpots({ force });
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Spots unavailable";
    const fallback = await getCatchSpots({ force: null });
    return NextResponse.json(
      { ...fallback, error: message },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
