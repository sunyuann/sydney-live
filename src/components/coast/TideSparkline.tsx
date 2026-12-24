"use client";

import type { MarineHourPoint } from "@/lib/marine/types";
import type { TideSnapshot } from "@/lib/tides/getTides";

export function TideSparkline({
  hourly,
  tides,
}: {
  hourly?: MarineHourPoint[];
  tides: TideSnapshot | null;
}) {
  const points = (hourly ?? [])
    .map((point) => point.seaLevelMslM)
    .filter((value): value is number => value != null);
  const sst =
    hourly?.find((point) => point.seaSurfaceTempC != null)?.seaSurfaceTempC ??
    null;
  const today = tides?.source === "live" ? tides.days[0] : null;
  const tomorrow = tides?.source === "live" ? tides.days[1] : null;

  let path = "";
  if (points.length >= 2) {
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = Math.max(0.05, max - min);
    path = points
      .map((value, i) => {
        const x = (i / (points.length - 1)) * 120;
        const y = 22 - ((value - min) / span) * 18;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  return (
    <div className="mt-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="hud-kicker">Harbour tide</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.6rem] text-[var(--text-muted)]">
            {sst != null ? `Water ${sst.toFixed(1)}° · modelled` : "Water —"}
          </p>
        </div>
        {path ? (
          <svg width="120" height="24" viewBox="0 0 120 24" aria-hidden>
            <path d={path} fill="none" stroke="rgba(201,163,106,0.7)" strokeWidth="1.2" />
          </svg>
        ) : null}
      </div>
      {today && (
        <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.58rem] leading-relaxed text-[var(--text-muted)]">
          Fort Denison today · {today.summary}
        </p>
      )}
      {tomorrow && (
        <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.56rem] leading-relaxed text-[var(--text-muted)]">
          Tomorrow · {tomorrow.summary}
        </p>
      )}
      {!today && (
        <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.56rem] text-[var(--text-muted)]">
          Tide curve from Open-Meteo marine model (~8 km), estimated.
        </p>
      )}
    </div>
  );
}
