export interface TransitHub {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** TfNSW GTFS / Trip Planner Global ID (TSN parent). */
  stopId?: string;
}

/**
 * Curated major hubs — pins stay opt-in so default Live stays calm.
 * IDs are GTFS parent / Global IDs from TfNSW stops.txt and Trip Planner docs:
 * Central 200060, Circular Quay 200020, Town Hall 200070, Wynyard 200080,
 * Martin Place 200030, Chatswood 206710, Parramatta 215020,
 * Barangaroo Wharf 1 2000441, Manly Wharf parent 209573.
 */
export const SYDNEY_HUBS: TransitHub[] = [
  { id: "central", name: "Central", lat: -33.8832, lng: 151.2069, stopId: "200060" },
  { id: "circular-quay", name: "Circular Quay", lat: -33.861, lng: 151.2108, stopId: "200020" },
  { id: "town-hall", name: "Town Hall", lat: -33.8732, lng: 151.2069, stopId: "200070" },
  { id: "wynyard", name: "Wynyard", lat: -33.8659, lng: 151.2057, stopId: "200080" },
  { id: "martin-place", name: "Martin Place", lat: -33.8678, lng: 151.211, stopId: "200030" },
  { id: "chatswood", name: "Chatswood", lat: -33.797, lng: 151.1806, stopId: "206710" },
  { id: "parramatta", name: "Parramatta", lat: -33.8175, lng: 151.005, stopId: "215020" },
  { id: "barangaroo", name: "Barangaroo", lat: -33.8644, lng: 151.2016, stopId: "2000441" },
  { id: "manly", name: "Manly Wharf", lat: -33.8004, lng: 151.284, stopId: "209573" },
];
