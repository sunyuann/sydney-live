import { getDelaySnapshot } from "@/lib/transit/delays";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET() {
  const snapshot = await getDelaySnapshot();
  if (snapshot.status === "unavailable" && !snapshot.keyed) {
    return jsonNoStore({ status: "unavailable", keyed: false, updates: [], onTime: 0, delayed: 0, reason: snapshot.reason, updatedAt: snapshot.updatedAt });
  }
  return jsonNoStore(snapshot);
}
