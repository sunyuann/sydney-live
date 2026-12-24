"use client";

import { CAMERA_PRESETS, type CameraPreset } from "@/lib/cameraPresets";

interface CameraBarProps {
  activeId: string | null;
  onSelect: (preset: CameraPreset) => void;
}

export function CameraBar({ activeId, onSelect }: CameraBarProps) {
  return (
    <div className="camera-bar pointer-events-auto" role="toolbar" aria-label="Camera viewpoints">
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
  );
}
