import type { TimeOfDay } from "@/lib/cityMood";
import {
  corridorLines,
  mergeFerryCorridors,
} from "@/lib/transit/corridors";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import { corridorHudStrokes, type CorridorHudStroke } from "./corridorOverlay";

/**
 * Shared across HomeClient and the dynamically imported Cesium bundle.
 * A module-level `let` can duplicate across chunks, which left Lines painted
 * after the dock toggle flipped off.
 */
const STORE_KEY = "__sydneyLiveCorridorLinesVisible";

function corridorStore(): { visible: boolean } {
  const g = globalThis as typeof globalThis & {
    [STORE_KEY]?: { visible: boolean };
  };
  if (!g[STORE_KEY]) g[STORE_KEY] = { visible: false };
  return g[STORE_KEY];
}

/** Latest Lines toggle, written during render so the Cesium postRender loop cannot miss it. */
export function setCorridorLinesVisible(visible: boolean): void {
  corridorStore().visible = visible;
}

export function getCorridorLinesVisible(): boolean {
  return corridorStore().visible;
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
