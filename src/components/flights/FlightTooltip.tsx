"use client";

import type { Aircraft } from "@/lib/flights";

interface FlightTooltipProps {
  aircraft: Aircraft | null;
  x: number;
  y: number;
}

export function FlightTooltip({ aircraft, x, y }: FlightTooltipProps) {
  if (!aircraft) return null;
  const altFt = Math.round(aircraft.altitudeM / 0.3048);

  return (
    <div
      className="pointer-events-none absolute z-40 max-w-[220px] rounded-lg border border-white/10 bg-[rgba(16,12,10,0.92)] px-3 py-2 shadow-lg backdrop-blur-md"
      style={{
        left: Math.min(
          x + 14,
          typeof window !== "undefined" ? window.innerWidth - 240 : x,
        ),
        top: Math.max(8, y - 12),
      }}
      role="tooltip"
    >
      <p className="font-[family-name:var(--font-display)] text-sm text-[var(--text-primary)]">
        {aircraft.callsign}
      </p>
      <p className="mt-1 font-[family-name:var(--font-body)] text-xs text-[var(--text-primary)]/90">
        {aircraft.type}
        {aircraft.registration !== "—" ? ` · ${aircraft.registration}` : ""}
      </p>
      <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums text-[var(--text-muted)]">
        {aircraft.onGround ? "On ground" : `${altFt.toLocaleString()} ft`}
        {aircraft.speedKt != null ? ` · ${aircraft.speedKt} kt` : ""}
        {aircraft.headingDeg != null
          ? ` · hdg ${Math.round(aircraft.headingDeg)}°`
          : ""}
      </p>
    </div>
  );
}
