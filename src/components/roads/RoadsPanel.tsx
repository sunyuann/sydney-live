"use client";

import type { TrafficCamera, TrafficHazard, TrafficSnapshot } from "@/lib/traffic/types";
import { formatRefreshClock } from "@/lib/format/clock";
import { ZoomButton } from "@/components/hud/ZoomButton";

interface RoadsPanelProps {
  traffic: TrafficSnapshot | null;
  loading: boolean;
  camera: TrafficCamera | null;
  hazard: TrafficHazard | null;
  onClose: () => void;
  onZoomCamera?: () => void;
  onZoomHazard?: () => void;
}

export function RoadsPanel({
  traffic,
  loading,
  camera,
  hazard,
  onClose,
  onZoomCamera,
  onZoomHazard,
}: RoadsPanelProps) {
  const stillsAvailable = traffic?.stillsAvailable === true;
  const still =
    camera && stillsAvailable
      ? `/api/traffic/still?id=${encodeURIComponent(camera.id)}&t=${traffic?.updatedAt ?? 0}`
      : null;

  return (
    <div className="glass-panel pointer-events-auto w-full px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="hud-kicker">Roads</span>
        <span className="font-[family-name:var(--font-mono)] text-[0.6rem] uppercase tracking-wider text-[var(--text-muted)]">
          {loading && !traffic
            ? "…"
            : traffic?.source === "live"
              ? "Live Traffic"
              : traffic?.keyed
                ? "Unavailable"
                : "Needs key"}
        </span>
      </div>
      {traffic?.reason && traffic.source !== "live" && (
        <p className="mt-2 text-[0.7rem] leading-snug text-[var(--text-muted)]">
          {traffic.reason}
        </p>
      )}
      {traffic?.source === "live" && (
        <p className="mt-2 font-[family-name:var(--font-mono)] text-[0.62rem] text-[var(--text-muted)]">
          {traffic.cameras.length} cameras · {traffic.hazards.length} hazards
        </p>
      )}
      {camera && (
        <div className="mt-2.5 border-t border-[rgba(232,211,176,0.12)] pt-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-[family-name:var(--font-display)] text-[1rem]">{camera.title}</p>
              <p className="mt-0.5 text-[0.7rem] text-[var(--text-muted)]">
                {camera.view || camera.region}
                {camera.direction ? ` · ${camera.direction}` : ""}
              </p>
            </div>
            <button type="button" className="catch-panel-close" onClick={onClose} aria-label="Close camera">
              ×
            </button>
          </div>
          {still ? (
            // Camera stills are proxied; hide the image if the JPEG fails.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={still}
              alt={camera.title}
              className="mt-2 h-28 w-full rounded-lg object-cover"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <p className="mt-2 text-[0.7rem] leading-snug text-[var(--text-muted)]">
              Live still unavailable from TfNSW
              {camera.pageUrl ? (
                <>
                  {" · "}
                  <a
                    href={camera.pageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-[rgba(232,211,176,0.35)] underline-offset-2"
                  >
                    Live Traffic NSW
                  </a>
                </>
              ) : null}
            </p>
          )}
          <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[0.58rem] text-[var(--text-muted)]">
            {traffic ? `Refreshed ${formatRefreshClock(traffic.updatedAt)}` : "Refresh time unavailable"}
          </p>
          {onZoomCamera && (
            <div className="inspector-actions">
              <ZoomButton onZoom={onZoomCamera} />
            </div>
          )}
        </div>
      )}
      {hazard && (
        <div className="mt-2.5 border-t border-[rgba(232,211,176,0.12)] pt-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-[family-name:var(--font-display)] text-[1rem]">{hazard.headline}</p>
            <button type="button" className="catch-panel-close" onClick={onClose} aria-label="Close hazard">
              ×
            </button>
          </div>
          <p className="mt-1 text-[0.7rem] leading-snug text-[var(--text-muted)]">{hazard.advice}</p>
          {onZoomHazard && (
            <div className="inspector-actions">
              <ZoomButton onZoom={onZoomHazard} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
