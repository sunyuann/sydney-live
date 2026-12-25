import { CAMERA_PRESETS } from "@/lib/cameraPresets";
import type { FocusView } from "@/lib/focusView";

export const FOCUS_VIEW_IDS = [
  "live",
  "sky",
  "roads",
  "coast",
  "city",
] as const satisfies readonly FocusView[];

export const MAP_MODE_IDS = ["2d", "3d"] as const;
export type MapMode = (typeof MAP_MODE_IDS)[number];

export const CAMERA_PRESET_IDS = CAMERA_PRESETS.map((preset) => preset.id);

export interface ViewUrlState {
  focus: FocusView;
  mapMode: MapMode | null;
  cam: string | null;
  kiosk: boolean;
  keyOpen: boolean;
}

export const DEFAULT_VIEW_URL: ViewUrlState = {
  focus: "live",
  mapMode: null,
  cam: null,
  kiosk: false,
  keyOpen: false,
};

function paramsFrom(search: string): URLSearchParams {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(raw);
}

export function isFocusView(value: string | null | undefined): value is FocusView {
  return (
    value === "live" ||
    value === "sky" ||
    value === "roads" ||
    value === "coast" ||
    value === "city"
  );
}

export function isMapMode(value: string | null | undefined): value is MapMode {
  return value === "2d" || value === "3d";
}

export function isCameraPresetId(value: string | null | undefined): boolean {
  return Boolean(value && CAMERA_PRESET_IDS.includes(value));
}

function flagOn(value: string | null): boolean {
  return value === "1" || value === "true";
}

/**
 * Read shareable view params. Unknown values fall back to defaults.
 * `view=sky` is the Stage 10B focus view; legacy `focus=` and `view=2d|3d` still work.
 */
let cachedSearch: string | null = null;
let cachedState: ViewUrlState = DEFAULT_VIEW_URL;

/** Stable snapshot for `useSyncExternalStore`. */
export function readViewUrlSnapshot(): ViewUrlState {
  if (typeof window === "undefined") return DEFAULT_VIEW_URL;
  const search = window.location.search;
  if (search !== cachedSearch) {
    cachedSearch = search;
    cachedState = parseViewUrl(search);
  }
  return cachedState;
}

export function parseViewUrl(search: string): ViewUrlState {
  const params = paramsFrom(search);
  const view = params.get("view");
  const focusParam = params.get("focus");
  const modeParam = params.get("mode");

  let focus: FocusView = "live";
  if (isFocusView(view)) focus = view;
  else if (isFocusView(focusParam)) focus = focusParam;

  let mapMode: MapMode | null = null;
  if (isMapMode(modeParam)) mapMode = modeParam;
  else if (isMapMode(view)) mapMode = view;

  const camRaw = params.get("cam");
  const cam = isCameraPresetId(camRaw) ? camRaw : null;

  return {
    focus,
    mapMode,
    cam,
    kiosk: flagOn(params.get("kiosk")),
    keyOpen: flagOn(params.get("key")),
  };
}

export interface SerializeViewUrlInput {
  focus: FocusView;
  mapMode?: MapMode | null;
  cam?: string | null;
  kiosk?: boolean;
  keyOpen?: boolean;
}

/** Write clean query params while preserving unrelated keys such as `spot`. */
export function serializeViewUrl(
  currentSearch: string,
  state: SerializeViewUrlInput,
): string {
  const params = paramsFrom(currentSearch);
  params.set("view", state.focus);
  params.delete("focus");

  if (state.mapMode) params.set("mode", state.mapMode);
  else params.delete("mode");

  if (state.cam && isCameraPresetId(state.cam)) params.set("cam", state.cam);
  else params.delete("cam");

  if (state.kiosk) params.set("kiosk", "1");
  else params.delete("kiosk");

  if (state.keyOpen) params.set("key", "1");
  else params.delete("key");

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function viewUrlEquals(a: ViewUrlState, b: ViewUrlState): boolean {
  return (
    a.focus === b.focus &&
    a.mapMode === b.mapMode &&
    a.cam === b.cam &&
    a.kiosk === b.kiosk &&
    a.keyOpen === b.keyOpen
  );
}

export function replaceViewUrl(state: SerializeViewUrlInput): void {
  if (typeof window === "undefined") return;
  try {
    const nextSearch = serializeViewUrl(window.location.search, state);
    const next = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) {
      window.history.replaceState(window.history.state, "", next);
    }
  } catch {
    /* ignore malformed locations */
  }
}

export function currentViewHref(state: SerializeViewUrlInput): string {
  if (typeof window === "undefined") return serializeViewUrl("", state);
  const search = serializeViewUrl(window.location.search, state);
  return `${window.location.origin}${window.location.pathname}${search}${window.location.hash}`;
}
