import { NextResponse } from "next/server";
import { getBeachSnapshot } from "@/lib/beaches/getBeaches";

/** Beachwatch NSW water quality for Sydney metro sites. */
export async function GET() {
  const snapshot = await getBeachSnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
