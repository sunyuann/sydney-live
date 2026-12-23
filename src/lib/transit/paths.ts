/**
 * Lightweight corridor polylines for the demo GTFS-RT simulator.
 * Approximate Sydney routes — enough for a convincing live city layer.
 */

export type LngLat = [number, number];

export interface DemoRoute {
  id: string;
  mode: "train" | "nsw_train" | "metro" | "light_rail" | "ferry" | "bus";
  route: string;
  destination: string;
  path: LngLat[];
  /** Vehicles spawned on this corridor */
  count: number;
  /** Nominal speed m/s */
  speed: number;
}

/** Sample a path at normalized t ∈ [0,1], wrapping. */
export function samplePath(
  path: LngLat[],
  t: number,
): { lng: number; lat: number; bearing: number } {
  if (path.length < 2) {
    const [lng, lat] = path[0] ?? [151.21, -33.86];
    return { lng, lat, bearing: 0 };
  }
  const u = ((t % 1) + 1) % 1;
  const segCount = path.length - 1;
  const scaled = u * segCount;
  const i = Math.min(segCount - 1, Math.floor(scaled));
  const f = scaled - i;
  const a = path[i]!;
  const b = path[i + 1]!;
  const lng = a[0] + (b[0] - a[0]) * f;
  const lat = a[1] + (b[1] - a[1]) * f;
  const bearing =
    ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360;
  return { lng, lat, bearing };
}

