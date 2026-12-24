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
      const pieces = splitCorridorJumps(
        path,
        shape.mode === "ferry" ? 1600 : 2200,
      );
      pieces.forEach((piece, pieceIndex) => {
        if (piece.length < 2) return;
        lines.push({
          id: `${shape.id}:${index}:${pieceIndex}`,
          mode: shape.mode,
          route: shape.route,
          color: lineColorForRoute(shape.route, shape.mode),
          path: piece,
          haloWidth: shape.mode === "ferry" ? 2.2 : 2.4,
          coreWidth: shape.mode === "ferry" ? 1.05 : 1.15,
        });
      });
    });
  }
  return lines;
}

/** Break a polyline wherever consecutive points jump farther than a real segment. */
export function splitCorridorJumps(
  path: [number, number][],
  maxJumpM: number,
): [number, number][][] {
  if (path.length < 2) return [];
  const pieces: [number, number][][] = [];
  let current: [number, number][] = [path[0]!];
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1]!;
    const next = path[i]!;
    const jump = distanceMeters(prev[0], prev[1], next[0], next[1]);
    if (jump > maxJumpM) {
      if (current.length >= 2) pieces.push(current);
      current = [next];
      continue;
    }
    current.push(next);
  }
  if (current.length >= 2) pieces.push(current);
  return pieces;
}

function snapKey(point: [number, number], step = 0.00028): string {
  return `${Math.round(point[0] / step)}:${Math.round(point[1] / step)}`;
}

/**
 * Collapse overlapping ferry trunks into one quieter harbour network.
 * Individual route paths stay available for hover and selection.
 */
export function mergeFerryCorridors(lines: CorridorLine[]): CorridorLine[] {
  const ferries = lines.filter((line) => line.mode === "ferry");
  const rest = lines.filter((line) => line.mode !== "ferry");
  if (ferries.length === 0) return rest;

  const nodes = new Map<string, [number, number]>();
  const edges = new Map<string, [string, string]>();
  for (const line of ferries) {
    for (let i = 1; i < line.path.length; i++) {
      const a = line.path[i - 1]!;
      const b = line.path[i]!;
      const ka = snapKey(a);
      const kb = snapKey(b);
      if (ka === kb) continue;
      if (!nodes.has(ka)) nodes.set(ka, a);
      if (!nodes.has(kb)) nodes.set(kb, b);
      const edge = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      edges.set(edge, [ka, kb]);
    }
  }

  const unused = new Set(edges.keys());
  const adjacency = new Map<string, string[]>();
  for (const [ka, kb] of edges.values()) {
    adjacency.set(ka, [...(adjacency.get(ka) ?? []), kb]);
    adjacency.set(kb, [...(adjacency.get(kb) ?? []), ka]);
  }

  const merged: CorridorLine[] = [];
  let chainIndex = 0;
  while (unused.size > 0) {
    const startEdge = unused.values().next().value as string;
    unused.delete(startEdge);
    const [startA, startB] = edges.get(startEdge)!;
    const chain = [startA, startB];

    const extend = (atStart: boolean) => {
      let grew = true;
      while (grew) {
        grew = false;
        const tip = atStart ? chain[0]! : chain[chain.length - 1]!;
        const prev = atStart ? chain[1]! : chain[chain.length - 2]!;
        const next = (adjacency.get(tip) ?? []).find((candidate) => {
          if (candidate === prev) return false;
          const edge = tip < candidate ? `${tip}|${candidate}` : `${candidate}|${tip}`;
          return unused.has(edge);
        });
        if (!next) continue;
        const edge = tip < next ? `${tip}|${next}` : `${next}|${tip}`;
        unused.delete(edge);
        if (atStart) chain.unshift(next);
        else chain.push(next);
        grew = true;
      }
    };
    extend(false);
    extend(true);

    const path = chain.map((key) => nodes.get(key)!);
    if (path.length >= 2) {
      merged.push({
        id: `ferry:merged:${chainIndex}`,
        mode: "ferry",
        route: "F",
        color: lineColorForRoute("F1", "ferry"),
        path,
        haloWidth: 2.1,
        coreWidth: 1.05,
      });
      chainIndex += 1;
    }
  }

  return [...rest, ...merged];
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
