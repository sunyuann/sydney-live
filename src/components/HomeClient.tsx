"use client";

import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";

/**
 * Stage 1 — city map only. Harbour intro (video / model / orbit) skipped;
 * first paint is MapLibre + atmospheric chrome.
 */
export function HomeClient() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)]">
      <SydneyMap className="absolute inset-0 h-full w-full" />
      <AtmosphericShell visible />
    </main>
  );
}
