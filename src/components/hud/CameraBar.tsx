"use client";

import { CAMERA_PRESETS, type CameraPreset } from "@/lib/cameraPresets";
import type { RunwayInference } from "@/lib/flights/runways";
import { RunwayReadout } from "@/components/hud/RunwayReadout";

interface CameraBarProps {
  activeId: string | null;
  onSelect: (preset: CameraPreset) => void;
  runway?: RunwayInference | null;
}

export function CameraBar({ activeId, onSelect, runway = null }: CameraBarProps) {
  return (
    <div className="camera-bar-wrap pointer-events-auto">
      <div className="camera-bar" role="toolbar" aria-label="Camera viewpoints">
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`camera-pill ${activeId === preset.id ? "camera-pill-on" : ""}`}
            aria-pressed={activeId === preset.id}
            onClick={() => onSelect(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      {activeId === "airport" && runway && (
        <RunwayReadout inference={runway} compact />
      )}
    </div>
  );
}
