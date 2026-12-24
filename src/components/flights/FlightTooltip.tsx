"use client";

import type { Aircraft } from "@/lib/flights";
import { verticalTrend } from "@/lib/flights";

interface FlightTooltipProps {
  aircraft: Aircraft | null;
  x: number;
  y: number;
}

export function FlightTooltip({ aircraft, x, y }: FlightTooltipProps) {
  if (!aircraft) return null;
  const altFt = Math.round(aircraft.altitudeM / 0.3048);
  const trend = verticalTrend(aircraft);
  const arrow = trend === "climbing" ? "↑" : trend === "descending" ? "↓" : "";

  return (
    <div
      className="map-hover-tip pointer-events-none absolute z-40"
      style={{
        left: Math.min(
          x + 12,
          typeof window !== "undefined" ? window.innerWidth - 200 : x,
        ),
        top: Math.max(8, y - 28),
      }}
      role="tooltip"
    >
      <span className="map-hover-dot" style={{ background: "#F4EEE3" }} aria-hidden />
      <span>
        {aircraft.callsign} · {aircraft.onGround ? "ground" : `${altFt.toLocaleString()} ft`}
        {arrow ? ` ${arrow}` : ""}
      </span>
    </div>
  );
}
