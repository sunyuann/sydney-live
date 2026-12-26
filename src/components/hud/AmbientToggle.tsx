"use client";

import { AMBIENT_TOOLTIP, AMBIENT_TOOLTIP_ON } from "@/lib/ambient";

interface AmbientToggleProps {
  active: boolean;
  onToggle: () => void;
}

export function AmbientToggle({ active, onToggle }: AmbientToggleProps) {
  return (
    <button
      type="button"
      className={`ambient-toggle ${active ? "ambient-toggle-on" : ""}`}
      aria-pressed={active}
      aria-label={active ? AMBIENT_TOOLTIP_ON : AMBIENT_TOOLTIP}
      title={active ? AMBIENT_TOOLTIP_ON : AMBIENT_TOOLTIP}
      onClick={onToggle}
    >
      <span className="ambient-toggle-mark" aria-hidden>
        ◌
      </span>
      <span className="ambient-toggle-label">Ambient</span>
    </button>
  );
}
