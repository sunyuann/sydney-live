import type { Vehicle } from "./types";

export interface GlideVehicle extends Vehicle {
  /** Interpolated display position */
  displayLng: number;
  displayLat: number;
  displayBearing: number | null;
}

interface Track {
  from: Vehicle;
  to: Vehicle;
  startedAt: number;
  durationMs: number;
}

/**
 * Smooth glide between polled positions. Avoids jumps/flicker by lerping
 * each vehicle from its previous snapshot toward the latest.
 */
export class VehicleGlider {
  private tracks = new Map<string, Track>();
  private durationMs: number;

  constructor(durationMs = 8000) {
    this.durationMs = durationMs;
  }

  push(vehicles: Vehicle[], at = performance.now()): void {
    const seen = new Set<string>();
    for (const v of vehicles) {
      seen.add(v.id);
      const prev = this.tracks.get(v.id);
      if (!prev) {
        this.tracks.set(v.id, {
          from: v,
          to: v,
          startedAt: at,
          durationMs: this.durationMs,
        });
        continue;
      }
      // Start lerp from current display position
      const t = Math.min(1, (at - prev.startedAt) / prev.durationMs);
      const cur: Vehicle = {
        ...prev.to,
        lng: prev.from.lng + (prev.to.lng - prev.from.lng) * t,
        lat: prev.from.lat + (prev.to.lat - prev.from.lat) * t,
        bearing: lerpBearing(prev.from.bearing, prev.to.bearing, t),
      };
      this.tracks.set(v.id, {
        from: cur,
        to: v,
        startedAt: at,
        durationMs: this.durationMs,
      });
    }
    // Drop vehicles that disappeared
    for (const id of this.tracks.keys()) {
      if (!seen.has(id)) this.tracks.delete(id);
    }
  }

  sample(at = performance.now()): GlideVehicle[] {
    const out: GlideVehicle[] = [];
    for (const track of this.tracks.values()) {
      const t = easeInOut(
        Math.min(1, (at - track.startedAt) / track.durationMs),
      );
      const lng = track.from.lng + (track.to.lng - track.from.lng) * t;
      const lat = track.from.lat + (track.to.lat - track.from.lat) * t;
      const bearing = lerpBearing(track.from.bearing, track.to.bearing, t);
      out.push({
        ...track.to,
        lng,
        lat,
        bearing,
        displayLng: lng,
        displayLat: lat,
        displayBearing: bearing,
      });
    }
    return out;
  }

  clear(): void {
    this.tracks.clear();
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerpBearing(
  a: number | null,
  b: number | null,
  t: number,
): number | null {
  if (a == null && b == null) return null;
  if (a == null) return b;
  if (b == null) return a;
  const diff = ((b - a + 540) % 360) - 180;
  return (a + diff * t + 360) % 360;
}
