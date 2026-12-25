"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_COLORS } from "@/lib/transit/colors";
import type { LayerVisibility } from "@/components/hud/LayerPanel";

export interface LayerDockCounts {
  trains: number;
  nswTrains: number;
  metro: number;
  lightRail: number;
  ferries: number;
  buses: number;
  flights: number;
  sunset: number;
  lines: number;
  ships: number;
}

interface LayerDockProps {
  layers: LayerVisibility;
  counts: LayerDockCounts;
  feedLabel: string;
  onToggle: (key: keyof LayerVisibility) => void;
  onShowAll: () => void;
  showShips?: boolean;
}

const PILLS: {
  key: keyof LayerVisibility;
  label: string;
  shortLabel?: string;
  countKey?: keyof LayerDockCounts;
  color: string;
}[] = [
  { key: "lines", label: "Lines", color: "#E8D3B0" },
  { key: "trains", label: "Trains", countKey: "trains", color: MODE_COLORS.train },
  { key: "nswTrains", label: "NSW TrainLink", shortLabel: "Regional", countKey: "nswTrains", color: MODE_COLORS.nsw_train },
  { key: "metro", label: "Metro", countKey: "metro", color: MODE_COLORS.metro },
  { key: "lightRail", label: "Light Rail", shortLabel: "Rail", countKey: "lightRail", color: MODE_COLORS.light_rail },
  { key: "ferries", label: "Ferries", countKey: "ferries", color: MODE_COLORS.ferry },
  { key: "buses", label: "Buses", countKey: "buses", color: MODE_COLORS.bus },
  { key: "flights", label: "Flights", countKey: "flights", color: "#F4EEE3" },
  { key: "sunsetSpots", label: "Sunset", countKey: "sunset", color: "#FFC56A" },
  { key: "ships", label: "Ships", countKey: "ships", color: "#F3E6CC" },
  { key: "hubs", label: "Hubs", color: "#E8D3B0" },
];

export function formatDockCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(n);
}

export function LayerDock({
  layers,
  counts,
  feedLabel,
  onToggle,
  onShowAll,
  showShips = false,
}: LayerDockProps) {
  const pills = showShips ? PILLS : PILLS.filter((pill) => pill.key !== "ships");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setOverflow({
        left: el.scrollLeft > 2,
        right: max > 2 && el.scrollLeft < max - 6,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="layer-dock pointer-events-auto">
      <button
        type="button"
        className="layer-dock-all"
        onClick={onShowAll}
        aria-label="Show all layers"
      >
        All
      </button>
      <div
        className={`layer-dock-scroll-wrap ${overflow.left ? "is-overflow-left" : ""} ${
          overflow.right ? "is-overflow-right" : ""
        }`}
      >
        <div className="layer-dock-scroll" ref={scrollRef}>
          {pills.map((pill) => {
            const on = layers[pill.key];
            return (
              <button
                key={pill.key}
                type="button"
                className={`layer-dock-pill ${on ? "layer-dock-pill-on" : "layer-dock-pill-off"}`}
                aria-pressed={on}
                title={
                  pill.key === "ships" && !on
                    ? "Harbour ships hidden"
                    : pill.key === "nswTrains"
                      ? "NSW TrainLink regional trains"
                      : pill.key === "lightRail"
                        ? "Light Rail"
                        : pill.label
                }
                onClick={() => onToggle(pill.key)}
                style={
                  on
                    ? {
                        borderColor: `${pill.color}99`,
                        boxShadow: `0 0 0 1px ${pill.color}33, 0 0 14px ${pill.color}22`,
                      }
                    : undefined
                }
              >
                <span
                  className="layer-dock-dot"
                  style={{
                    background: on ? pill.color : "#5c564e",
                    boxShadow: on ? `0 0 8px ${pill.color}` : "none",
                  }}
                  aria-hidden
                />
                <span className="layer-dock-label-full">{pill.label}</span>
                <span className="layer-dock-label-short">
                  {pill.shortLabel ?? pill.label}
                </span>
                {pill.countKey ? (
                  <span className="layer-dock-count">
                    {pill.key === "ships" && !on
                      ? "off"
                      : formatDockCount(counts[pill.countKey])}
                  </span>
                ) : null}
              </button>
            );
          })}
          <span className="layer-dock-end-spacer" aria-hidden />
        </div>
        <span className="layer-dock-fade layer-dock-fade-left" aria-hidden />
        <span className="layer-dock-fade layer-dock-fade-right" aria-hidden />
      </div>
      <span
        className={`layer-dock-scroll-hint ${overflow.right ? "is-visible" : ""}`}
        aria-hidden
      >
        ›
      </span>
      <span className="layer-dock-feed" aria-label={`Feed ${feedLabel}`}>
        <span className="layer-dock-feed-dot" aria-hidden />
        {feedLabel}
      </span>
    </div>
  );
}
