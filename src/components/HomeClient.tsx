"use client";

import { useState } from "react";
import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";
import { HarbourIntro } from "@/components/harbour/HarbourIntro";

export function HomeClient() {
  const [introDone, setIntroDone] = useState(false);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)]">
      {/* Map warms under the intro so the handoff reads as a continuous zoom */}
      <SydneyMap
        className={`absolute inset-0 h-full w-full transition-opacity duration-[1200ms] ease-out ${
          introDone ? "opacity-100" : "opacity-[0.08]"
        }`}
        enterCity={introDone}
      />
      <AtmosphericShell visible={introDone} />
      {!introDone && (
        <HarbourIntro onComplete={() => setIntroDone(true)} autoMs={55000} />
      )}
    </main>
  );
}
