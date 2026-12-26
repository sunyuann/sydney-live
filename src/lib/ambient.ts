import { CAMERA_PRESETS, type CameraPreset } from "@/lib/cameraPresets";

export const AMBIENT_IDLE_MS = 4000;
export const AMBIENT_DWELL_MS = 18_000;
export const AMBIENT_FLY_MS = 4200;
export const AMBIENT_HINT_MS = 5600;

export const AMBIENT_TOOLTIP =
  "Auto-tours 5 Sydney views and hides panels after 4s idle. Esc to exit.";
export const AMBIENT_TOOLTIP_ON =
  "Ambient tour on · auto-flies 5 Sydney views and hides panels after 4s idle. Esc to exit.";
export const AMBIENT_HINT =
  "Ambient tour on · auto-flies views & hides HUD after 4s idle · Esc to exit";

export const AMBIENT_PRESET_IDS = [
  "harbour",
  "bridge",
  "cbd",
  "bondi",
  "airport",
] as const;

export function ambientPresets(): CameraPreset[] {
  return AMBIENT_PRESET_IDS.map(
    (id) => CAMERA_PRESETS.find((preset) => preset.id === id)!,
  ).filter(Boolean);
}

export function nextAmbientPreset(
  currentId: string | null,
): CameraPreset {
  const presets = ambientPresets();
  const index = presets.findIndex((preset) => preset.id === currentId);
  return presets[(index + 1) % presets.length] ?? presets[0]!;
}

export function ambientChromeHidden(opts: {
  ambient: boolean;
  idleMs: number;
  hiddenTab: boolean;
}): boolean {
  if (!opts.ambient || opts.hiddenTab) return false;
  return opts.idleMs >= AMBIENT_IDLE_MS;
}

export function ambientDriftAllowed(opts: {
  ambient: boolean;
  reducedMotion: boolean;
  hiddenTab: boolean;
  paused: boolean;
  following: boolean;
}): boolean {
  return (
    opts.ambient &&
    !opts.reducedMotion &&
    !opts.hiddenTab &&
    !opts.paused &&
    !opts.following
  );
}
