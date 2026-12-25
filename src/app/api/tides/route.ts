import { getTideSnapshot } from "@/lib/tides/getTides";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET() {
  const snapshot = await getTideSnapshot();
  return jsonNoStore(snapshot);
}
