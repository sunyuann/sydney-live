"use client";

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
      aria-label={
        active
          ? "Exit ambient mode. Press Escape to leave."
          : "Enter ambient mode. Press Escape to leave."
      }
      title={active ? "Ambient on · Esc to exit" : "Ambient · Esc to exit"}
      onClick={onToggle}
    >
      <span className="ambient-toggle-mark" aria-hidden>
        ◌
      </span>
      <span className="ambient-toggle-label">Ambient</span>
    </button>
  );
}
