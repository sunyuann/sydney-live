import { NextRequest } from "next/server";
import { getDepartureBoard } from "@/lib/transit/departures";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET(req: NextRequest) {
  const hub = req.nextUrl.searchParams.get("hub") ?? "central";
  const board = await getDepartureBoard(hub);
  if (board.status === "unavailable" && !board.keyed) {
    return jsonNoStore({
      status: "unavailable",
      keyed: false,
      hub: board.hub,
      departures: [],
      reason: board.reason,
      updatedAt: board.updatedAt,
    });
  }
  return jsonNoStore(board);
}
