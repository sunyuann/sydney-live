"use client";

import { AmbientToggle } from "@/components/hud/AmbientToggle";
import { CopyViewLink } from "@/components/hud/CopyViewLink";

interface ViewToggleProps {
  view: "2d" | "3d";
  cesiumReady: boolean;
  onChange: (view: "2d" | "3d") => void;
  ambient?: boolean;
  onToggleAmbient?: () => void;
  viewHref?: string;
}

export function ViewToggle({
  view,
  cesiumReady,
  onChange,
  ambient = false,
  onToggleAmbient,
  viewHref,
}: ViewToggleProps) {
  return (
    <div className="pointer-events-auto">
      <div className="glass-panel flex items-center gap-1 p-1">
        <button
          type="button"
          className={`view-toggle-btn ${view === "2d" ? "view-toggle-btn-on" : ""}`}
          aria-pressed={view === "2d"}
          onClick={() => onChange("2d")}
        >
          2D
        </button>
        <button
          type="button"
          className={`view-toggle-btn ${view === "3d" ? "view-toggle-btn-on" : ""}`}
          aria-pressed={view === "3d"}
          title={
            cesiumReady
              ? "Photoreal 3D"
              : "Live 3D photoreal lights up with a free Cesium ion token"
          }
          onClick={() => onChange("3d")}
        >
          3D
        </button>
        {onToggleAmbient && (
          <AmbientToggle active={ambient} onToggle={onToggleAmbient} />
        )}
        {viewHref && <CopyViewLink href={viewHref} compact />}
      </div>
    </div>
  );
}
