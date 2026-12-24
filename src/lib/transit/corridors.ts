import shapes from "./corridorShapes.json";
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

interface CorridorShapeFile {
  source: string;
  license: string;
  shapes: {
    id: string;
    mode: TransitMode;
    route: string;
    paths: [number, number][][];
  }[];
}

const CORRIDOR_SHAPES = shapes as CorridorShapeFile;

/** ODbL attribution for the bundled OpenStreetMap corridor geometry. */
export const CORRIDOR_ATTRIBUTION = "Corridors © OpenStreetMap contributors";

/**
 * Real simplified rail, metro, light-rail, and ferry corridors.
 * Bus routes stay off this layer: live buses are markers only.
 * Lines without bundled geometry are omitted rather than drawn as straight spokes.
 */
export function corridorLines(visibility: ModeVisibility): CorridorLine[] {
  const lines: CorridorLine[] = [];
  for (const shape of CORRIDOR_SHAPES.shapes) {
    if (shape.mode === "bus" || !visibility[shape.mode]) continue;
    shape.paths.forEach((path, index) => {
      if (path.length < 2) return;
      lines.push({
        id: `${shape.id}:${index}`,
        mode: shape.mode,
        route: shape.route,
        color: lineColorForRoute(shape.route, shape.mode),
        path,
        haloWidth: shape.mode === "ferry" ? 3.2 : 3.5,
        coreWidth: shape.mode === "ferry" ? 1.3 : 1.45,
      });
    });
  }
  return lines;
}

/** Insert vertices so long runway or demo segments stay evenly sampled. */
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
