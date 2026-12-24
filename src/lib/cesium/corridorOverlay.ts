import type { TimeOfDay } from "@/lib/cityMood";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import type { CorridorLine } from "@/lib/transit/corridors";
import type { TransitMode } from "@/lib/transit/types";
import { corridorRibbonEllipsoidM, sydneyEllipsoidHeight } from "./heights";

type CesiumNS = typeof import("cesium");

export interface CorridorOverlayStyle {
  highlightRoute?: string | null;
  highlightMode?: TransitMode | null;
  timeOfDay?: TimeOfDay;
}

export interface HudPoint {
  x: number;
  y: number;
}

export interface CorridorHudStroke {
  color: string;
  path: [number, number][];
  height: number;
  coreWidth: number;
  haloWidth: number;
  coreAlpha: number;
  haloAlpha: number;
}

export interface WakeHudStroke {
  color: string;
  points: [number, number, number][];
  selected?: boolean;
}

/** Daylight stays quiet; night lifts the hairline so it still reads on dark water. */
export function corridorInk(timeOfDay: TimeOfDay = "day"): {
  core: number;
  halo: number;
} {
  if (timeOfDay === "night") return { core: 0.52, halo: 0.22 };
  if (timeOfDay === "golden" || timeOfDay === "dusk") {
    return { core: 0.44, halo: 0.18 };
  }
  return { core: 0.36, halo: 0.14 };
}

export function corridorHudStrokes(
  lines: CorridorLine[],
  style: CorridorOverlayStyle = {},
): CorridorHudStroke[] {
  const highlightRoute = style.highlightRoute ?? null;
  const highlightMode = style.highlightMode ?? null;
  const ink = corridorInk(style.timeOfDay ?? "day");

  return lines
    .filter((line) => line.mode !== "bus" && line.path.length >= 2)
    .map((line) => {
      const selected = Boolean(
        highlightRoute &&
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            highlightMode ?? line.mode,
          ),
      );
      const dimmed = Boolean(highlightRoute && !selected);
      return {
        color: line.color,
        path: line.path,
        height: corridorRibbonEllipsoidM(line.mode),
        coreWidth: selected ? 2.2 : 1.65,
        haloWidth: selected ? 4.4 : 3.5,
        coreAlpha: selected ? 0.72 : dimmed ? 0.14 : ink.core,
        haloAlpha: selected ? 0.28 : dimmed ? 0.05 : ink.halo,
      };
    });
}

/** Split a projected polyline wherever a vertex falls behind the camera. */
export function splitProjectedRuns(
  points: Array<HudPoint | null>,
): HudPoint[][] {
  const runs: HudPoint[][] = [];
  let current: HudPoint[] = [];
  for (const point of points) {
    if (!point) {
      if (current.length >= 2) runs.push(current);
      current = [];
      continue;
    }
    current.push(point);
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

function inFrontOfCamera(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  world: import("cesium").Cartesian3,
): boolean {
  const camera = scene.camera;
  const delta = Cesium.Cartesian3.subtract(
    world,
    camera.positionWC,
    new Cesium.Cartesian3(),
  );
  return Cesium.Cartesian3.dot(delta, camera.directionWC) > camera.frustum.near;
}

function projectWorld(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  world: import("cesium").Cartesian3,
): HudPoint | null {
  if (!inFrontOfCamera(Cesium, scene, world)) return null;
  const win = Cesium.SceneTransforms.worldToWindowCoordinates(scene, world);
  if (!win || !Number.isFinite(win.x) || !Number.isFinite(win.y)) return null;
  return { x: win.x, y: win.y };
}

function clipToNearPlane(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  front: import("cesium").Cartesian3,
  back: import("cesium").Cartesian3,
): import("cesium").Cartesian3 {
  let lo = Cesium.Cartesian3.clone(front);
  let hi = Cesium.Cartesian3.clone(back);
  for (let i = 0; i < 12; i++) {
    const mid = Cesium.Cartesian3.midpoint(lo, hi, new Cesium.Cartesian3());
    if (inFrontOfCamera(Cesium, scene, mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function projectCorridorPath(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  path: Array<[number, number] | [number, number, number]>,
  height?: number,
): Array<HudPoint | null> {
  const worlds = path.map((point) =>
    Cesium.Cartesian3.fromDegrees(
      point[0],
      point[1],
      point.length === 3 ? point[2]! : (height ?? sydneyEllipsoidHeight(8)),
    ),
  );
  const projected: Array<HudPoint | null> = [];
  for (let i = 0; i < worlds.length; i++) {
    const world = worlds[i]!;
    const front = inFrontOfCamera(Cesium, scene, world);
    if (front) {
      const prev = worlds[i - 1];
      if (prev && !inFrontOfCamera(Cesium, scene, prev)) {
        projected.push(
          projectWorld(Cesium, scene, clipToNearPlane(Cesium, scene, world, prev)),
        );
      }
      projected.push(projectWorld(Cesium, scene, world));
      continue;
    }
    const prev = worlds[i - 1];
    if (prev && inFrontOfCamera(Cesium, scene, prev)) {
      projected.push(
        projectWorld(Cesium, scene, clipToNearPlane(Cesium, scene, prev, world)),
      );
    }
    projected.push(null);
  }
  return projected;
}

function strokeRuns(
  ctx: CanvasRenderingContext2D,
  runs: HudPoint[][],
  color: string,
  width: number,
  alpha: number,
): void {
  if (alpha <= 0 || width <= 0) return;
  ctx.beginPath();
  for (const run of runs) {
    ctx.moveTo(run[0]!.x, run[0]!.y);
    for (let i = 1; i < run.length; i++) {
      ctx.lineTo(run[i]!.x, run[i]!.y);
    }
  }
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawCorridorHud(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  ctx: CanvasRenderingContext2D,
  strokes: CorridorHudStroke[],
  wakes: WakeHudStroke[] = [],
): void {
  for (const stroke of strokes) {
    const runs = splitProjectedRuns(
      projectCorridorPath(Cesium, scene, stroke.path, stroke.height),
    );
    strokeRuns(ctx, runs, stroke.color, stroke.haloWidth, stroke.haloAlpha);
    strokeRuns(ctx, runs, stroke.color, stroke.coreWidth, stroke.coreAlpha);
  }

  for (const wake of wakes) {
    if (wake.points.length < 2) continue;
    const runs = splitProjectedRuns(
      projectCorridorPath(Cesium, scene, wake.points),
    );
    const alpha = wake.selected ? 0.55 : 0.34;
    strokeRuns(ctx, runs, wake.color, wake.selected ? 3.2 : 2.6, alpha * 0.35);
    strokeRuns(ctx, runs, wake.color, wake.selected ? 1.6 : 1.25, alpha);
  }
}

export function runwayHudStrokes(
  paths: [number, number][][],
): CorridorHudStroke[] {
  return paths
    .filter((path) => path.length >= 2)
    .map((path) => ({
      color: "#e8dcc4",
      path,
      height: sydneyEllipsoidHeight(6),
      coreWidth: 1.4,
      haloWidth: 3.1,
      coreAlpha: 0.42,
      haloAlpha: 0.14,
    }));
}
