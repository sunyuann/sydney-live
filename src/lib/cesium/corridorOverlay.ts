import type { TimeOfDay } from "@/lib/cityMood";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import {
  densifyCorridorPath,
  type CorridorLine,
} from "@/lib/transit/corridors";
import type { TransitMode } from "@/lib/transit/types";
import {
  corridorRibbonEllipsoidM,
  corridorVertexEllipsoidM,
  sydneyEllipsoidHeight,
} from "./heights";

type CesiumNS = typeof import("cesium");

export interface CorridorOverlayStyle {
  highlightRoute?: string | null;
  highlightMode?: TransitMode | null;
  timeOfDay?: TimeOfDay;
  linesVisible?: boolean;
}

export interface HudPoint {
  x: number;
  y: number;
}

export interface CorridorHudStroke {
  color: string;
  path: [number, number][];
  height: number;
  mode?: TransitMode;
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
  if (timeOfDay === "night") return { core: 0.3, halo: 0.1 };
  if (timeOfDay === "golden" || timeOfDay === "dusk") {
    return { core: 0.24, halo: 0.08 };
  }
  return { core: 0.2, halo: 0.07 };
}

export function corridorHudStrokes(
  lines: CorridorLine[],
  style: CorridorOverlayStyle = {},
): CorridorHudStroke[] {
  const highlightRoute = style.highlightRoute ?? null;
  const highlightMode = style.highlightMode ?? null;
  const linesVisible = style.linesVisible ?? false;
  const ink = corridorInk(style.timeOfDay ?? "day");

  return lines
    .filter((line) => line.mode !== "bus" && line.path.length >= 2)
    .flatMap((line) => {
      const selected = Boolean(
        highlightRoute &&
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            highlightMode ?? line.mode,
          ),
      );
      if (!linesVisible && !selected) return [];
      const dimmed = Boolean(linesVisible && highlightRoute && !selected);
      return [{
        color: line.color,
        path: line.path,
        height: corridorRibbonEllipsoidM(line.mode),
        mode: line.mode,
        coreWidth: selected ? 1.7 : 1.1,
        haloWidth: selected ? 3.2 : 2.3,
        coreAlpha: selected ? 0.62 : dimmed ? 0.08 : ink.core,
        haloAlpha: selected ? 0.2 : dimmed ? 0.03 : ink.halo,
      }];
    });
}

/** Eye-space depth. Cesium cameras look down -Z, so visible points have z < -near. */
function eyeDepth(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  world: import("cesium").Cartesian3,
): number {
  const eye = Cesium.Matrix4.multiplyByPoint(
    scene.camera.viewMatrix,
    world,
    new Cesium.Cartesian3(),
  );
  return eye.z;
}

function inFrontOfCamera(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  world: import("cesium").Cartesian3,
): boolean {
  return eyeDepth(Cesium, scene, world) < -scene.camera.frustum.near;
}

function projectWorld(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  world: import("cesium").Cartesian3,
): HudPoint | null {
  if (!inFrontOfCamera(Cesium, scene, world)) return null;
  const win = Cesium.SceneTransforms.worldToWindowCoordinates(scene, world);
  if (!win || !Number.isFinite(win.x) || !Number.isFinite(win.y)) return null;
  const canvas = scene.canvas;
  const limit = Math.max(canvas.clientWidth, canvas.clientHeight) * 2.5;
  if (win.x < -limit || win.y < -limit || win.x > canvas.clientWidth + limit || win.y > canvas.clientHeight + limit) {
    return null;
  }
  return { x: win.x, y: win.y };
}

function clipToNearPlane(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  front: import("cesium").Cartesian3,
  back: import("cesium").Cartesian3,
): import("cesium").Cartesian3 {
  const near = -scene.camera.frustum.near;
  const zFront = eyeDepth(Cesium, scene, front);
  const zBack = eyeDepth(Cesium, scene, back);
  const denom = zBack - zFront;
  const t = Math.abs(denom) < 1e-6 ? 0 : (near - zFront) / denom;
  const clamped = Math.min(1, Math.max(0, t));
  return Cesium.Cartesian3.lerp(front, back, clamped, new Cesium.Cartesian3());
}

export function projectCorridorPath(
  Cesium: CesiumNS,
  scene: import("cesium").Scene,
  path: Array<[number, number] | [number, number, number]>,
  height?: number,
  mode?: TransitMode,
): Array<HudPoint | null> {
  const worlds = path.map((point) =>
    Cesium.Cartesian3.fromDegrees(
      point[0],
      point[1],
      point.length === 3
        ? point[2]!
        : mode
          ? corridorVertexEllipsoidM(mode, point[0], point[1])
          : (height ?? sydneyEllipsoidHeight(8)),
    ),
  );
  const projected: Array<HudPoint | null> = [];
  for (let i = 0; i < worlds.length; i++) {
    const world = worlds[i]!;
    const front = inFrontOfCamera(Cesium, scene, world);
    const prev = worlds[i - 1];
    if (front) {
      if (prev && !inFrontOfCamera(Cesium, scene, prev)) {
        projected.push(
          projectWorld(Cesium, scene, clipToNearPlane(Cesium, scene, world, prev)),
        );
      }
      projected.push(projectWorld(Cesium, scene, world));
      continue;
    }
    if (prev && inFrontOfCamera(Cesium, scene, prev)) {
      projected.push(
        projectWorld(Cesium, scene, clipToNearPlane(Cesium, scene, prev, world)),
      );
    }
    projected.push(null);
  }
  return projected;
}

/** Drop screen segments that leap across the viewport after a bad projection. */
export function splitProjectedRuns(
  points: Array<HudPoint | null>,
  maxSegmentPx = Number.POSITIVE_INFINITY,
): HudPoint[][] {
  const runs: HudPoint[][] = [];
  let current: HudPoint[] = [];
  for (const point of points) {
    if (!point) {
      if (current.length >= 2) runs.push(current);
      current = [];
      continue;
    }
    const prev = current[current.length - 1];
    if (prev && Math.hypot(point.x - prev.x, point.y - prev.y) > maxSegmentPx) {
      if (current.length >= 2) runs.push(current);
      current = [point];
      continue;
    }
    current.push(point);
  }
  if (current.length >= 2) runs.push(current);
  return runs;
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
  const maxSegmentPx =
    Math.hypot(scene.canvas.clientWidth, scene.canvas.clientHeight) * 1.35;

  for (const stroke of strokes) {
    const runs = splitProjectedRuns(
      projectCorridorPath(
        Cesium,
        scene,
        densifyCorridorPath(stroke.path, 180),
        stroke.height,
        stroke.mode,
      ),
      maxSegmentPx,
    );
    strokeRuns(ctx, runs, stroke.color, stroke.haloWidth, stroke.haloAlpha);
    strokeRuns(ctx, runs, stroke.color, stroke.coreWidth, stroke.coreAlpha);
  }

  for (const wake of wakes) {
    if (wake.points.length < 2) continue;
    const runs = splitProjectedRuns(
      projectCorridorPath(Cesium, scene, wake.points),
      maxSegmentPx,
    );
    const alpha = wake.selected ? 0.62 : 0.42;
    strokeRuns(ctx, runs, wake.color, wake.selected ? 3.4 : 2.8, alpha * 0.32);
    strokeRuns(ctx, runs, wake.color, wake.selected ? 1.7 : 1.35, alpha);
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
      coreWidth: 1.1,
      haloWidth: 2.2,
      coreAlpha: 0.22,
      haloAlpha: 0.06,
    }));
}
