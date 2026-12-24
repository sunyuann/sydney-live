export interface TransitHub {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** TfNSW Trip Planner stop id when known. */
  stopId?: string;
}

/** Curated major hubs — pins stay opt-in so default Live stays calm. */
export const SYDNEY_HUBS: TransitHub[] = [
  { id: "central", name: "Central", lat: -33.8832, lng: 151.2069, stopId: "10101100" },
  { id: "circular-quay", name: "Circular Quay", lat: -33.861, lng: 151.2108, stopId: "10102002" },
  { id: "town-hall", name: "Town Hall", lat: -33.8732, lng: 151.2069, stopId: "10101400" },
  { id: "wynyard", name: "Wynyard", lat: -33.8659, lng: 151.2057, stopId: "10101200" },
  { id: "martin-place", name: "Martin Place", lat: -33.8678, lng: 151.211, stopId: "10101331" },
  { id: "chatswood", name: "Chatswood", lat: -33.797, lng: 151.1806, stopId: "206710" },
  { id: "parramatta", name: "Parramatta", lat: -33.8175, lng: 151.005, stopId: "215020" },
  { id: "barangaroo", name: "Barangaroo", lat: -33.8644, lng: 151.2016, stopId: "10111011" },
  { id: "manly", name: "Manly Wharf", lat: -33.8004, lng: 151.284, stopId: "20951" },
];
