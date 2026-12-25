import { getSharkSnapshot } from "@/lib/sharks/getSharks";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET() {
  const snapshot = await getSharkSnapshot();
  return jsonNoStore(snapshot);
}
