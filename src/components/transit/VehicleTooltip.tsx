"use client";

import { lineColorForRoute } from "@/lib/transit/colors";
import { cleanDestination, displayRouteName } from "@/lib/transit/labels";
import type { GlideVehicle } from "@/lib/transit/interpolate";

import { FollowButton } from "@/components/hud/FollowButton";

interface VehicleTooltipProps {
  vehicle: GlideVehicle | null;
  x: number;
  y: number;
  following?: boolean;
  onFollow?: () => void;
}

function shortDestination(destination: string): string {
  return destination.replace(/^.*?via\s+/i, "").split("·")[0]?.trim() || destination;
}

export function VehicleTooltip({
  vehicle,
  x,
  y,
  following = false,
  onFollow,
}: VehicleTooltipProps) {
  if (!vehicle) return null;
  const color = lineColorForRoute(vehicle.route, vehicle.mode);
  const dest = shortDestination(
    cleanDestination(vehicle.destination, vehicle.route, vehicle.mode),
  );

  return (
    <div
      className={`map-hover-tip absolute z-40 ${onFollow ? "pointer-events-auto" : "pointer-events-none"}`}
      style={{
        left: Math.min(x + 12, typeof window !== "undefined" ? window.innerWidth - 180 : x),
        top: Math.max(8, y - 28),
      }}
      role="tooltip"
    >
      <span className="map-hover-dot" style={{ background: color }} aria-hidden />
      <span>
        {displayRouteName(vehicle.route, vehicle.mode)} · {dest}
      </span>
      {onFollow && <FollowButton active={following} onToggle={onFollow} />}
    </div>
  );
}
