import { getUvSnapshot } from "@/lib/uv/getUv";
import { jsonNoStore } from "@/lib/serverCache";

export async function GET() {
  const snapshot = await getUvSnapshot();
  return jsonNoStore(snapshot);
}
