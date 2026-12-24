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
  lines: boolean;
  ships: boolean;
  hubs: boolean;
}

export const DEFAULT_LAYER_VISIBILITY: LayerVisibility = {
  trains: true,
  nswTrains: false,
  metro: true,
  buses: false,
  ferries: true,
  lightRail: true,
  flights: true,
  sunsetSpots: false,
  weatherMood: true,
  lines: false,
  ships: false,
  hubs: false,
};

type FeedPill = "Live" | "Demo" | "Needs key";

interface LayerPanelProps {
  layers: LayerVisibility;
  onToggle: (key: keyof LayerVisibility) => void;
  transitMode: TransitSnapshot["mode"];
  transitKeyed: boolean;
  flightsSource: FlightSnapshot["source"];
  flightCount: number;
  weatherSource: WeatherSnapshot["source"] | null;
  marine: MarineSnapshot | null;
}

function transitPill(mode: TransitSnapshot["mode"], keyed: boolean): FeedPill {
  if (!keyed) return "Demo";
  if (mode === "live" || mode === "mixed") return "Live";
  return "Demo";
}

function flightsPill(source: FlightSnapshot["source"]): FeedPill {
  if (source === "live") return "Live";
  return "Demo";
}

function weatherPill(source: WeatherSnapshot["source"] | null): FeedPill {
  if (source === "live") return "Live";
  return "Demo";
}

function pillClass(pill: FeedPill): string {
  if (pill === "Live") return "feed-pill feed-pill-live";
  if (pill === "Needs key") return "feed-pill feed-pill-key";
  return "feed-pill feed-pill-demo";
}

export function LayerPanel({
  layers,
  onToggle,
  transitMode,
  transitKeyed,
  flightsSource,
  flightCount,
  weatherSource,
  marine,
}: LayerPanelProps) {
  const bondi = marine?.sites.find((s) => s.id === "bondi");
  const harbour = marine?.sites.find((s) => s.id === "harbour");

  return (
    <div className="glass-panel pointer-events-auto w-full max-w-sm px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">Layers</span>
        <span className={pillClass(transitPill(transitMode, transitKeyed))}>
          Transit · {transitPill(transitMode, transitKeyed)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onToggle("weatherMood")}
          className={`transit-chip ${layers.weatherMood ? "transit-chip-on" : "transit-chip-off"}`}
          aria-pressed={layers.weatherMood}
        >
          Weather Mood
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className={pillClass(flightsPill(flightsSource))}>
          Flights · {flightCount} · {flightsPill(flightsSource)}
        </span>
        <span className={pillClass(weatherPill(weatherSource))}>
          Weather · {weatherPill(weatherSource)}
        </span>
        <span
          className={pillClass(
            marine?.source === "live" ? "Live" : "Demo",
          )}
        >
          Marine · {marine?.source === "live" ? "Live" : "Demo"}
        </span>
      </div>

      {(bondi || harbour) && (
        <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.62rem] leading-relaxed tabular-nums text-[var(--text-muted)]">
          {bondi
            ? `Bondi swell ${bondi.swellHeightM.toFixed(1)} m / ${bondi.swellPeriodS.toFixed(0)} s · sea ${bondi.seaTempC.toFixed(1)}°`
            : ""}
          {bondi && harbour ? " · " : ""}
          {harbour
            ? `Harbour chop ${harbour.waveHeightM.toFixed(1)} m · ${harbour.seaTempC.toFixed(1)}°`
            : ""}
        </p>
      )}
    </div>
  );
}
