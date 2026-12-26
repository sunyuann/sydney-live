"use client";

import type { StationObservation } from "@/lib/stations/parse";
import type { StationsSnapshot } from "@/lib/stations/getStations";

function GustSparkline({ station }: { station: StationObservation }) {
  const points = station.gustTrend;
  if (points.length < 3) return null;
  const values = points.map((point) => point.gustKmh);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(4, max - min);
  const path = points
    .map((point, i) => {
      const x = (i / (points.length - 1)) * 52;
      const y = 12 - ((point.gustKmh - min) / span) * 10;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width="52" height="14" viewBox="0 0 52 14" aria-hidden className="bom-spark">
      <path d={path} fill="none" stroke="rgba(201,163,106,0.75)" strokeWidth="1.1" />
    </svg>
  );
}

export function BomStationsReadout({
  stations,
}: {
  stations: StationsSnapshot | null;
}) {
  const rows = stations?.stations ?? [];
  return (
    <div className="bom-stations mt-2">
      <div className="flex items-center justify-between gap-2">
        <p className="hud-kicker">BoM Wind & Gusts</p>
        <span className="grid-pulse-credit">
          {stations?.stale ? "stale · " : ""}
          Data © BoM
        </span>
      </div>
      {(!stations || stations.source !== "live") && (
        <p className="mt-1 font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
          {stations?.reason ?? "Station observations unavailable"}
        </p>
      )}
      {rows.map((station) => (
        <div key={station.wmo} className="bom-station-row">
          <div className="min-w-0">
            <p className="truncate text-[0.68rem]">{station.shortName}</p>
            <p className="font-[family-name:var(--font-mono)] text-[0.54rem] text-[var(--text-muted)]">
              {station.source === "live"
                ? [
                    station.airTempC != null ? `${station.airTempC.toFixed(1)}°` : null,
                    station.windSpdKmh != null
                      ? `${station.windDir ?? ""} ${Math.round(station.windSpdKmh)} km/h`.trim()
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Observation pending"
                : (station.reason ?? "Unavailable")}
            </p>
          </div>
          <div className="bom-station-gust">
            {station.source === "live" ? (
              <>
                <p className="bom-gust-peak">
                  {station.gustKmh != null ? Math.round(station.gustKmh) : "No gust"}
                  {station.gustKmh != null ? <span>km/h gust</span> : null}
                </p>
                <p className="font-[family-name:var(--font-mono)] text-[0.5rem] text-[var(--text-muted)]">
                  {[
                    station.rainTraceMm != null
                      ? `Rain ${station.rainTraceMm.toFixed(1)} mm`
                      : null,
                    station.pressureHpa != null
                      ? `${Math.round(station.pressureHpa)} hPa`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No rain or pressure reading"}
                </p>
              </>
            ) : (
              <p className="font-[family-name:var(--font-mono)] text-[0.54rem] text-[var(--text-muted)]">
                Unavailable
              </p>
            )}
            <GustSparkline station={station} />
          </div>
        </div>
      ))}
    </div>
  );
}
