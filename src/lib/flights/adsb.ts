import type { Aircraft } from "./types";

const ADSB_URL =
  "https://api.adsb.lol/v2/lat/-33.8688/lon/151.2093/dist/60";

interface AdsbAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | string;
  alt_geom?: number;
  track?: number;
  true_heading?: number;
  gs?: number;
  baro_rate?: number;
  geom_rate?: number;
}

interface AdsbResponse {
  ac?: AdsbAircraft[];
}

function altitudeM(ac: AdsbAircraft): { altitudeM: number; onGround: boolean } {
  if (ac.alt_baro === "ground") return { altitudeM: 0, onGround: true };
  const feet =
    typeof ac.alt_baro === "number"
      ? ac.alt_baro
      : typeof ac.alt_geom === "number"
        ? ac.alt_geom
        : 0;
  return { altitudeM: Math.max(0, feet * 0.3048), onGround: false };
}

export async function fetchAdsbLol(): Promise<Aircraft[]> {
  const res = await fetch(ADSB_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
    headers: { Accept: "application/json" },
  });
  if (res.status === 429) {
    throw new Error("ADSB.lol rate limited");
  }
  if (!res.ok) throw new Error(`ADSB.lol HTTP ${res.status}`);

  const data = (await res.json()) as AdsbResponse;
  const aircraft: Aircraft[] = [];
  for (const ac of data.ac ?? []) {
    if (ac.lat == null || ac.lon == null) continue;
    const { altitudeM: alt, onGround } = altitudeM(ac);
    const flight = (ac.flight ?? "").trim();
    const registration = (ac.r ?? "").trim();
    const callsign = flight || registration || "Flight";
    aircraft.push({
      id: ac.hex || `${ac.lat},${ac.lon}`,
      callsign,
      type: (ac.t ?? "").trim(),
      registration,
      lng: ac.lon,
      lat: ac.lat,
      altitudeM: alt,
      headingDeg:
        ac.track != null
          ? Number(ac.track)
          : ac.true_heading != null
            ? Number(ac.true_heading)
            : null,
      speedKt: ac.gs != null ? Math.round(Number(ac.gs)) : null,
      vertRateFpm:
        ac.baro_rate != null
          ? Math.round(Number(ac.baro_rate))
          : ac.geom_rate != null
            ? Math.round(Number(ac.geom_rate))
            : null,
      onGround,
    });
  }
  return aircraft;
}
