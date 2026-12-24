import { NextResponse } from "next/server";
import { getMarineSnapshot } from "@/lib/marine";

/**
 * Stage 6 harbour / Bondi marine conditions — Open-Meteo Marine (keyless).
 */
export async function GET() {
  try {
    const snapshot = await getMarineSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Marine unavailable";
    return NextResponse.json(
      {
        sites: [],
        source: "demo",
        updatedAt: Date.now(),
        error: message,
      },
      { status: 200 },
    );
  }
}
