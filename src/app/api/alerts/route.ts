import { NextResponse } from "next/server";
import { getAlertsSnapshot } from "@/lib/alerts/getAlerts";

/** TfNSW GTFS-RT service alerts for trains, metro, ferries, and light rail. */
export async function GET() {
  const snapshot = await getAlertsSnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
