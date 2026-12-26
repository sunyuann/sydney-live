"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { StationObservation } from "@/lib/stations/parse";
import { focusPanelAvoidLeft, placeMapTooltip } from "@/lib/tooltipPlace";

export function StationTooltip({
  station,
  x,
  y,
}: {
  station: StationObservation | null;
  x: number;
  y: number;
}) {
  const tipRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: x + 12, top: Math.max(8, y - 28) });

  useLayoutEffect(() => {
    if (!station || typeof window === "undefined") return;
    const tip = tipRef.current;
    const width = tip?.offsetWidth ?? 280;
    const height = tip?.offsetHeight ?? 28;
    const scrubber = document.querySelector(".sky-scrubber");
    const avoidBottom = scrubber
      ? scrubber.getBoundingClientRect().top
      : null;
    const next = placeMapTooltip({
      x,
      y,
      tipWidth: width,
      tipHeight: height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      avoidLeft: focusPanelAvoidLeft(window.innerWidth),
      avoidBottom,
    });
    setPlace({ left: next.left, top: next.top });
  }, [station, x, y]);

  if (!station) return null;
  const gust =
    station.gustKmh != null ? `${Math.round(station.gustKmh)} km/h gust` : "no gust";
  const wind =
    station.windSpdKmh != null
      ? `${station.windDir ?? ""} ${Math.round(station.windSpdKmh)} km/h`.trim()
      : null;
  const temp =
    station.airTempC != null ? `${station.airTempC.toFixed(1)}°` : null;
  return (
    <div
      ref={tipRef}
      className="map-hover-tip pointer-events-none absolute z-40"
      style={{
        left: place.left,
        top: place.top,
      }}
      role="tooltip"
    >
      <span className="map-hover-dot" style={{ background: "#9ec4d4" }} aria-hidden />
      <span>
        {[station.shortName, temp, wind, gust].filter(Boolean).join(" · ")}
      </span>
    </div>
  );
}
