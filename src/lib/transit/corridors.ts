import { DEMO_ROUTES } from "./paths";
import { lineColorForRoute } from "./colors";
import { distanceMeters } from "./kinematics";
import type { ModeVisibility, TransitMode } from "./types";

export interface CorridorLine {
  id: string;
  mode: TransitMode;
  route: string;
  color: string;
  path: [number, number][];
  haloWidth: number;
  coreWidth: number;
}

export function corridorLines(visibility: ModeVisibility): CorridorLine[] {
  return DEMO_ROUTES.filter((r) => visibility[r.mode]).map((r) => ({
    id: r.id,
    mode: r.mode,
    route: r.route,
    color: lineColorForRoute(r.route, r.mode),
    path: r.path,
    haloWidth: r.mode === "bus" ? 2.0 : r.mode === "ferry" ? 5.8 : 6.2,
    coreWidth: r.mode === "bus" ? 0.65 : r.mode === "ferry" ? 1.7 : 2.05,
  }));
}

/** Insert vertices so 3D ribbons don't chord through hills or long harbour spans. */
export function densifyCorridorPath(
  path: [number, number][],
  maxSegM = 90,
): [number, number][] {
  if (path.length < 2) return path;
  const out: [number, number][] = [path[0]!];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const dist = distanceMeters(a[0], a[1], b[0], b[1]);
    const steps = Math.max(1, Math.ceil(dist / maxSegM));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
