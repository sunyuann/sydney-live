"use client";

import { lineColorForRoute } from "@/lib/transit/colors";
import { cleanDestination, displayRouteName } from "@/lib/transit/labels";
import type { GlideVehicle } from "@/lib/transit/interpolate";

interface VehicleTooltipProps {
  vehicle: GlideVehicle | null;
  x: number;
  y: number;
}

function shortDestination(destination: string): string {
  return destination.replace(/^.*?via\s+/i, "").split("·")[0]?.trim() || destination;
}

export function VehicleTooltip({ vehicle, x, y }: VehicleTooltipProps) {
  if (!vehicle) return null;
  const color = lineColorForRoute(vehicle.route, vehicle.mode);
  const dest = shortDestination(
    cleanDestination(vehicle.destination, vehicle.route, vehicle.mode),
  );

  return (
    <div
      className="map-hover-tip pointer-events-none absolute z-40"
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
    </div>
  );
}
