import { NextResponse } from "next/server";
import { getRfsSnapshot } from "@/lib/rfs/getRfs";

/** NSW RFS current incidents near Greater Sydney. */
export async function GET() {
  const snapshot = await getRfsSnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
