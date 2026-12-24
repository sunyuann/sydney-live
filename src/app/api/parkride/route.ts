import { NextResponse } from "next/server";
import { getParkRideSnapshot } from "@/lib/parkride/getParkRide";

/** TfNSW Park&Ride occupancy. Key stays on the server. */
export async function GET() {
  const snapshot = await getParkRideSnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
