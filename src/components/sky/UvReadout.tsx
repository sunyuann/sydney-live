"use client";

import type { UvSnapshot } from "@/lib/uv/getUv";

export function UvReadout({
  uv,
  loading = false,
}: {
  uv: UvSnapshot | null;
  loading?: boolean;
}) {
  if (!uv && loading) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
        Loading UV…
      </p>
    );
  }
  if (!uv || uv.source !== "live" || uv.index == null) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
        UV index unavailable
      </p>
    );
  }
  return (
    <p className="font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
      UV index {uv.index.toFixed(1)} · {uv.category}
      {uv.stale ? " · stale · retrying" : ""}
      <span className="opacity-70" title="UV observations courtesy of ARPANSA">
        {" · ARPANSA"}
      </span>
    </p>
  );
}
