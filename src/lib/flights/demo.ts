import type { Aircraft, FlightSnapshot } from "./types";

interface DemoFlight {
  id: string;
  callsign: string;
  type: string;
  registration: string;
  path: [number, number][];
  altitudeM: number;
  speedKt: number;
}

const DEMO_FLIGHTS: DemoFlight[] = [
  {
    id: "demo-qfa1",
    callsign: "QFA551",
    type: "A21N",
    registration: "VH-OGA",
    altitudeM: 1800,
    speedKt: 240,
    path: [
      [151.05, -33.98],
      [151.12, -33.96],
      [151.175, -33.946],
      [151.22, -33.90],
      [151.28, -33.86],
    ],
  },
  {
    id: "demo-voo2",
    callsign: "VOZ823",
    type: "B738",
    registration: "VH-YFR",
    altitudeM: 2400,
    speedKt: 260,
    path: [
      [151.34, -33.78],
      [151.30, -33.84],
      [151.24, -33.90],
      [151.19, -33.94],
      [151.175, -33.946],
    ],
  },
  {
    id: "demo-jst3",
    callsign: "JST512",
    type: "A320",
    registration: "VH-VFD",
    altitudeM: 3200,
    speedKt: 280,
    path: [
      [150.92, -33.82],
      [151.02, -33.86],
      [151.10, -33.90],
      [151.175, -33.946],
    ],
  },
  {
    id: "demo-qfa4",
    callsign: "QFA406",
    type: "B789",
    registration: "VH-ZNA",
    altitudeM: 7800,
    speedKt: 420,
    path: [
      [151.42, -33.70],
      [151.36, -33.78],
      [151.30, -33.86],
      [151.24, -33.94],
      [151.16, -34.02],
    ],
  },
  {
    id: "demo-rxa5",
    callsign: "RXA641",
    type: "SF34",
    registration: "VH-ZLX",
    altitudeM: 1500,
    speedKt: 190,
    path: [
      [151.18, -34.08],
      [151.175, -34.00],
      [151.175, -33.946],
    ],
  },
];

function sample(
  path: [number, number][],
  t: number,
): { lng: number; lat: number; heading: number } {
  const u = ((t % 1) + 1) % 1;
  const segCount = path.length - 1;
  const scaled = u * segCount;
  const i = Math.min(segCount - 1, Math.floor(scaled));
  const f = scaled - i;
  const a = path[i]!;
  const b = path[i + 1]!;
  const lng = a[0] + (b[0] - a[0]) * f;
  const lat = a[1] + (b[1] - a[1]) * f;
  const heading =
    ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360;
  return { lng, lat, heading };
}

export function buildDemoFlights(at = Date.now()): FlightSnapshot {
  const tSec = at / 1000;
  const aircraft: Aircraft[] = DEMO_FLIGHTS.map((f, idx) => {
    const lap = 420 + idx * 40;
    const t = (tSec / lap + idx * 0.17) % 1;
    const { lng, lat, heading } = sample(f.path, t);
    return {
      id: f.id,
      callsign: f.callsign,
      type: f.type,
      registration: f.registration,
      lng,
      lat,
      altitudeM: f.altitudeM,
      headingDeg: heading,
      speedKt: f.speedKt,
      vertRateFpm: idx % 2 === 0 ? -640 : 820,
      onGround: false,
    };
  });

  return { at, source: "demo", aircraft };
}
