import { connection, NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/serverCache";
import { resolveStopName } from "@/lib/transit/stopLookup";
import { humanStopLabel } from "@/lib/transit/stopNames";

/**
 * Resolve a TfNSW stop ID to a human-readable name.
 * Never returns the raw numeric ID as the display name.
 */
export async function GET(req: NextRequest) {
  await connection();
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) return jsonNoStore({ error: "id is required" }, 400);

  const cached = humanStopLabel(null, id);
  if (cached) return jsonNoStore({ name: cached });

  const resolved = await resolveStopName(id);
  const name = humanStopLabel(resolved, id);
  return jsonNoStore({ name });
}
