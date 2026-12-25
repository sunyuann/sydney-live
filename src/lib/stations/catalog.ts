export interface StationCatalogEntry {
  wmo: string;
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
}

/**
 * Precise pin coordinates. BoM JSON lat/lon is rounded to 1 decimal, which
 * would stack Observatory Hill and Sydney Airport on the same point.
 */
export const BOM_STATIONS: StationCatalogEntry[] = [
  {
    wmo: "94768",
    id: "observatory-hill",
    name: "Sydney - Observatory Hill",
    shortName: "Observatory Hill",
    lat: -33.8593,
    lon: 151.2048,
  },
  {
    wmo: "94767",
    id: "sydney-airport",
    name: "Sydney Airport",
    shortName: "Sydney Airport",
    lat: -33.9465,
    lon: 151.1731,
  },
  {
    wmo: "95765",
    id: "olympic-park",
    name: "Sydney Olympic Park",
    shortName: "Olympic Park",
    lat: -33.8338,
    lon: 151.0715,
  },
];

export function stationByWmo(wmo: string): StationCatalogEntry | undefined {
  return BOM_STATIONS.find((station) => station.wmo === wmo);
}
