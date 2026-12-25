import { headingDelta } from "@/lib/motion/interpolate";
import type { Aircraft } from "./types";
import { SYD_AIRPORT, haversineKm } from "./phase";

export const RUNWAY_INFERENCE_NOTE = "Inferred from live tracks & wind";

export type RunwayFlow = "south" | "north" | "cross" | "unknown";

export interface RunwayInference {
  flow: RunwayFlow;
  label: string;
  note: typeof RUNWAY_INFERENCE_NOTE;
  trackCount: number;
  southVotes: number;
  northVotes: number;
  crossVotes: number;
}

const FLOW_LABEL: Record<RunwayFlow, string> = {
  south: "16L/R · South flow",
  north: "34L/R · North flow",
  cross: "07/25 · Cross-runway",
  unknown: "Unknown",
};

const HEADING_SOUTH = 160;
const HEADING_NORTH = 340;
const HEADING_CROSS_A = 69;
const HEADING_CROSS_B = 249;
const ALIGN_DEG = 25;
const NEAR_KM = 15;
const MAX_ALT_M = 6000 * 0.3048;

/** YSSY 16/34 parallels plus the 07/25 cross strip. */
export const SYD_RUNWAY_PATHS: Record<"south" | "north" | "cross", [number, number][][]> = {
  south: [
    [
      [151.168, -33.918],
      [151.177, -33.925],
      [151.189, -33.968],
      [151.196, -33.982],
    ],
    [
      [151.155, -33.92],
      [151.164, -33.928],
      [151.176, -33.97],
      [151.183, -33.984],
    ],
  ],
  north: [
    [
      [151.196, -33.982],
      [151.189, -33.968],
      [151.177, -33.925],
      [151.168, -33.918],
    ],
    [
      [151.183, -33.984],
      [151.176, -33.97],
      [151.164, -33.928],
      [151.155, -33.92],
    ],
  ],
  cross: [
    [
      [151.148, -33.956],
      [151.162, -33.951],
      [151.188, -33.941],
      [151.204, -33.935],
    ],
  ],
};

export function headingAligned(
  headingDeg: number,
  targetDeg: number,
  toleranceDeg = ALIGN_DEG,
): boolean {
  return Math.abs(headingDelta(headingDeg, targetDeg)) <= toleranceDeg;
}

export function windFromSouth(windDirDeg: number): boolean {
  return headingAligned(windDirDeg, 180, 50);
}

export function windFromNorth(windDirDeg: number): boolean {
  return headingAligned(windDirDeg, 0, 50) || headingAligned(windDirDeg, 360, 50);
}

export function windFromEastWest(windDirDeg: number): boolean {
  return headingAligned(windDirDeg, 90, 40) || headingAligned(windDirDeg, 270, 40);
}

function classifyHeading(headingDeg: number): RunwayFlow | null {
  if (headingAligned(headingDeg, HEADING_SOUTH)) return "south";
  if (headingAligned(headingDeg, HEADING_NORTH)) return "north";
  if (
    headingAligned(headingDeg, HEADING_CROSS_A) ||
    headingAligned(headingDeg, HEADING_CROSS_B)
  ) {
    return "cross";
  }
  return null;
}

export function nearbyRunwayTracks(aircraft: Aircraft[]): Aircraft[] {
  return aircraft.filter((craft) => {
    if (craft.headingDeg == null) return false;
    if (craft.altitudeM > MAX_ALT_M) return false;
    const dist = haversineKm(
      craft.lat,
      craft.lng,
      SYD_AIRPORT.lat,
      SYD_AIRPORT.lng,
    );
    return dist <= NEAR_KM;
  });
}

function emptyInference(): RunwayInference {
  return {
    flow: "unknown",
    label: FLOW_LABEL.unknown,
    note: RUNWAY_INFERENCE_NOTE,
    trackCount: 0,
    southVotes: 0,
    northVotes: 0,
    crossVotes: 0,
  };
}

/**
 * Infer YSSY runway flow from nearby low-altitude tracks plus surface wind.
 * Never claims official ATIS — the note stays "Inferred from live tracks & wind".
 */
