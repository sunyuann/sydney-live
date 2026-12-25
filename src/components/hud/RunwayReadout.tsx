"use client";

import type { RunwayInference } from "@/lib/flights/runways";

interface RunwayReadoutProps {
  inference: RunwayInference | null;
  compact?: boolean;
}

export function RunwayReadout({ inference, compact = false }: RunwayReadoutProps) {
  if (!inference) return null;
  return (
    <div
      className={`runway-readout ${compact ? "runway-readout-compact" : ""}`}
      role="status"
    >
      <p className="runway-readout-label">{inference.label}</p>
      <p className="runway-readout-note">{inference.note}</p>
    </div>
  );
}
