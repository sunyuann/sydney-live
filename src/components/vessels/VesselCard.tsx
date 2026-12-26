"use client";

import type { HarbourVessel } from "@/lib/vessels";
import { displayVesselName, vesselKindLabel } from "@/lib/display/publicLabels";
import { FollowButton } from "@/components/hud/FollowButton";
import { ZoomButton } from "@/components/hud/ZoomButton";

interface VesselCardProps {
  vessel: HarbourVessel | null;
  following?: boolean;
  onFollow?: () => void;
  onZoom?: () => void;
  onClose: () => void;
}

export function VesselCard({
  vessel,
  following = false,
  onFollow,
  onZoom,
  onClose,
}: VesselCardProps) {
  if (!vessel) return null;
  const ageMin = Math.max(0, Math.round(vessel.ageMs / 60_000));
  return (
    <div className="inspector-card pointer-events-auto">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="inspector-kicker">Harbour ship</p>
          <p className="inspector-title">
            {displayVesselName(vessel)}
          </p>
        </div>
        <button type="button" className="inspector-close" onClick={onClose}>
          Close
        </button>
      </div>
      <dl className="inspector-grid">
        <div>
          <dt>Type</dt>
          <dd>{vesselKindLabel(vessel.kind)}</dd>
        </div>
        {vessel.sogKn != null && (
          <div>
            <dt>Speed</dt>
            <dd>{vessel.sogKn.toFixed(1)} knots</dd>
          </div>
        )}
        {vessel.headingDeg != null && (
          <div>
            <dt>Heading</dt>
            <dd>{Math.round(vessel.headingDeg)}°</dd>
          </div>
        )}
        <div>
          <dt>Seen</dt>
          <dd>{ageMin}m ago</dd>
        </div>
      </dl>
      {vessel.destination && (
        <p className="inspector-status">To {vessel.destination}</p>
      )}
      {(onFollow || onZoom) && (
        <div className="inspector-actions">
          {onZoom && <ZoomButton onZoom={onZoom} />}
          {onFollow && <FollowButton active={following} onToggle={onFollow} />}
        </div>
      )}
    </div>
  );
}
