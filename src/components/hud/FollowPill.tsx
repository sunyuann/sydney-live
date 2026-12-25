"use client";

import { followPillText, type FollowTarget } from "@/lib/followCamera";

interface FollowPillProps {
  target: FollowTarget | null;
  onStop: () => void;
}

export function FollowPill({ target, onStop }: FollowPillProps) {
  if (!target) return null;
  return (
    <button
      type="button"
      className="follow-pill pointer-events-auto"
      onClick={onStop}
      aria-label={`Stop following ${target.label}`}
    >
      {followPillText(target.label)}
    </button>
  );
}
