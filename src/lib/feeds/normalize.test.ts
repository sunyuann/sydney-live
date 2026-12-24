import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeBeaches } from "../beaches/normalize";
import { normalizeRfsIncidents, rfsIncidentMeta } from "../rfs/normalize";
import {
  isCameraStillImage,
  normalizeCameras,
  normalizeHazards,
} from "../traffic/normalize";
import { harbourChopHeightM } from "../marine/openMeteo";
import { ALERT_MODE_LABEL, interleaveAlertsByMode } from "../alerts/normalize";
import { normalizeParkRide } from "../parkride/normalize";
import { normalizeAirQuality } from "../air/normalize";
import { getTrafficSnapshot } from "../traffic/getTraffic";
import { getParkRideSnapshot } from "../parkride/getParkRide";
import { getAlertsSnapshot } from "../alerts/getAlerts";

describe("Beachwatch / RFS / traffic / Park&Ride / air normalization", () => {
  it("keeps Sydney Beachwatch sites and writes swim guidance", () => {
    const sites = normalizeBeaches({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [151.274, -33.891] },
          properties: {
            id: "bondi",
            siteName: "Bondi Beach",
            latestResult: "Good",
            latestResultRating: 4,
            pollutionForecast: "Unlikely",
            latestResultObservationDate: "2026-12-23T11:00:00+11:00",
          },
        },
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [153.4, -28.6] },
          properties: { id: "goldcoast", siteName: "Far north", latestResult: "Poor" },
        },
      ],
    });
    assert.equal(sites.length, 1);
    assert.equal(sites[0]?.name, "Bondi Beach");
    assert.match(sites[0]?.guidance ?? "", /Good water quality/);
  });

  it("reads RFS GeometryCollection points near Sydney", () => {
    const incidents = normalizeRfsIncidents({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "GeometryCollection",
            geometries: [{ type: "Point", coordinates: [151.08, -33.72] }],
          },
          properties: {
            title: "SEFTON RD, THORNLEIGH",
            category: "Advice",
            guid: "rfs-1",
            description:
              "ALERT LEVEL: Advice <br />LOCATION: SEFTON RD, THORNLEIGH <br />COUNCIL AREA: Hornsby <br />STATUS: Being controlled <br />UPDATED: 24 Dec 2026 16:59",
          },
        },
      ],
    });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.status, "Being controlled");
    assert.equal(incidents[0]?.council, "Hornsby");
    assert.equal(rfsIncidentMeta(incidents[0]!), "Advice · Being controlled");
    assert.equal(
      rfsIncidentMeta({ category: "Not Applicable", status: "Under control" }),
      "Under control",
    );
  });

  it("normalizes traffic cameras and hazards inside the Sydney bbox", () => {
    const cameras = normalizeCameras({
      features: [
        {
          id: "cam-1",
          geometry: { type: "Point", coordinates: [151.21, -33.87] },
          properties: {
            title: "Harbour Bridge",
            view: "Looking south",
            direction: "S",
            region: "SYD_NORTH",
            href: "https://www.livetraffic.com/data/cameras/cam-1.jpg",
          },
        },
      ],
    });
    assert.equal(cameras[0]?.title, "Harbour Bridge");
    const hazards = normalizeHazards(
      {
        features: [
          {
            id: 9,
            geometry: { type: "Point", coordinates: [151.2, -33.86] },
            properties: {
              headline: "CRASH CBD",
              adviceA: "Exercise caution",
              mainCategory: "CRASH",
            },
          },
        ],
      },
      "incident",
    );
    assert.equal(hazards[0]?.kind, "incident");
    assert.match(hazards[0]?.advice ?? "", /Exercise caution/);
  });

  it("computes Park&Ride occupancy percent and spots free", () => {
    const rows = normalizeParkRide([
      {
        facility_id: "6",
        facility_name: "Park&Ride – Tallawong Station",
        spots: "100",
        occupancy: { total: 40 },
        location: { latitude: -33.69, longitude: 150.9 },
      },
    ]);
    assert.equal(rows[0]?.name, "Tallawong Station");
    assert.equal(rows[0]?.free, 60);
    assert.equal(rows[0]?.occupancyPct, 40);
  });

  it("picks hourly PM2.5 and AQI for Sydney East / CBD / West", () => {
    const regions = normalizeAirQuality(
      [
        {
          Site_Id: 33,
          Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
          Value: 9.1,
          HourDescription: "7 pm - 8 pm",
        },
        {
          Site_Id: 33,
          Parameter: { ParameterCode: "AQC", Frequency: "Hourly average" },
          AirQualityCategory: "GOOD",
        },
        {
          Site_Id: 1001,
          Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
          Value: 6.2,
        },
        {
          Site_Id: 919,
          Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
          Value: 7.4,
        },
      ],
      new Map([
        [33, "RANDWICK"],
        [1001, "COOK AND PHILLIP"],
        [919, "PARRAMATTA NORTH"],
      ]),
    );
    assert.equal(regions.length, 3);
    assert.equal(regions[0]?.siteName, "RANDWICK");
    assert.equal(regions[0]?.pm25, 9.1);
    assert.equal(regions[0]?.category, "GOOD");
  });

  it("falls back to the next west station when Parramatta North PM2.5 is missing", () => {
    const regions = normalizeAirQuality(
      [
        {
          Site_Id: 919,
          Parameter: { ParameterCode: "AQC", Frequency: "Hourly average" },
          AirQualityCategory: "GOOD",
        },
        {
          Site_Id: 919,
          Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
          Value: null,
        },
        {
          Site_Id: 107,
          Parameter: { ParameterCode: "PM2.5", Frequency: "Hourly average" },
          Value: 6.5,
          HourDescription: "7 pm - 8 pm",
        },
        {
          Site_Id: 107,
          Parameter: { ParameterCode: "AQC", Frequency: "Hourly average" },
          AirQualityCategory: "GOOD",
        },
      ],
      new Map([
        [919, "PARRAMATTA NORTH"],
        [107, "LIVERPOOL"],
      ]),
    );
    const west = regions.find((region) => region.id === "west");
    assert.equal(west?.siteName, "LIVERPOOL");
    assert.equal(west?.pm25, 6.5);
    assert.equal(west?.category, "GOOD");
  });

  it("treats TfNSW HTML camera pages as unavailable stills", () => {
    assert.equal(isCameraStillImage("text/html", 307), false);
    assert.equal(isCameraStillImage("image/jpeg", 24_000), true);
    assert.equal(ALERT_MODE_LABEL.sydneytrains, "Sydney Trains");
    assert.equal(ALERT_MODE_LABEL.lightrail, "Light Rail");
    const mixed = interleaveAlertsByMode([
      { id: "t1", mode: "sydneytrains", header: "T1", description: "", routes: [] },
      { id: "t2", mode: "sydneytrains", header: "T2", description: "", routes: [] },
      { id: "t3", mode: "sydneytrains", header: "T3", description: "", routes: [] },
      { id: "m1", mode: "metro", header: "M1", description: "", routes: [] },
      { id: "f1", mode: "ferries", header: "F1", description: "", routes: [] },
      { id: "l1", mode: "lightrail", header: "L1", description: "", routes: [] },
    ]);
    assert.deepEqual(
      mixed.map((alert) => alert.id),
      ["t1", "m1", "f1", "l1", "t2", "t3"],
    );
    assert.equal(harbourChopHeightM({ wave_height: 2.9, wind_wave_height: 1.5 }), 1.5);
  });
});

describe("graceful keyed-feed fallbacks", () => {
  it("returns unavailable traffic, Park&Ride, and alerts when the TfNSW key is missing", async () => {
    const previous = process.env.TFNSW_API_KEY;
    delete process.env.TFNSW_API_KEY;
    try {
      const traffic = await getTrafficSnapshot();
      const park = await getParkRideSnapshot();
      const alerts = await getAlertsSnapshot();
      assert.equal(traffic.source, "unavailable");
      assert.equal(traffic.keyed, false);
      assert.equal(park.source, "unavailable");
      assert.equal(alerts.source, "unavailable");
      assert.equal(traffic.cameras.length, 0);
    } finally {
      if (previous != null) process.env.TFNSW_API_KEY = previous;
    }
  });
});
