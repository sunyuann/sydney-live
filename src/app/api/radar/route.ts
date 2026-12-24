import { getRadarSnapshot } from "@/lib/radar/getRadar";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET() {
  const snapshot = await getRadarSnapshot();
  return jsonNoStore(snapshot);
}
