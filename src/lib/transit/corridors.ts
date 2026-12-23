import { DEMO_ROUTES } from "./paths";
import { lineColorForRoute } from "./colors";
import type { ModeVisibility, TransitMode } from "./types";

export interface CorridorLine {
  id: string;
  mode: TransitMode;
  route: string;
  color: string;
  path: [number, number][];
  width: number;
}

export function corridorLines(visibility: ModeVisibility): CorridorLine[] {
  return DEMO_ROUTES.filter((r) => visibility[r.mode]).map((r) => ({
    id: r.id,
    mode: r.mode,
    route: r.route,
    color: lineColorForRoute(r.route, r.mode),
    path: r.path,
    width: r.mode === "bus" ? 1.4 : r.mode === "ferry" ? 2.2 : 2.8,
  }));
}
