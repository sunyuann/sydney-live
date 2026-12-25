"use client";

import type { StationObservation } from "@/lib/stations/parse";

export function StationTooltip({
  station,
  x,
  y,
}: {
  station: StationObservation | null;
  x: number;
  y: number;
}) {
  if (!station) return null;
  const gust =
    station.gustKmh != null ? `${Math.round(station.gustKmh)} km/h gust` : "gust —";
  const wind =
    station.windSpdKmh != null
      ? `${station.windDir ?? ""} ${Math.round(station.windSpdKmh)} km/h`.trim()
      : "wind —";
  return (
    <div
      className="map-hover-tip pointer-events-none absolute z-40"
      style={{
        left: Math.min(
          x + 12,
          typeof window !== "undefined" ? window.innerWidth - 240 : x,
        ),
        top: Math.max(8, y - 28),
      }}
      role="tooltip"
    >
      <span className="map-hover-dot" style={{ background: "#9ec4d4" }} aria-hidden />
      <span>
        {station.shortName} · {station.airTempC != null ? `${station.airTempC.toFixed(1)}°` : "—"} · {wind} · {gust}
      </span>
    </div>
  );
}
