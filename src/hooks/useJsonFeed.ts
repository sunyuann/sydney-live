"use client";

import { useEffect, useState } from "react";

export function useJsonFeed<T>(
  url: string,
  enabled: boolean,
  pollMs: number,
): { data: T | null; loading: boolean; error: string | null } {
  const [data, setData] = useState<T | null>(null);
  const [settled, setSettled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;

    const poll = async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`${url} HTTP ${res.status}`);
        const json = (await res.json()) as T;
        if (cancelled) return;
        setData(json);
        setError(null);
        setSettled(true);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Feed failed");
        setSettled(true);
      }
    };

    void poll();
    timer = window.setInterval(() => void poll(), pollMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [url, enabled, pollMs]);

  return { data, loading: enabled && !settled && data == null, error };
}
