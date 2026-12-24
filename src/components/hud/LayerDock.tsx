"use client";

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
}

interface LayerDockProps {
  layers: LayerVisibility;
  counts: LayerDockCounts;
  feedLabel: string;
  onToggle: (key: keyof LayerVisibility) => void;
  onShowAll: () => void;
}

const PILLS: {
  key: keyof LayerVisibility;
  label: string;
  countKey?: keyof LayerDockCounts;
  color: string;
}[] = [
  { key: "lines", label: "Lines", color: "#E8D3B0" },
  { key: "trains", label: "Trains", countKey: "trains", color: MODE_COLORS.train },
  { key: "nswTrains", label: "NSW", countKey: "nswTrains", color: MODE_COLORS.nsw_train },
  { key: "metro", label: "Metro", countKey: "metro", color: MODE_COLORS.metro },
  { key: "lightRail", label: "Light Rail", countKey: "lightRail", color: MODE_COLORS.light_rail },
  { key: "ferries", label: "Ferries", countKey: "ferries", color: MODE_COLORS.ferry },
  { key: "buses", label: "Buses", countKey: "buses", color: MODE_COLORS.bus },
  { key: "flights", label: "Flights", countKey: "flights", color: "#F4EEE3" },
  { key: "sunsetSpots", label: "Sunset", countKey: "sunset", color: "#FFC56A" },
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
}: LayerDockProps) {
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
      <div className="layer-dock-scroll-wrap">
        <div className="layer-dock-scroll">
          {PILLS.map((pill) => {
            const on = layers[pill.key];
            return (
              <button
                key={pill.key}
                type="button"
                className={`layer-dock-pill ${on ? "layer-dock-pill-on" : "layer-dock-pill-off"}`}
                aria-pressed={on}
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
                <span>{pill.label}</span>
                {pill.countKey ? (
                  <span className="layer-dock-count">{formatDockCount(counts[pill.countKey])}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <span className="layer-dock-fade" aria-hidden />
        <span className="layer-dock-scroll-hint" aria-hidden>
          ›
        </span>
      </div>
      <span className="layer-dock-feed" aria-label={`Feed ${feedLabel}`}>
        <span className="layer-dock-feed-dot" aria-hidden />
        {feedLabel}
      </span>
    </div>
  );
}
