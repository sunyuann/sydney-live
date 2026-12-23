"use client";

import type { FlightSnapshot } from "@/lib/flights";
import type { MarineSnapshot } from "@/lib/marine";
import type { TransitSnapshot } from "@/lib/transit";
import type { WeatherSnapshot } from "@/lib/weather";

export interface LayerVisibility {
  trains: boolean;
  nswTrains: boolean;
  metro: boolean;
  buses: boolean;
  ferries: boolean;
  lightRail: boolean;
  flights: boolean;
  sunsetSpots: boolean;
  weatherMood: boolean;
}

export const DEFAULT_LAYER_VISIBILITY: LayerVisibility = {
  trains: true,
  nswTrains: true,
  metro: true,
  buses: true,
  ferries: true,
  lightRail: true,
  flights: true,
  sunsetSpots: true,
  weatherMood: true,
};

type FeedPill = "Live" | "Demo fallback" | "Needs key";

interface LayerPanelProps {
  layers: LayerVisibility;
  onToggle: (key: keyof LayerVisibility) => void;
  transitMode: TransitSnapshot["mode"];
  transitKeyed: boolean;
  flightsSource: FlightSnapshot["source"];
  weatherSource: WeatherSnapshot["source"] | null;
  marine: MarineSnapshot | null;
}

function transitPill(mode: TransitSnapshot["mode"], keyed: boolean): FeedPill {
  if (!keyed) return "Needs key";
  if (mode === "live" || mode === "mixed") return "Live";
  return "Demo fallback";
}

function flightsPill(source: FlightSnapshot["source"]): FeedPill {
  if (source === "live") return "Live";
  return "Demo fallback";
}

function weatherPill(source: WeatherSnapshot["source"] | null): FeedPill {
  if (source === "live") return "Live";
  return "Demo fallback";
}

function pillClass(pill: FeedPill): string {
  if (pill === "Live") return "feed-pill feed-pill-live";
  if (pill === "Needs key") return "feed-pill feed-pill-key";
  return "feed-pill feed-pill-demo";
}

const LAYER_ROWS: { key: keyof LayerVisibility; label: string }[] = [
  { key: "trains", label: "Trains" },
  { key: "nswTrains", label: "NSW Trains" },
  { key: "metro", label: "Metro" },
  { key: "buses", label: "Buses" },
  { key: "ferries", label: "Ferries" },
  { key: "lightRail", label: "Light Rail" },
  { key: "flights", label: "Flights" },
  { key: "sunsetSpots", label: "Sunset Spots" },
  { key: "weatherMood", label: "Weather Mood" },
];

export function LayerPanel({
  layers,
  onToggle,
  transitMode,
  transitKeyed,
  flightsSource,
  weatherSource,
  marine,
}: LayerPanelProps) {
  const bondi = marine?.sites.find((s) => s.id === "bondi");
  const harbour = marine?.sites.find((s) => s.id === "harbour");

  return (
    <div className="glass-panel pointer-events-auto w-full max-w-sm px-4 py-3 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Layers
        </span>
        <span className={pillClass(transitPill(transitMode, transitKeyed))}>
          Transit · {transitPill(transitMode, transitKeyed)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {LAYER_ROWS.map((row) => {
          const on = layers[row.key];
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => onToggle(row.key)}
              className={`transit-chip ${on ? "transit-chip-on" : "transit-chip-off"}`}
              aria-pressed={on}
            >
              {row.label}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <span className={pillClass(flightsPill(flightsSource))}>
          Flights · {flightsPill(flightsSource)}
        </span>
        <span className={pillClass(weatherPill(weatherSource))}>
          Weather · {weatherPill(weatherSource)}
        </span>
        <span className={pillClass(marine?.source === "live" ? "Live" : "Demo fallback")}>
          Marine · {marine?.source === "live" ? "Live" : "Demo fallback"}
        </span>
      </div>

      {(bondi || harbour) && (
        <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.65rem] leading-relaxed tabular-nums text-[var(--text-muted)]">
          {bondi
            ? `Bondi swell ${bondi.swellHeightM.toFixed(1)} m / ${bondi.swellPeriodS.toFixed(0)} s · sea ${bondi.seaTempC.toFixed(1)}°`
            : ""}
          {bondi && harbour ? " · " : ""}
          {harbour
            ? `Harbour ${harbour.waveHeightM.toFixed(1)} m · ${harbour.seaTempC.toFixed(1)}°`
            : ""}
        </p>
      )}
    </div>
  );
}
