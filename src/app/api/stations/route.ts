import { getStationsSnapshot } from "@/lib/stations/getStations";
import { jsonNoStore } from "@/lib/serverCache";

/** BoM IDN60901 Sydney station observations (server-side only). */
export async function GET() {
  const snapshot = await getStationsSnapshot();
  return jsonNoStore(snapshot);
}
