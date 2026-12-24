import type { TimeOfDay } from "@/lib/cityMood";
import {
  corridorLines,
  mergeFerryCorridors,
} from "@/lib/transit/corridors";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import { corridorHudStrokes, type CorridorHudStroke } from "./corridorOverlay";

/** Latest Lines toggle, written during render so the Cesium postRender loop cannot miss it. */
let corridorLinesVisible = false;

export function setCorridorLinesVisible(visible: boolean): void {
  corridorLinesVisible = visible;
}

export function getCorridorLinesVisible(): boolean {
  return corridorLinesVisible;
}

export function corridorStrokesForPaint(
  visibility: ModeVisibility,
  linesVisible: boolean,
  highlightRoute: string | null,
  highlightMode: TransitMode | null,
  timeOfDay: TimeOfDay,
): CorridorHudStroke[] {
  const rawLines = corridorLines(visibility);
  const ferryHighlight = Boolean(
    highlightRoute &&
      rawLines.some(
        (line) =>
          line.mode === "ferry" &&
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            highlightMode ?? line.mode,
          ),
      ),
  );
  const displayLines =
    linesVisible && !ferryHighlight ? mergeFerryCorridors(rawLines) : rawLines;
  return corridorHudStrokes(displayLines, {
    highlightRoute,
    highlightMode,
    timeOfDay,
    linesVisible,
  });
}
