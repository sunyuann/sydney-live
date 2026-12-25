"use client";

import type { HarbourVessel } from "@/lib/vessels";
import { FollowButton } from "@/components/hud/FollowButton";

interface VesselCardProps {
  vessel: HarbourVessel | null;
  following?: boolean;
  onFollow?: () => void;
  onClose: () => void;
}

export function VesselCard({
  vessel,
  following = false,
  onFollow,
  onClose,
}: VesselCardProps) {
  if (!vessel) return null;
  const ageMin = Math.max(0, Math.round(vessel.ageMs / 60_000));
  return (
    <div className="inspector-card pointer-events-auto">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="inspector-kicker">Harbour ship</p>
          <p className="inspector-title">{vessel.name ?? `MMSI ${vessel.mmsi}`}</p>
        </div>
        <button type="button" className="inspector-close" onClick={onClose}>
          Close
        </button>
      </div>
      <dl className="inspector-grid">
        <div>
          <dt>Type</dt>
          <dd>{vessel.kind}</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>{vessel.sogKn != null ? `${vessel.sogKn.toFixed(1)} kn` : "—"}</dd>
        </div>
        <div>
          <dt>Heading</dt>
          <dd>{vessel.headingDeg != null ? `${Math.round(vessel.headingDeg)}°` : "—"}</dd>
        </div>
        <div>
          <dt>Seen</dt>
          <dd>{ageMin}m ago</dd>
        </div>
      </dl>
      {vessel.destination && (
        <p className="inspector-status">Dest {vessel.destination}</p>
      )}
      {onFollow && (
        <div className="inspector-actions">
          <FollowButton active={following} onToggle={onFollow} />
        </div>
      )}
    </div>
  );
}
