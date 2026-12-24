"use client";

import type { UvSnapshot } from "@/lib/uv/getUv";

export function UvReadout({ uv }: { uv: UvSnapshot | null }) {
  if (!uv) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
        UV —
      </p>
    );
  }
  if (uv.source !== "live" || uv.index == null) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
        UV unavailable
      </p>
    );
  }
  return (
    <p className="font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
      UV {uv.index.toFixed(1)} · {uv.category}
      {uv.stale ? " · stale · retrying" : ""}
      <span className="ml-1 opacity-70">ARPANSA</span>
    </p>
  );
}
