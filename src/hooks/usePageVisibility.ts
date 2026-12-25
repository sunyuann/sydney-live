"use client";

import { useEffect, useState } from "react";

export function usePageVisibility(): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return visible;
}

export function pollIntervalMs(baseMs: number, visible: boolean): number {
  return visible ? baseMs : Math.max(baseMs * 3, 30_000);
}
