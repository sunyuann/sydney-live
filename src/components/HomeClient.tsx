"use client";

import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";

export function HomeClient() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <SydneyMap className="absolute inset-0 h-full w-full" />
      <AtmosphericShell />
    </main>
  );
}
