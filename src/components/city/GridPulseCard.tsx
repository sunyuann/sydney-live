"use client";

import type { GridSnapshot } from "@/lib/grid/types";
import type { FuelMixBucket } from "@/lib/grid/fuel";
import { formatFuelMw, fuelBarWidthPct } from "@/lib/grid/clamp";

const FUEL_COLOR: Record<string, string> = {
  coal: "#8a7560",
  wind: "#7eaea0",
  solar: "#d4b48a",
  hydro: "#6f8eaa",
  gas: "#c4a070",
  battery: "#b9a0c8",
  other: "#6e675e",
};

function formatMw(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  return `${Math.round(value).toLocaleString("en-AU")} MW`;
}

function priceTone(rrp: number | null): string {
  if (rrp == null) return "text-[var(--text-muted)]";
  if (rrp < 0) return "text-[#8ee0bc]";
  if (rrp >= 300) return "text-[#e8a070]";
  return "text-[var(--text-primary)]";
}

function barBuckets(buckets: FuelMixBucket[]): FuelMixBucket[] {
  return buckets.filter((bucket) =>
    bucket.id === "battery" ? bucket.mw > 0.5 : bucket.mw > 0.5,
  );
}

export function GridPulseCard({ grid }: { grid: GridSnapshot | null }) {
  if (!grid) {
    return (
      <div className="grid-pulse">
        <p className="hud-kicker">NSW Grid Pulse</p>
        <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
          Waiting for AEMO…
        </p>
      </div>
    );
  }

  if (grid.source !== "live" || grid.demandMw == null) {
    return (
      <div className="grid-pulse">
        <div className="flex items-center justify-between gap-2">
          <p className="hud-kicker">NSW Grid Pulse</p>
          <span className="grid-pulse-credit">Data © AEMO</span>
        </div>
        <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
          {grid.reason ?? "Grid feed unavailable"}
        </p>
      </div>
    );
  }

  const mix = grid.fuelMix;
  const slices = mix ? barBuckets(mix.buckets) : [];
  const battery = mix?.buckets.find((bucket) => bucket.id === "battery");
  const charging = (battery?.mw ?? 0) < -0.5;

  return (
    <div className="grid-pulse">
      <div className="flex items-center justify-between gap-2">
        <p className="hud-kicker">NSW Grid Pulse</p>
        <span className="grid-pulse-credit">
          {grid.settlementLabel ?? "AEMO"}
          {grid.stale ? " · stale" : ""}
        </span>
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        <div>
          <p className="font-[family-name:var(--font-display)] text-[1.05rem] leading-none">
            {Math.round(grid.demandMw).toLocaleString("en-AU")}
            <span className="ml-0.5 text-[0.62rem] text-[var(--text-muted)]">MW</span>
          </p>
          <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[0.52rem] uppercase tracking-wider text-[var(--text-muted)]">
            Demand
          </p>
        </div>
        <div>
          <p className={`font-[family-name:var(--font-display)] text-[1.05rem] leading-none ${priceTone(grid.rrp)}`}>
            {grid.rrp == null ? "n/a" : grid.rrp.toFixed(0)}
            <span className="ml-0.5 text-[0.62rem] text-[var(--text-muted)]">$/MWh</span>
          </p>
          <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[0.52rem] uppercase tracking-wider text-[var(--text-muted)]">
            <span title="Wholesale spot price in dollars per megawatt hour">Price</span>
          </p>
        </div>
        <div>
          <p className="font-[family-name:var(--font-display)] text-[1.05rem] leading-none">
            {grid.interchangeMw == null
              ? "n/a"
              : Math.round(grid.interchangeMw).toLocaleString("en-AU")}
            <span className="ml-0.5 text-[0.62rem] text-[var(--text-muted)]">MW</span>
          </p>
          <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[0.52rem] uppercase tracking-wider text-[var(--text-muted)]">
            {grid.interchange === "import"
              ? "Import"
              : grid.interchange === "export"
                ? "Export"
                : "Interchange"}
          </p>
        </div>
      </div>
      {mix && slices.length > 0 && (
        <>
          <div className="fuel-mix-bar mt-2" aria-hidden>
            {slices.map((bucket) => (
              <span
                key={bucket.id}
                style={{
                  width: `${fuelBarWidthPct(bucket.share)}%`,
                  background: FUEL_COLOR[bucket.id],
                }}
              />
            ))}
          </div>
          <div className="fuel-mix-legend mt-1.5">
            {mix.buckets
              .filter((bucket) => bucket.id !== "other" || Math.abs(bucket.mw) >= 1)
              .map((bucket) => {
                const label =
                  bucket.id === "battery"
                    ? charging
                      ? "Charge"
                      : "Battery"
                    : bucket.label;
                const mw =
                  bucket.id === "battery" && charging
                    ? `−${formatFuelMw(Math.abs(bucket.mw))}`
                    : formatFuelMw(bucket.mw, bucket.id === "battery");
                return (
                  <span key={bucket.id}>
                    <i style={{ background: FUEL_COLOR[bucket.id] }} />
                    {label} {mw}
                  </span>
                );
              })}
          </div>
        </>
      )}
      <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.5rem] text-[var(--text-muted)]">
        {formatMw(grid.demandMw)} demand
        {mix?.source === "dispatchis" ? " · summary mix" : mix?.source === "scada" ? " · live output" : ""}
        {" · "}
        Data © AEMO
      </p>
    </div>
  );
}
