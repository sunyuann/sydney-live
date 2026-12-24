import { NextRequest, NextResponse } from "next/server";
import { findCameraHref, getTrafficSnapshot } from "@/lib/traffic/getTraffic";
import {
  isAllowedCameraImageUrl,
  isCameraStillImage,
} from "@/lib/traffic/normalize";

/** Proxy a validated https Live Traffic camera still. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing camera id" }, { status: 400 });
  }
  try {
    const snapshot = await getTrafficSnapshot();
    const href = findCameraHref(snapshot, id);
    if (!href || !isAllowedCameraImageUrl(href) || snapshot.stillsAvailable === false) {
      return NextResponse.json(
        { error: "Live still unavailable from TfNSW" },
        { status: 404 },
      );
    }
    const res = await fetch(href, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Accept: "image/jpeg,image/*;q=0.8",
        Referer: "https://www.livetraffic.com/",
        "User-Agent":
          "Mozilla/5.0 (compatible; sydney-live/0.1; +https://github.com/sunyuann/sydney-live)",
      },
    });
    const type = res.headers.get("content-type") ?? "";
    const body = await res.arrayBuffer();
    if (!res.ok || !isCameraStillImage(type, body.byteLength)) {
      return NextResponse.json(
        { error: "Live still unavailable from TfNSW" },
        { status: 404 },
      );
    }
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Camera still unavailable",
      },
      { status: 502 },
    );
  }
}
