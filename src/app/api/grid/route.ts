import { getGridSnapshot } from "@/lib/grid/getGrid";
import { jsonNoStore } from "@/lib/serverCache";

/** AEMO NEMweb NSW1 dispatch, price, interchange, and fuel mix. */
export async function GET() {
  const snapshot = await getGridSnapshot();
  return jsonNoStore(snapshot);
}
