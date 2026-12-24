import type { CorridorLine } from "@/lib/transit/corridors";
import { densifyCorridorPath } from "@/lib/transit/corridors";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import type { TransitMode } from "@/lib/transit/types";
import { corridorRibbonEllipsoidM } from "./heights";

type CesiumNS = typeof import("cesium");

export interface CorridorOverlayStyle {
  highlightRoute?: string | null;
  highlightMode?: TransitMode | null;
}

export interface CorridorOverlaySample {
  lng: number;
  lat: number;
  height: number;
  color: string;
  haloSize: number;
  coreSize: number;
  haloAlpha: number;
  coreAlpha: number;
}

/** Metres between overlay samples. Close enough to read as a ribbon when zoomed in. */
export function corridorSampleStepM(mode: TransitMode): number {
  return mode === "bus" ? 32 : 18;
}

/**
 * Google Photorealistic 3D Tiles depth-test entity polylines, including
 * `depthFailMaterial` ribbons, so corridor lines never reach the canvas.
 * Ferry billboards and sunset points stay visible because they set
 * `disableDepthTestDistance`. Corridor ribbons use that same always-on-top path.
 */
export function corridorOverlaySamples(
  lines: CorridorLine[],
  style: CorridorOverlayStyle = {},
): CorridorOverlaySample[] {
  const highlightRoute = style.highlightRoute ?? null;
  const highlightMode = style.highlightMode ?? null;
  const samples: CorridorOverlaySample[] = [];

  for (const line of lines) {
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
    const height = corridorRibbonEllipsoidM(line.mode);
    const path = densifyCorridorPath(line.path, corridorSampleStepM(line.mode));
    const haloAlpha = selected ? 0.7 : dimmed ? 0.12 : line.mode === "bus" ? 0.28 : 0.55;
    const coreAlpha = selected ? 1 : dimmed ? 0.35 : line.mode === "bus" ? 0.72 : 0.96;
    const haloSize = selected
      ? 11
      : line.mode === "bus"
        ? 5.2
        : 8.4;
    const coreSize = selected
      ? 6.2
      : line.mode === "bus"
        ? 3.1
        : 4.6;

    for (const [lng, lat] of path) {
      samples.push({
        lng,
        lat,
        height,
        color: line.color,
        haloSize,
        coreSize,
        haloAlpha,
        coreAlpha,
      });
    }
  }

  return samples;
}

export function syncCorridorOverlay(
  Cesium: CesiumNS,
  collection: import("cesium").PointPrimitiveCollection,
  lines: CorridorLine[],
  style: CorridorOverlayStyle = {},
): void {
  collection.removeAll();
  const scaleByDistance = new Cesium.NearFarScalar(500, 1.45, 9000, 0.62);

  for (const sample of corridorOverlaySamples(lines, style)) {
    const position = Cesium.Cartesian3.fromDegrees(
      sample.lng,
      sample.lat,
      sample.height,
    );
    const color = Cesium.Color.fromCssColorString(sample.color);
    collection.add({
      position,
      pixelSize: sample.haloSize,
      color: color.withAlpha(sample.haloAlpha),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      scaleByDistance,
    });
    collection.add({
      position,
      pixelSize: sample.coreSize,
      color: color.withAlpha(sample.coreAlpha),
      outlineColor: Cesium.Color.fromCssColorString("#0b1016").withAlpha(0.55),
      outlineWidth: 1,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      scaleByDistance,
    });
  }
}
