"use client";

import { formatDelay, lineColorForRoute, MODE_LABELS } from "@/lib/transit/colors";
import { cleanDestination, displayRouteName } from "@/lib/transit/labels";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { Aircraft } from "@/lib/flights";
import { flightPhase, verticalTrend } from "@/lib/flights";
import { FollowButton } from "@/components/hud/FollowButton";
import { ZoomButton } from "@/components/hud/ZoomButton";

interface InspectorCardProps {
  vehicle: GlideVehicle | null;
  aircraft: Aircraft | null;
  feedLabel: string;
  following?: boolean;
  onFollow?: () => void;
  onZoom?: () => void;
  onClose: () => void;
}

export function InspectorCard({
  vehicle,
  aircraft,
  feedLabel,
  following = false,
  onFollow,
  onZoom,
  onClose,
}: InspectorCardProps) {
  if (!vehicle && !aircraft) return null;

  if (aircraft) {
    const altFt = Math.round(aircraft.altitudeM / 0.3048);
    const phase = flightPhase(aircraft);
    const trend = verticalTrend(aircraft);
    return (
      <div className="inspector-card pointer-events-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inspector-kicker">Flight</p>
            <p className="inspector-title">{aircraft.callsign}</p>
          </div>
          <button type="button" className="inspector-close" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="inspector-meta">
          {aircraft.type}
          {aircraft.registration !== "—" ? ` · ${aircraft.registration}` : ""}
        </p>
        <dl className="inspector-grid">
          <div>
            <dt>Altitude</dt>
            <dd>{aircraft.onGround ? "Ground" : `${altFt.toLocaleString()} ft`}</dd>
          </div>
          <div>
            <dt>Speed</dt>
            <dd title="Knots">
              {aircraft.speedKt != null ? `${aircraft.speedKt} knots` : "—"}
            </dd>
          </div>
          <div>
            <dt>Heading</dt>
            <dd>
              {aircraft.headingDeg != null
                ? `${Math.round(aircraft.headingDeg)}°`
                : "—"}
            </dd>
          </div>
          <div>
            <dt>Phase</dt>
            <dd>
              {phase} · {trend}
            </dd>
          </div>
        </dl>
        <div className="inspector-actions">
          {onZoom && <ZoomButton onZoom={onZoom} />}
          {onFollow && <FollowButton active={following} onToggle={onFollow} />}
        </div>
        <p className="inspector-status">{feedLabel}</p>
      </div>
    );
  }

  const color = lineColorForRoute(vehicle!.route, vehicle!.mode);
  return (
    <div className="inspector-card pointer-events-auto">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ background: color }}
            aria-hidden
          />
          <div>
            <p className="inspector-kicker">{MODE_LABELS[vehicle!.mode]}</p>
            <p className="inspector-title">
              {displayRouteName(vehicle!.route, vehicle!.mode)}
            </p>
          </div>
        </div>
        <button type="button" className="inspector-close" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="inspector-meta">
        {cleanDestination(vehicle!.destination, vehicle!.route, vehicle!.mode)}
      </p>
      <dl className="inspector-grid">
        <div>
          <dt>Heading</dt>
          <dd>
            {vehicle!.displayBearing != null
              ? `${Math.round(vehicle!.displayBearing)}°`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>
            {vehicle!.speedKmh != null ? `${vehicle!.speedKmh} km/h` : "—"}
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{feedLabel}</dd>
        </div>
        {vehicle!.mode !== "bus" && (
          <div>
            <dt>Delay</dt>
            <dd>{formatDelay(vehicle!.delaySec)}</dd>
          </div>
        )}
        {vehicle!.nextStopEtaMin != null && (
          <div>
            <dt>Next stop</dt>
            <dd>
              {vehicle!.nextStopName || vehicle!.nextStopId || "Upcoming"}
              {` · ${vehicle!.nextStopEtaMin} min`}
            </dd>
          </div>
        )}
      </dl>
      {(onFollow || onZoom) && (
        <div className="inspector-actions">
          {onZoom && <ZoomButton onZoom={onZoom} />}
          {onFollow && <FollowButton active={following} onToggle={onFollow} />}
        </div>
      )}
    </div>
  );
}
