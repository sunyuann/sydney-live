import {
  interpolateFix,
  lerpHeading,
} from "@/lib/motion/interpolate";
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

const MAX_JUMP_M = 1800;

/**
 * Smooth glide between polled positions. Dead-reckons from heading/speed,
 * then lerps toward the latest fix. Large stale jumps snap instead of overshooting.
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
      const t = Math.min(1, (at - prev.startedAt) / prev.durationMs);
      const sampled = this.sampleTrack(prev, at);
      const cur: Vehicle = {
        ...prev.to,
        lng: sampled.lng,
        lat: sampled.lat,
        bearing: sampled.bearing,
      };
      this.tracks.set(v.id, {
        from: cur,
        to: v,
        startedAt: at,
        durationMs: this.durationMs,
      });
      void t;
    }
    for (const id of this.tracks.keys()) {
      if (!seen.has(id)) this.tracks.delete(id);
    }
  }

  sample(at = performance.now()): GlideVehicle[] {
    const out: GlideVehicle[] = [];
    for (const track of this.tracks.values()) {
      const sampled = this.sampleTrack(track, at);
      out.push({
        ...track.to,
        lng: sampled.lng,
        lat: sampled.lat,
        bearing: sampled.bearing,
        displayLng: sampled.lng,
        displayLat: sampled.lat,
        displayBearing: sampled.bearing,
      });
    }
    return out;
  }

  clear(): void {
    this.tracks.clear();
  }

  private sampleTrack(
    track: Track,
    at: number,
  ): { lng: number; lat: number; bearing: number | null } {
    const elapsedMs = Math.max(0, at - track.startedAt);
    const t = Math.min(1, elapsedMs / track.durationMs);
    const fromSpeed =
      track.from.speedKmh != null ? track.from.speedKmh / 3.6 : null;
    const toSpeed = track.to.speedKmh != null ? track.to.speedKmh / 3.6 : null;
    const fix = interpolateFix(
      {
        lng: track.from.lng,
        lat: track.from.lat,
        headingDeg: track.from.bearing,
        speedMps: fromSpeed,
      },
      {
        lng: track.to.lng,
        lat: track.to.lat,
        headingDeg: track.to.bearing,
        speedMps: toSpeed,
      },
      t,
      elapsedMs / 1000,
      MAX_JUMP_M,
    );
    return {
      lng: fix.lng,
      lat: fix.lat,
      bearing: lerpHeading(track.from.bearing, track.to.bearing, t),
    };
  }
}
