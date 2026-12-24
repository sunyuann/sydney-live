"use client";

import { FOCUS_VIEWS, type FocusView } from "@/lib/focusView";

interface FocusViewSwitcherProps {
  value: FocusView;
  onChange: (view: FocusView) => void;
}

export function FocusViewSwitcher({ value, onChange }: FocusViewSwitcherProps) {
  return (
    <div
      className="focus-switcher pointer-events-auto"
      role="tablist"
      aria-label="Sydney Live views"
    >
      {FOCUS_VIEWS.map((view) => (
        <button
          key={view.id}
          type="button"
          role="tab"
          aria-selected={value === view.id}
          className={`focus-switcher-btn ${value === view.id ? "focus-switcher-btn-on" : ""}`}
          onClick={() => onChange(view.id)}
        >
          {view.label}
        </button>
      ))}
    </div>
  );
}
