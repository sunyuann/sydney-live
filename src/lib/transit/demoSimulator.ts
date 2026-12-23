import { DEMO_ROUTES, samplePath } from "./paths";
import type { TransitMode, TransitSnapshot, Vehicle } from "./types";

/** Approximate path length in metres (haversine sum). */
function pathLengthM(path: [number, number][]): number {
  let sum = 0;
  for (let i = 1; i < path.length; i++) {
    const [lng1, lat1] = path[i - 1]!;
    const [lng2, lat2] = path[i]!;
    const R = 6371000;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    sum += 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return Math.max(sum, 1);
}

function hashDelay(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const u = Math.abs(h % 1000) / 1000;
  // ~70% on time, rest late up to ~12 min
  if (u < 0.72) return Math.floor(u * 40);
  if (u < 0.9) return 120 + Math.floor((u - 0.72) * 900);
  return 420 + Math.floor((u - 0.9) * 4000);
}

/**
 * Deterministic demo GTFS-RT-like positions. Zero API keys.
 * Advances along corridors from wall-clock time so clients see motion.
 */
export function simulateDemoVehicles(at = Date.now()): Vehicle[] {
  const vehicles: Vehicle[] = [];
  const tSec = at / 1000;

  for (const route of DEMO_ROUTES) {
    const len = pathLengthM(route.path);
    const lapSec = len / route.speed;

    for (let i = 0; i < route.count; i++) {
      const id = `demo-${route.id}-${i}`;
      const phase = i / route.count;
      // Slight per-vehicle speed jitter via delay affecting progress
      const delaySec = hashDelay(id);
      const progress =
        (tSec / lapSec + phase + (delaySec > 180 ? 0.002 : 0)) % 1;
      // Alternate direction on even indices for two-way corridors
      const t = i % 2 === 0 ? progress : 1 - progress;
      const { lng, lat, bearing } = samplePath(route.path, t);
      vehicles.push({
        id,
        mode: route.mode,
        route: route.route,
        destination: route.destination,
        lng,
        lat,
        bearing: i % 2 === 0 ? bearing : (bearing + 180) % 360,
        speedKmh: Math.round(route.speed * 3.6),
        delaySec,
        updatedAt: at,
      });
    }
  }

  return vehicles;
}

export function buildDemoSnapshot(at = Date.now()): TransitSnapshot {
  const vehicles = simulateDemoVehicles(at);
  const modes: TransitMode[] = [
    "train",
    "nsw_train",
    "metro",
    "light_rail",
    "ferry",
    "bus",
  ];
  const sources = modes.map((mode) => ({
    id: `demo-${mode}`,
    mode,
    status: "demo" as const,
    vehicleCount: vehicles.filter((v) => v.mode === mode).length,
    updatedAt: at,
  }));

  return {
    at,
    mode: "demo",
    vehicles,
    sources,
    alerts: [
      {
        id: "demo-alert-1",
        source: "demo",
        header: "Demo · weekend trackwork on T1 North Shore",
        description:
          "Realistic placeholder until TFNSW_API_KEY streams live service alerts.",
      },
    ],
    keyed: false,
    networkHealth: "demo",
  };
}
