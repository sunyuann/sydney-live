"use client";

interface ViewToggleProps {
  view: "2d" | "3d";
  cesiumReady: boolean;
  hint: string | null;
  onChange: (view: "2d" | "3d") => void;
}

export function ViewToggle({
  view,
  cesiumReady,
  hint,
  onChange,
}: ViewToggleProps) {
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      <div className="glass-panel flex items-center gap-1 p-1">
        <button
          type="button"
          className={`view-toggle-btn ${view === "2d" ? "view-toggle-btn-on" : ""}`}
          aria-pressed={view === "2d"}
          onClick={() => onChange("2d")}
        >
          2D
        </button>
        <button
          type="button"
          className={`view-toggle-btn ${view === "3d" ? "view-toggle-btn-on" : ""}`}
          aria-pressed={view === "3d"}
          onClick={() => onChange("3d")}
        >
          3D
        </button>
      </div>
      {!cesiumReady && (
        <p className="hidden max-w-[16rem] text-right font-[family-name:var(--font-body)] text-[0.65rem] leading-snug text-[var(--text-muted)] sm:block">
          Live 3D photoreal lights up with a free Cesium ion token.
        </p>
      )}
      {hint && (
        <p className="max-w-[16rem] text-right font-[family-name:var(--font-body)] text-[0.65rem] leading-snug text-[#ffb060]">
          {hint}
        </p>
      )}
    </div>
  );
}
