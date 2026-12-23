import { connection, NextResponse } from "next/server";
import { readServerCesiumIonToken } from "@/lib/cesium/token";
import { getTfNswApiKey } from "@/lib/transit/tfnsw";

/**
 * Scene capability flags for the Stage 6 HUD.
 * Never returns TFNSW_API_KEY. Cesium ion tokens are designed to be
 * browser-visible; we only return the token when photoreal 3D can light up.
 */
export async function GET() {
  await connection();
  const cesiumIonToken = readServerCesiumIonToken() ?? null;
  return NextResponse.json(
    {
      cesium: Boolean(cesiumIonToken),
      cesiumIonToken,
      tfnsw: Boolean(getTfNswApiKey()),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
