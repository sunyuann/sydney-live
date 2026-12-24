import type { Aircraft } from "@/lib/flights";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { HarbourVessel } from "@/lib/vessels";
import {
  documentHidden,
  interpolateFix,
  prefersReducedMotion,
} from "./interpolate";

type Listener = () => void;

interface FlightTrack {
  from: Aircraft;
  to: Aircraft;
  startedAt: number;
  durationMs: number;
}

interface ShipTrack {
  from: HarbourVessel;
  to: HarbourVessel;
  startedAt: number;
  durationMs: number;
}

/**
 * Client motion store. Interpolation stays in refs / RAF — React only
 * sees throttled snapshots for HUD and inspectors.
 */
class MotionStore {
  vehicles: GlideVehicle[] = [];
  aircraft: Aircraft[] = [];
  ships: HarbourVessel[] = [];
  private listeners = new Set<Listener>();
  private flightTracks = new Map<string, FlightTrack>();
  private shipTracks = new Map<string, ShipTrack>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(): void {
    for (const listener of this.listeners) listener();
  }

  setVehicles(vehicles: GlideVehicle[]): void {
    this.vehicles = vehicles;
    this.emit();
  }

  pushAircraft(next: Aircraft[], at = performance.now(), durationMs = 18_000): void {
    const seen = new Set<string>();
    for (const craft of next) {
      seen.add(craft.id);
      const prev = this.flightTracks.get(craft.id);
      if (!prev) {
        this.flightTracks.set(craft.id, {
          from: craft,
          to: craft,
          startedAt: at,
          durationMs,
        });
        continue;
      }
      const sampled = this.sampleFlight(prev, at);
      this.flightTracks.set(craft.id, {
        from: sampled,
        to: craft,
        startedAt: at,
        durationMs,
      });
    }
    for (const id of this.flightTracks.keys()) {
      if (!seen.has(id)) this.flightTracks.delete(id);
    }
  }

  pushShips(next: HarbourVessel[], at = performance.now(), durationMs = 8_000): void {
    const seen = new Set<string>();
    for (const ship of next) {
      const id = String(ship.mmsi);
      seen.add(id);
      const prev = this.shipTracks.get(id);
      if (!prev) {
        this.shipTracks.set(id, {
          from: ship,
          to: ship,
          startedAt: at,
          durationMs,
        });
        continue;
      }
      const sampled = this.sampleShip(prev, at);
      this.shipTracks.set(id, {
        from: sampled,
        to: ship,
        startedAt: at,
        durationMs,
      });
    }
    for (const id of this.shipTracks.keys()) {
      if (!seen.has(id)) this.shipTracks.delete(id);
    }
  }

  sampleAircraft(at = performance.now()): Aircraft[] {
    if (prefersReducedMotion() || documentHidden()) {
      this.aircraft = [...this.flightTracks.values()].map((track) => track.to);
      return this.aircraft;
    }
    this.aircraft = [...this.flightTracks.values()].map((track) =>
      this.sampleFlight(track, at),
    );
    return this.aircraft;
  }

  sampleShips(at = performance.now()): HarbourVessel[] {
    if (prefersReducedMotion() || documentHidden()) {
      this.ships = [...this.shipTracks.values()].map((track) => track.to);
      return this.ships;
    }
    this.ships = [...this.shipTracks.values()].map((track) =>
      this.sampleShip(track, at),
    );
    return this.ships;
  }

  private sampleFlight(track: FlightTrack, at: number): Aircraft {
    const elapsedMs = Math.max(0, at - track.startedAt);
    const t = Math.min(1, elapsedMs / track.durationMs);
    const fromSpeed =
      track.from.speedKt != null ? track.from.speedKt * 0.514444 : null;
    const toSpeed = track.to.speedKt != null ? track.to.speedKt * 0.514444 : null;
    const fix = interpolateFix(
      {
        lng: track.from.lng,
        lat: track.from.lat,
        headingDeg: track.from.headingDeg,
        speedMps: fromSpeed,
      },
      {
        lng: track.to.lng,
        lat: track.to.lat,
        headingDeg: track.to.headingDeg,
        speedMps: toSpeed,
      },
      t,
      elapsedMs / 1000,
      12_000,
    );
    return {
      ...track.to,
      lng: fix.lng,
      lat: fix.lat,
      headingDeg: fix.headingDeg,
    };
  }

  private sampleShip(track: ShipTrack, at: number): HarbourVessel {
    const elapsedMs = Math.max(0, at - track.startedAt);
    const t = Math.min(1, elapsedMs / track.durationMs);
    const fromSpeed =
      track.from.sogKn != null ? track.from.sogKn * 0.514444 : null;
    const toSpeed = track.to.sogKn != null ? track.to.sogKn * 0.514444 : null;
    const heading = track.to.headingDeg ?? track.to.cogDeg;
    const fromHeading = track.from.headingDeg ?? track.from.cogDeg;
    const fix = interpolateFix(
      {
        lng: track.from.lon,
        lat: track.from.lat,
        headingDeg: fromHeading,
        speedMps: fromSpeed,
      },
      {
        lng: track.to.lon,
        lat: track.to.lat,
        headingDeg: heading,
        speedMps: toSpeed,
      },
      t,
      elapsedMs / 1000,
      1500,
    );
    return {
      ...track.to,
      lon: fix.lng,
      lat: fix.lat,
      headingDeg: fix.headingDeg,
    };
  }
}

export const motionStore = new MotionStore();
