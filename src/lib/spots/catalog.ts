import type { SunsetSpot } from "./types";

/**
 * Curated west-facing / harbour sunset catches around Sydney.
 * Legs are from Circular Quay / CBD — demo journey planner stand-in.
 */
export const SUNSET_SPOTS: SunsetSpot[] = [
  {
    id: "mrs-macquaries",
    name: "Mrs Macquaries Chair",
    blurb: "Opera House + Bridge silhouette into a western harbour glow.",
    lng: 151.2225,
    lat: -33.8595,
    aspect: "harbour-west",
    zoom: 15.2,
    bufferMinutes: 6,
    legs: [
      { mode: "walk", label: "Walk from Circular Quay", minutes: 22 },
    ],
  },
  {
    id: "observatory-hill",
    name: "Observatory Hill",
    blurb: "High lawn over Walsh Bay — soft west light on the Bridge pylons.",
    lng: 151.2049,
    lat: -33.8594,
    aspect: "harbour-west",
    zoom: 15.4,
    bufferMinutes: 5,
    legs: [
      { mode: "train", label: "Train to Wynyard", minutes: 4 },
      { mode: "walk", label: "Walk up the hill", minutes: 10 },
    ],
  },
  {
    id: "barangaroo-reserve",
    name: "Barangaroo Reserve",
    blurb: "Sandstone headland looking west up the harbour toward the sun.",
    lng: 151.2006,
    lat: -33.8558,
    aspect: "harbour-west",
    zoom: 15.1,
    bufferMinutes: 5,
    legs: [
      { mode: "light_rail", label: "L1 to Barangaroo", minutes: 8 },
      { mode: "walk", label: "Walk the reserve rim", minutes: 8 },
    ],
  },
  {
    id: "balls-head",
    name: "Balls Head Reserve",
    blurb: "North-shore cliff with a clean western water path — few crowds.",
    lng: 151.1965,
    lat: -33.8468,
    aspect: "harbour-west",
    zoom: 14.8,
    bufferMinutes: 8,
    legs: [
      { mode: "train", label: "Train to Waverton", minutes: 12 },
      { mode: "walk", label: "Walk to the lookout", minutes: 14 },
    ],
  },
  {
    id: "blues-point",
    name: "Blues Point Reserve",
    blurb: "Classic Opera House + Bridge postcard with the sun behind the city.",
    lng: 151.2036,
    lat: -33.8489,
    aspect: "harbour-northwest",
    zoom: 15.0,
    bufferMinutes: 7,
    legs: [
      { mode: "train", label: "Train to North Sydney", minutes: 10 },
      { mode: "walk", label: "Walk to Blues Point", minutes: 16 },
    ],
  },
  {
    id: "cremorne-point",
    name: "Cremorne Point",
    blurb: "Ferry ride out, then a tip-of-the-peninsula west-facing lawn.",
    lng: 151.2308,
    lat: -33.8472,
    aspect: "harbour-west",
    zoom: 14.9,
    bufferMinutes: 8,
    legs: [
      { mode: "ferry", label: "Ferry to Cremorne Point", minutes: 18 },
      { mode: "walk", label: "Walk to the tip", minutes: 8 },
    ],
  },
  {
    id: "bradleys-head",
    name: "Bradleys Head",
    blurb: "Taronga side headland — Bridge framed, western sky wide open.",
    lng: 151.2465,
    lat: -33.8532,
    aspect: "harbour-west",
    zoom: 14.6,
    bufferMinutes: 10,
    legs: [
      { mode: "ferry", label: "Ferry to Taronga Zoo", minutes: 15 },
      { mode: "bus", label: "Bus / walk to Bradleys", minutes: 12 },
    ],
  },
  {
    id: "wendy-whiteley",
    name: "Wendy Whiteley’s Garden",
    blurb: "Hidden Lavender Bay slope with harbour glitter toward the west.",
    lng: 151.2078,
    lat: -33.8428,
    aspect: "harbour-west",
    zoom: 15.3,
    bufferMinutes: 7,
    legs: [
      { mode: "train", label: "Train to Milsons Point", minutes: 8 },
      { mode: "walk", label: "Walk into the garden", minutes: 12 },
    ],
  },
  {
    id: "bondi-icebergs",
    name: "Bondi Icebergs",
    blurb: "Ocean cliff facing south-west — late colour over the Pacific rim.",
    lng: 151.2745,
    lat: -33.8915,
    aspect: "ocean-west",
    zoom: 14.7,
    bufferMinutes: 10,
    legs: [
      { mode: "train", label: "Train to Bondi Junction", minutes: 18 },
      { mode: "bus", label: "Bus 333 to Bondi Beach", minutes: 14 },
      { mode: "walk", label: "Walk to the Icebergs", minutes: 6 },
    ],
  },
  {
    id: "dobroyd-head",
    name: "Dobroyd Head",
    blurb: "Manly side headland looking west across Middle Harbour.",
    lng: 151.2632,
    lat: -33.8158,
    aspect: "headland-west",
    zoom: 14.4,
    bufferMinutes: 12,
    legs: [
      { mode: "ferry", label: "Ferry to Manly", minutes: 30 },
      { mode: "bus", label: "Bus toward Dobroyd", minutes: 12 },
      { mode: "walk", label: "Walk the track", minutes: 15 },
    ],
  },
];

export const CATCH_ORIGIN = {
  name: "Circular Quay / CBD",
  lng: 151.2108,
  lat: -33.861,
} as const;
