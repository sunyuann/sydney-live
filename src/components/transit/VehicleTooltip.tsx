"use client";

import {
  delayTone,
  formatDelay,
  MODE_COLORS,
  MODE_LABELS,
} from "@/lib/transit/colors";
import type { GlideVehicle } from "@/lib/transit/interpolate";

interface VehicleTooltipProps {
  vehicle: GlideVehicle | null;
  x: number;
  y: number;
}

export function VehicleTooltip({ vehicle, x, y }: VehicleTooltipProps) {
  if (!vehicle) return null;

  const tone = delayTone(vehicle.delaySec);
  const delayClass =
    tone === "red"
      ? "text-[#ff6b6b]"
      : tone === "amber"
        ? "text-[#ffb347]"
        : "text-[var(--text-muted)]";

  return (
    <div
      className="pointer-events-none absolute z-40 max-w-[220px] rounded-lg border border-white/10 bg-[rgba(16,12,10,0.92)] px-3 py-2 shadow-lg backdrop-blur-md"
      style={{
        left: Math.min(x + 14, typeof window !== "undefined" ? window.innerWidth - 240 : x),
        top: Math.max(8, y - 12),
      }}
      role="tooltip"
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: MODE_COLORS[vehicle.mode] }}
          aria-hidden
        />
        <span className="font-[family-name:var(--font-display)] text-sm text-[var(--text-primary)]">
          {vehicle.route}
        </span>
        <span className="font-[family-name:var(--font-body)] text-[0.65rem] uppercase tracking-wider text-[var(--text-muted)]">
          {MODE_LABELS[vehicle.mode]}
        </span>
      </div>
      <p className="mt-1 font-[family-name:var(--font-body)] text-xs text-[var(--text-primary)]/90">
        {vehicle.destination}
      </p>
      <p
        className={`mt-1 font-[family-name:var(--font-mono)] text-[0.7rem] tabular-nums ${delayClass}`}
      >
        {formatDelay(vehicle.delaySec)}
      </p>
    </div>
  );
}
