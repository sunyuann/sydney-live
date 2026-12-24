import type { TimeOfDay } from "@/lib/cityMood";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import {
  densifyCorridorPath,
  type CorridorLine,
} from "@/lib/transit/corridors";
import { distanceMeters } from "@/lib/transit/kinematics";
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

export interface WakePoint {
  lng: number;
  lat: number;
  height: number;
  t: number;
}

export type WakeKind = "ground" | "flight";

export interface WakeHudStroke {
  color: string;
  points: WakePoint[];
  selected?: boolean;
  kind?: WakeKind;
}

export interface WakeLimits {
  jumpM: number;
  heightJumpM: number;
  maxPoints: number;
  maxLengthM: number;
  maxSegmentM: number;
  maxAgeMs: number;
}

export function wakeLimits(kind: WakeKind = "ground"): WakeLimits {
  if (kind === "flight") {
    return {
      jumpM: 1200,
      heightJumpM: Number.POSITIVE_INFINITY,
      maxPoints: 10,
      maxLengthM: 1500,
      maxSegmentM: 900,
      maxAgeMs: 12000,
    };
  }
  return {
    jumpM: 250,
    heightJumpM: 60,
    maxPoints: 10,
    maxLengthM: 350,
    maxSegmentM: 200,
    maxAgeMs: 12000,
  };
}

function wakeDistance(a: WakePoint, b: WakePoint): number {
  return distanceMeters(a.lng, a.lat, b.lng, b.lat);
}

/** Drop expired, excess, or over-long wake history. */
export function trimWake(
  points: WakePoint[],
  now: number,
  kind: WakeKind = "ground",
): WakePoint[] {
  const limits = wakeLimits(kind);
  let next = points.filter((point) => now - point.t <= limits.maxAgeMs);
  if (next.length > limits.maxPoints) next = next.slice(-limits.maxPoints);
  while (next.length >= 2) {
    let length = 0;
    for (let i = 1; i < next.length; i++) {
      length += wakeDistance(next[i - 1]!, next[i]!);
    }
    if (length <= limits.maxLengthM) break;
    next = next.slice(1);
  }
  return next;
}

/** Append a wake sample, resetting the buffer after a teleport or track snap. */
export function appendWakePoint(
  prev: WakePoint[],
  next: WakePoint,
  kind: WakeKind = "ground",
): WakePoint[] {
  const limits = wakeLimits(kind);
  const last = prev[prev.length - 1];
  if (!last) return [next];
  const jump = wakeDistance(last, next);
  const heightJump = Math.abs(last.height - next.height);
  if (jump > limits.jumpM || heightJump > limits.heightJumpM) {
    return [next];
  }
  const moved = jump >= 5 || heightJump >= 8;
  const history = moved ? [...prev, next] : prev;
  return trimWake(history, next.t, kind);
}

/** Split a wake wherever a single segment is longer than the draw cap. */
export function wakeDrawableRuns(
  points: WakePoint[],
  kind: WakeKind = "ground",
): WakePoint[][] {
  const maxSegmentM = wakeLimits(kind).maxSegmentM;
  const runs: WakePoint[][] = [];
  let current: WakePoint[] = [];
  for (const point of points) {
    const prev = current[current.length - 1];
    if (prev && wakeDistance(prev, point) > maxSegmentM) {
      if (current.length >= 2) runs.push(current);
      current = [point];
      continue;
    }
    current.push(point);
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

/** Daylight stays quiet; night lifts the hairline so it still reads on dark water. */
export function corridorInk(timeOfDay: TimeOfDay = "day"): {
  core: number;
  halo: number;
} {
  if (timeOfDay === "night") return { core: 0.22, halo: 0.07 };
  if (timeOfDay === "golden" || timeOfDay === "dusk") {
    return { core: 0.18, halo: 0.06 };
  }
  return { core: 0.16, halo: 0.05 };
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
      const ferryQuiet = line.mode === "ferry" && !selected;
      return [{
        color: ferryQuiet ? "#5AB031" : line.color,
        path: line.path,
        height: corridorRibbonEllipsoidM(line.mode),
        mode: line.mode,
        coreWidth: selected ? 1.55 : ferryQuiet ? 0.8 : 0.9,
        haloWidth: selected ? 2.8 : ferryQuiet ? 1.6 : 1.9,
        coreAlpha: selected ? 0.7 : dimmed ? 0.05 : ferryQuiet ? 0.12 : ink.core,
        haloAlpha: selected ? 0.18 : dimmed ? 0.02 : ferryQuiet ? 0.04 : ink.halo,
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
  const cameraHeight = scene.camera.positionCartographic?.height ?? 2500;
  const distanceFade =
    cameraHeight <= 2500
      ? 1
      : cameraHeight >= 18000
        ? 0.28
        : 1 - ((cameraHeight - 2500) / 15500) * 0.72;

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
    strokeRuns(
      ctx,
      runs,
      stroke.color,
      stroke.haloWidth,
      stroke.haloAlpha * distanceFade,
    );
    strokeRuns(
      ctx,
      runs,
      stroke.color,
      stroke.coreWidth,
      stroke.coreAlpha * distanceFade,
    );
  }

  for (const wake of wakes) {
    const kind = wake.kind ?? "ground";
    const drawable = wakeDrawableRuns(wake.points, kind);
    for (const run of drawable) {
      for (let i = 1; i < run.length; i++) {
        const fade = i / (run.length - 1);
        const segment: [number, number, number][] = [
          [run[i - 1]!.lng, run[i - 1]!.lat, run[i - 1]!.height],
          [run[i]!.lng, run[i]!.lat, run[i]!.height],
        ];
        const projected = splitProjectedRuns(
          projectCorridorPath(Cesium, scene, segment),
          maxSegmentPx,
        );
        const alpha = (wake.selected ? 0.46 : 0.28) * (0.25 + 0.75 * fade);
        strokeRuns(ctx, projected, wake.color, wake.selected ? 2.4 : 1.8, alpha * 0.28);
        strokeRuns(ctx, projected, wake.color, wake.selected ? 1.25 : 1.05, alpha);
      }
    }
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
