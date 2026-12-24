import { DEMO_ROUTES } from "./paths";
import { lineColorForRoute } from "./colors";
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
    haloWidth: r.mode === "bus" ? 2.2 : r.mode === "ferry" ? 5.2 : 5.6,
    coreWidth: r.mode === "bus" ? 0.7 : r.mode === "ferry" ? 1.55 : 1.85,
  }));
}
