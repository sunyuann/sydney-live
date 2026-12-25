"use client";

import { followButtonLabel } from "@/lib/followCamera";

interface FollowButtonProps {
  active: boolean;
  onToggle: () => void;
}

export function FollowButton({ active, onToggle }: FollowButtonProps) {
  return (
    <button
      type="button"
      className={`follow-btn ${active ? "follow-btn-on" : ""}`}
      aria-pressed={active}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      {followButtonLabel(active)}
    </button>
  );
}
