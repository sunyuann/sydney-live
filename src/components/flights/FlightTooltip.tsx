"use client";

import type { Aircraft } from "@/lib/flights";
import { verticalTrend } from "@/lib/flights";
import { displayCallsign } from "@/lib/display/publicLabels";

import { FollowButton } from "@/components/hud/FollowButton";

interface FlightTooltipProps {
  aircraft: Aircraft | null;
  x: number;
  y: number;
  following?: boolean;
  onFollow?: () => void;
}

export function FlightTooltip({
  aircraft,
  x,
  y,
  following = false,
  onFollow,
}: FlightTooltipProps) {
  if (!aircraft) return null;
  const altFt = Math.round(aircraft.altitudeM / 0.3048);
  const trend = verticalTrend(aircraft);
  const arrow = trend === "climbing" ? "↑" : trend === "descending" ? "↓" : "";

  return (
    <div
      className={`map-hover-tip absolute z-40 ${onFollow ? "pointer-events-auto" : "pointer-events-none"}`}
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
        {displayCallsign(aircraft)} · {aircraft.onGround ? "on ground" : `${altFt.toLocaleString()} ft`}
        {arrow ? ` ${arrow}` : ""}
      </span>
      {onFollow && !aircraft.onGround && (
        <FollowButton active={following} onToggle={onFollow} />
      )}
    </div>
  );
}