export const DEMO_ROUTES: DemoRoute[] = [
  {
    id: "t1-north",
    mode: "train",
    route: "T1",
    destination: "Hornsby via North Shore",
    count: 14,
    speed: 18,
    path: [
      [151.2065, -33.884],
      [151.207, -33.875],
      [151.2068, -33.867],
      [151.2075, -33.861],
      [151.2118, -33.8523],
      [151.2105, -33.84],
      [151.205, -33.825],
      [151.198, -33.81],
      [151.185, -33.795],
      [151.17, -33.78],
    ],
  },
  {
    id: "t2-inner-west",
    mode: "train",
    route: "T2",
    destination: "Parramatta",
    count: 8,
    speed: 17,
    path: [
      [151.2065, -33.884],
      [151.19, -33.883],
      [151.17, -33.88],
      [151.15, -33.875],
      [151.12, -33.868],
      [151.08, -33.86],
      [151.04, -33.85],
      [151.005, -33.817],
    ],
  },
  {
    id: "t3-bankstown",
    mode: "train",
    route: "T3",
    destination: "Liverpool via Bankstown",
    count: 7,
    speed: 16,
    path: [
      [151.2065, -33.884],
      [151.19, -33.895],
      [151.16, -33.91],
      [151.12, -33.918],
      [151.08, -33.92],
      [151.03, -33.917],
    ],
  },
  {
    id: "t9-northern",
    mode: "train",
    route: "T9",
    destination: "Hornsby via Strathfield",
    count: 7,
    speed: 18,
    path: [
      [151.2065, -33.884],
      [151.19, -33.875],
      [151.17, -33.868],
      [151.15, -33.85],
      [151.12, -33.83],
      [151.10, -33.80],
    ],
  },
  {
    id: "t4-east",
    mode: "train",
    route: "T4",
    destination: "Bondi Junction",
    count: 10,
    speed: 16,
    path: [
      [151.2065, -33.884],
      [151.211, -33.878],
      [151.22, -33.873],
      [151.227, -33.87],
      [151.235, -33.868],
      [151.247, -33.891],
    ],
  },
  {
    id: "nsw-central-coast",
    mode: "nsw_train",
    route: "CCN",
    destination: "Newcastle via Central Coast",
    count: 6,
    speed: 24,
    path: [
      [151.2065, -33.884],
      [151.207, -33.84],
      [151.18, -33.78],
      [151.15, -33.70],
      [151.12, -33.60],
      [151.08, -33.48],
    ],
  },
  {
    id: "nsw-south-coast",
    mode: "nsw_train",
    route: "SCO",
    destination: "Kiama",
    count: 5,
    speed: 22,
    path: [
      [151.2065, -33.884],
      [151.18, -33.92],
      [151.12, -34.00],
      [151.05, -34.08],
      [150.98, -34.16],
    ],
  },
  {
    id: "t5-cumberland",
    mode: "train",
    route: "T5",
    destination: "Leppington via Parramatta",
    count: 6,
    speed: 17,
    path: [
      [151.005, -33.817],
      [151.00, -33.84],
      [150.98, -33.87],
      [150.96, -33.91],
      [150.94, -33.95],
    ],
  },
  {
    id: "t7-olympic",
    mode: "train",
    route: "T7",
    destination: "Olympic Park",
    count: 3,
    speed: 14,
    path: [
      [151.07, -33.847],
      [151.068, -33.844],
      [151.069, -33.8475],
    ],
  },
  {
    id: "t8-airport",
    mode: "train",
    route: "T8",
    destination: "Airport & South",
    count: 8,
    speed: 20,
    path: [
      [151.2065, -33.884],
      [151.204, -33.895],
      [151.19, -33.92],
      [151.18, -33.935],
      [151.165, -33.945],
    ],
  },
  {
    id: "metro-nw",
    mode: "metro",
    route: "M1",
    destination: "Tallawong",
    count: 12,
    speed: 22,
    path: [
      [151.207, -33.8845],
      [151.205, -33.87],
      [151.198, -33.855],
      [151.18, -33.84],
      [151.15, -33.82],
      [151.12, -33.8],
      [151.08, -33.78],
      [151.05, -33.76],
    ],
  },
  {
    id: "metro-city",
    mode: "metro",
    route: "M1",
    destination: "Sydenham",
    count: 8,
    speed: 20,
    path: [
      [151.207, -33.8845],
      [151.21, -33.892],
      [151.195, -33.905],
      [151.185, -33.915],
    ],
  },
  {
    id: "l1-dulwich",
    mode: "light_rail",
    route: "L1",
    destination: "Dulwich Hill",
    count: 10,
    speed: 9,
    path: [
      [151.2075, -33.8605],
      [151.2, -33.868],
      [151.19, -33.875],
      [151.175, -33.885],
      [151.16, -33.895],
      [151.145, -33.905],
    ],
  },
  {
    id: "l2-randwick",
    mode: "light_rail",
    route: "L2",
    destination: "Randwick",
    count: 9,
    speed: 10,
    path: [
      [151.2075, -33.8605],
      [151.212, -33.868],
      [151.22, -33.875],
      [151.23, -33.885],
      [151.24, -33.91],
      [151.24, -33.92],
    ],
  },
  {
    id: "l3-juniors",
    mode: "light_rail",
    route: "L3",
    destination: "Juniors Kingsford",
    count: 8,
    speed: 10,
    path: [
      [151.2075, -33.8605],
      [151.212, -33.868],
      [151.22, -33.875],
      [151.225, -33.89],
      [151.228, -33.915],
      [151.227, -33.925],
    ],
  },
  {
    id: "f1-manly",
    mode: "ferry",
    route: "F1",
    destination: "Manly",
    count: 6,
    speed: 8,
    path: [
      [151.2108, -33.861],
      [151.22, -33.85],
      [151.24, -33.84],
      [151.26, -33.825],
      [151.28, -33.81],
      [151.284, -33.8],
    ],
  },
  {
    id: "f2-taronga",
    mode: "ferry",
    route: "F2",
    destination: "Taronga Zoo",
    count: 4,
    speed: 7,
    path: [
      [151.2108, -33.861],
      [151.22, -33.855],
      [151.23, -33.848],
      [151.239, -33.843],
    ],
  },
  {
    id: "f3-parra",
    mode: "ferry",
    route: "F3",
    destination: "Parramatta",
    count: 5,
    speed: 9,
    path: [
      [151.2108, -33.861],
      [151.2, -33.855],
      [151.18, -33.85],
      [151.15, -33.845],
      [151.12, -33.84],
      [151.08, -33.83],
      [151.04, -33.82],
      [151.01, -33.815],
    ],
  },
  {
    id: "f5-watsons",
    mode: "ferry",
    route: "F5",
    destination: "Watsons Bay",
    count: 3,
    speed: 8,
    path: [
      [151.2108, -33.861],
      [151.23, -33.858],
      [151.25, -33.85],
      [151.27, -33.845],
      [151.282, -33.842],
    ],
  },
  {
    id: "f6-neutral",
    mode: "ferry",
    route: "F6",
    destination: "Neutral Bay",
    count: 3,
    speed: 7,
    path: [
      [151.2108, -33.861],
      [151.218, -33.855],
      [151.222, -33.848],
    ],
  },
  {
    id: "f4-pyrmont",
    mode: "ferry",
    route: "F4",
    destination: "Pyrmont Bay",
    count: 4,
    speed: 6,
    path: [
      [151.2108, -33.861],
      [151.205, -33.862],
      [151.198, -33.868],
      [151.195, -33.87],
    ],
  },
  {
    id: "f-barangaroo",
    mode: "ferry",
    route: "F3",
    destination: "Barangaroo",
    count: 3,
    speed: 6,
    path: [
      [151.2108, -33.861],
      [151.206, -33.8604],
      [151.2024, -33.8618],
      [151.2012, -33.8642],
    ],
  },
  {
    id: "bus-george",
    mode: "bus",
    route: "333",
    destination: "North Bondi",
    count: 18,
    speed: 7,
    path: [
      [151.206, -33.882],
      [151.2075, -33.87],
      [151.209, -33.862],
      [151.215, -33.86],
      [151.225, -33.868],
      [151.24, -33.875],
      [151.26, -33.885],
      [151.274, -33.891],
    ],
  },
  {
    id: "bus-broadway",
    mode: "bus",
    route: "370",
    destination: "Leichhardt",
    count: 14,
    speed: 6.5,
    path: [
      [151.207, -33.883],
      [151.2, -33.885],
      [151.19, -33.886],
      [151.175, -33.884],
      [151.16, -33.883],
      [151.15, -33.882],
    ],
  },
  {
    id: "bus-anzac",
    mode: "bus",
    route: "392",
    destination: "Little Bay",
    count: 12,
    speed: 7,
    path: [
      [151.207, -33.884],
      [151.215, -33.89],
      [151.225, -33.9],
      [151.235, -33.915],
      [151.245, -33.93],
      [151.25, -33.945],
    ],
  },
  {
    id: "bus-military",
    mode: "bus",
    route: "E71",
    destination: "Vaucluse",
    count: 10,
    speed: 8,
    path: [
      [151.211, -33.86],
      [151.22, -33.858],
      [151.24, -33.86],
      [151.26, -33.855],
      [151.275, -33.858],
      [151.285, -33.86],
    ],
  },
];
