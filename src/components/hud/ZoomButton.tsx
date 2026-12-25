"use client";

export function ZoomButton({ onZoom }: { onZoom: () => void }) {
  return (
    <button
      type="button"
      className="follow-btn"
      onClick={(event) => {
        event.stopPropagation();
        onZoom();
      }}
    >
      Zoom to
    </button>
  );
}
