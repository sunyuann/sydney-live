export type FocusView = "live" | "sky" | "roads" | "coast" | "city";

export const FOCUS_VIEWS: { id: FocusView; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "sky", label: "Sky" },
  { id: "roads", label: "Roads" },
  { id: "coast", label: "Coast" },
  { id: "city", label: "City" },
];

export function readFocusParam(): FocusView | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view");
  const focus = params.get("focus");
  const value = view ?? focus;
  if (
    value === "live" ||
    value === "sky" ||
    value === "roads" ||
    value === "coast" ||
    value === "city"
  ) {
    return value;
  }
  if (
    focus === "live" ||
    focus === "sky" ||
    focus === "roads" ||
    focus === "coast" ||
    focus === "city"
  ) {
    return focus;
  }
  return null;
}
