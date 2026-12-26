"use client";

interface TimelapseChipProps {
  open: boolean;
  onToggle: () => void;
}

export function TimelapseChip({ open, onToggle }: TimelapseChipProps) {
  return (
    <button
      type="button"
      className={`timelapse-chip pointer-events-auto ${open ? "timelapse-chip-on" : ""}`}
      aria-pressed={open}
      aria-label={
        open
          ? "Hide the 24-hour sky timelapse"
          : "Open the 24-hour sky timelapse"
      }
      title="24-hour sky scrubber and timelapse. Play, pause, loop, and 1×–2× speed."
      onClick={onToggle}
    >
      Timelapse
    </button>
  );
}
