"use client";

import { useEffect, useState } from "react";
import { formatDelay, lineColorForRoute, MODE_LABELS } from "@/lib/transit/colors";
import { cleanDestination, displayRouteName } from "@/lib/transit/labels";
import { humanStopLabel } from "@/lib/transit/stopNames";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { Aircraft } from "@/lib/flights";
import { flightPhase, verticalTrend } from "@/lib/flights";
import {
  displayAircraftRegistration,
  displayAircraftType,
  displayCallsign,
} from "@/lib/display/publicLabels";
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

function useResolvedStopName(
  name: string | null | undefined,
  stopId: string | null | undefined,
): string | null {
  const local = humanStopLabel(name, stopId);
  const [remote, setRemote] = useState<{ id: string; name: string | null } | null>(
    null,
  );

  useEffect(() => {
    if (local || !stopId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/transit/stop-name?id=${encodeURIComponent(stopId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { name?: string | null };
        const next = humanStopLabel(data.name, stopId);
        if (!cancelled) setRemote({ id: stopId, name: next });
      } catch {
        /* omit the row rather than showing a raw stop ID */
      }
    };
    const kick = window.setTimeout(() => void load(), 0);
    return () => {
      cancelled = true;
      window.clearTimeout(kick);
    };
  }, [local, stopId]);

  if (local) return local;
  if (remote && remote.id === stopId) return remote.name;
  return null;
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
  const nextStopName = useResolvedStopName(
    vehicle?.nextStopName,
    vehicle?.nextStopId,
  );

  if (!vehicle && !aircraft) return null;

  if (aircraft) {
    const altFt = Math.round(aircraft.altitudeM / 0.3048);
    const phase = flightPhase(aircraft);
    const trend = verticalTrend(aircraft);
    const type = displayAircraftType(aircraft.type);
    const registration = displayAircraftRegistration(aircraft.registration);
    return (
      <div className="inspector-card pointer-events-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inspector-kicker">Flight</p>
            <p className="inspector-title">{displayCallsign(aircraft)}</p>
          </div>
          <button type="button" className="inspector-close" onClick={onClose}>
            Close
          </button>
        </div>
        {(type || registration) && (
          <p className="inspector-meta">
            {[type, registration].filter(Boolean).join(" · ")}
          </p>
        )}
        <dl className="inspector-grid">
          <div>
            <dt>Altitude</dt>
            <dd>{aircraft.onGround ? "On ground" : `${altFt.toLocaleString()} ft`}</dd>
          </div>
          {aircraft.speedKt != null && (
            <div>
              <dt>Speed</dt>
              <dd>{aircraft.speedKt} knots</dd>
            </div>
          )}
          {aircraft.headingDeg != null && (
            <div>
              <dt>Heading</dt>
              <dd>{Math.round(aircraft.headingDeg)}°</dd>
            </div>
          )}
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
        {vehicle!.displayBearing != null && (
          <div>
            <dt>Heading</dt>
            <dd>{Math.round(vehicle!.displayBearing)}°</dd>
          </div>
        )}
        {vehicle!.speedKmh != null && (
          <div>
            <dt>Speed</dt>
            <dd>{vehicle!.speedKmh} km/h</dd>
          </div>
        )}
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
        {nextStopName && vehicle!.nextStopEtaMin != null && (
          <div>
            <dt>Next stop</dt>
            <dd>
              {nextStopName}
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