export function inferYssyRunways(
  aircraft: Aircraft[],
  windDirDeg: number | null,
  windKmh: number | null,
): RunwayInference {
  const nearby = nearbyRunwayTracks(aircraft);
  let southVotes = 0;
  let northVotes = 0;
  let crossVotes = 0;
  for (const craft of nearby) {
    const flow = classifyHeading(craft.headingDeg ?? 0);
    if (flow === "south") southVotes += 1;
    if (flow === "north") northVotes += 1;
    if (flow === "cross") crossVotes += 1;
  }

  let south = southVotes;
  let north = northVotes;
  let cross = crossVotes;
  const wind = windDirDeg;
  const speed = windKmh ?? 0;
  if (wind != null && Number.isFinite(wind)) {
    const weight = speed >= 28 ? 2.2 : speed >= 16 ? 1.5 : 0.8;
    if (windFromSouth(wind)) south += weight;
    else if (windFromNorth(wind)) north += weight;
    else if (windFromEastWest(wind) && speed >= 18) {
      if (crossVotes > 0 || (southVotes === 0 && northVotes === 0)) {
        cross += weight;
      }
    }
  }

  const trackCount = southVotes + northVotes + crossVotes;
  const ranked: { flow: RunwayFlow; score: number }[] = [
    { flow: "south", score: south },
    { flow: "north", score: north },
    { flow: "cross", score: cross },
  ];
  ranked.sort((a, b) => b.score - a.score);
  const best = ranked[0]!;
  const second = ranked[1]!;
  const enoughTracks = trackCount >= 2;
  const windAgrees =
    wind != null &&
    ((best.flow === "south" && windFromSouth(wind)) ||
      (best.flow === "north" && windFromNorth(wind)) ||
      (best.flow === "cross" && windFromEastWest(wind) && speed >= 18));
  const enough =
    best.score >= 1.5 &&
    best.score - second.score >= 0.6 &&
    (enoughTracks || (trackCount >= 1 && windAgrees) || (trackCount === 0 && windAgrees && speed >= 22));

  if (!enough) {
    return {
      ...emptyInference(),
      trackCount,
      southVotes,
      northVotes,
      crossVotes,
    };
  }

  return {
    flow: best.flow,
    label: FLOW_LABEL[best.flow],
    note: RUNWAY_INFERENCE_NOTE,
    trackCount,
    southVotes,
    northVotes,
    crossVotes,
  };
}

export function runwayPathsForFlow(flow: RunwayFlow): [number, number][][] {
  if (flow === "south" || flow === "north" || flow === "cross") {
    return SYD_RUNWAY_PATHS[flow];
  }
  return [...SYD_RUNWAY_PATHS.south, ...SYD_RUNWAY_PATHS.cross];
}

/** Break a path into short dashes for a restrained centreline extension. */
export function dashedRunwayPath(
  path: [number, number][],
  dash = 0.0042,
  gap = 0.0028,
): [number, number][][] {
  if (path.length < 2) return [];
  const dashes: [number, number][][] = [];
  let draw = true;
  let remain = dash;
  let cursor: [number, number] = path[0]!;
  for (let i = 1; i < path.length; i++) {
    const next = path[i]!;
    let dist = Math.hypot(next[0] - cursor[0], next[1] - cursor[1]);
    while (dist > 1e-9) {
      const step = Math.min(remain, dist);
      const t = step / dist;
      const point: [number, number] = [
        cursor[0] + (next[0] - cursor[0]) * t,
        cursor[1] + (next[1] - cursor[1]) * t,
      ];
      if (draw) {
        const last = dashes.at(-1);
        if (last && last.at(-1) === cursor) last.push(point);
        else dashes.push([cursor, point]);
      }
      cursor = point;
      dist -= step;
      remain -= step;
      if (remain <= 1e-9) {
        draw = !draw;
        remain = draw ? dash : gap;
      }
    }
  }
  return dashes.filter((seg) => seg.length >= 2);
}
