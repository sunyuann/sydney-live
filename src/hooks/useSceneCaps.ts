"use client";

import { useEffect, useState } from "react";
import { readPublicCesiumIonToken } from "@/lib/cesium/token";

export interface SceneCaps {
  cesium: boolean;
  cesiumIonToken: string | null;
  tfnsw: boolean;
  loading: boolean;
}

export function useSceneCaps(): SceneCaps {
  const publicToken = readPublicCesiumIonToken() ?? null;
  const [caps, setCaps] = useState<SceneCaps>({
    cesium: Boolean(publicToken),
    cesiumIonToken: publicToken,
    tfnsw: false,
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/scene", { cache: "no-store" });
        if (!res.ok) throw new Error("scene caps failed");
        const data = (await res.json()) as {
          cesium?: boolean;
          cesiumIonToken?: string | null;
          tfnsw?: boolean;
        };
        if (cancelled) return;
        setCaps({
          cesium: Boolean(data.cesium && data.cesiumIonToken),
          cesiumIonToken: data.cesiumIonToken ?? publicToken,
          tfnsw: Boolean(data.tfnsw),
          loading: false,
        });
      } catch {
        if (cancelled) return;
        setCaps((prev) => ({ ...prev, loading: false }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [publicToken]);

  return caps;
}
