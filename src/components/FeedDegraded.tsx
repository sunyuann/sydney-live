"use client";

export function FeedDegraded({
  stale,
  unavailable,
}: {
  stale?: boolean;
  unavailable?: boolean;
}) {
  if (!stale && !unavailable) return null;
  return (
    <span className="feed-degraded">
      {unavailable ? "unavailable" : "stale · retrying"}
    </span>
  );
}
