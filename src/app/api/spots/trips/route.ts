import { connection, NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/serverCache";
import {
  allowTripRequest,
  parseOriginQuery,
  planTripsFromOrigin,
} from "@/lib/spots/tripPlanner";

/**
 * Live TfNSW Trip Planner times from a GPS origin to Catch spots.
 * Never returns TFNSW_API_KEY. Cached and rate-limited on the server.
 */
export async function GET(req: NextRequest) {
  await connection();
  const origin = parseOriginQuery(
    req.nextUrl.searchParams.get("lat"),
    req.nextUrl.searchParams.get("lng"),
  );
  if (!origin) {
    return jsonNoStore({ error: "lat and lng are required" }, 400);
  }

  const clientId =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon";
  if (!allowTripRequest(clientId)) {
    return jsonNoStore({ error: "Trip lookups are cooling down. Try again shortly." }, 429);
  }

  try {
    const payload = await planTripsFromOrigin(origin);
    return jsonNoStore(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Trip planner unavailable";
    return jsonNoStore(
      {
        origin,
        keyed: false,
        source: "estimate",
        trips: [],
        error: message,
        updatedAt: Date.now(),
      },
      200,
    );
  }
}
