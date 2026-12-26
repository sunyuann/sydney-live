import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ServerCache } from "@/lib/serverCache";
import { SUNSET_SPOTS } from "./catalog";
import { DEFAULT_CATCH_ORIGIN, roughTravelMinutes } from "./origin";
import { reachabilityForSpot } from "./reachability";
import {
  allowTripRequest,
  buildTripPlannerUrl,
  cacheKeyForTrip,
  formatCoordName,
  parseOriginQuery,
  parseTripPlannerResponse,
  planTripToSpot,
  planTripsFromOrigin,
  resetTripPlannerState,
  sydneyTripClock,
} from "./tripPlanner";

const FAST_JOURNEY = {
  duration: 2460,
  interchanges: 1,
  legs: [
    {
      duration: 480,
      origin: { departureTimePlanned: "2026-12-26T08:10:00Z" },
      destination: { arrivalTimePlanned: "2026-12-26T08:18:00Z" },
      transportation: { product: { class: 99, name: "footpath" } },
    },
    {
      duration: 720,
      origin: {
        departureTimePlanned: "2026-12-26T08:20:00Z",
        departureTimeEstimated: "2026-12-26T08:21:00Z",
      },
      destination: {
        arrivalTimePlanned: "2026-12-26T08:32:00Z",
        arrivalTimeEstimated: "2026-12-26T08:33:00Z",
      },
      transportation: {
        number: "T1",
        disassembledName: "T1",
        product: { class: 1, name: "Train" },
      },
    },
    {
      duration: 300,
      origin: { departureTimePlanned: "2026-12-26T08:36:00Z" },
      destination: { arrivalTimePlanned: "2026-12-26T08:41:00Z" },
      transportation: {
        disassembledName: "F1",
        product: { class: 9, name: "Ferry" },
      },
    },
    {
      duration: 360,
      destination: {
        arrivalTimePlanned: "2026-12-26T08:51:00Z",
        arrivalTimeEstimated: "2026-12-26T08:51:00Z",
      },
      transportation: { product: { class: 100, name: "Walk" } },
    },
  ],
};

const SLOW_JOURNEY = {
  duration: 4200,
  interchanges: 0,
  legs: [
    {
      duration: 4200,
      destination: { arrivalTimePlanned: "2026-12-26T09:20:00Z" },
      transportation: { product: { class: 5, name: "Bus" }, disassembledName: "333" },
    },
  ],
};

const FIXTURE = { journeys: [SLOW_JOURNEY, FAST_JOURNEY] };

describe("TfNSW Trip Planner query", () => {
  it("uses official coord rapidJSON parameters", () => {
    const url = new URL(
      buildTripPlannerUrl({
        originLat: -33.88408,
        originLng: 151.20629,
        destLat: -33.8595,
        destLng: 151.2225,
        at: new Date("2026-12-26T08:10:00.000Z"),
      }),
    );
    assert.equal(url.origin + url.pathname, "https://api.transport.nsw.gov.au/v1/tp/trip");
    assert.equal(url.searchParams.get("outputFormat"), "rapidJSON");
    assert.equal(url.searchParams.get("coordOutputFormat"), "EPSG:4326");
    assert.equal(url.searchParams.get("depArrMacro"), "dep");
    assert.equal(url.searchParams.get("type_origin"), "coord");
    assert.equal(url.searchParams.get("type_destination"), "coord");
    assert.equal(url.searchParams.get("name_origin"), "151.206290:-33.884080:EPSG:4326");
    assert.equal(url.searchParams.get("name_destination"), "151.222500:-33.859500:EPSG:4326");
    assert.equal(url.searchParams.get("TfNSWTR"), "true");
    assert.equal(url.searchParams.get("calcNumberOfTrips"), "3");
    assert.equal(formatCoordName(151.20629, -33.88408), "151.206290:-33.884080:EPSG:4326");
    const clock = sydneyTripClock(new Date("2026-12-26T08:10:00.000Z"));
    assert.equal(clock.itdDate, "20261226");
    assert.equal(clock.itdTime, "1910");
  });
});

describe("TfNSW Trip Planner parsing", () => {
  it("picks the fastest journey and summarises walk + train + ferry", () => {
    const parsed = parseTripPlannerResponse(FIXTURE);
    assert.ok(parsed);
    assert.equal(parsed?.durationMinutes, 41);
    assert.equal(parsed?.walkMinutes, 14);
    assert.equal(parsed?.ptMinutes, 17);
    assert.equal(parsed?.modesSummary, "walk + train + ferry + walk");
    assert.equal(parsed?.arrivalAt, "2026-12-26T08:51:00Z");
    assert.equal(parsed?.legs[1]?.label, "T1");
    assert.equal(parsed?.legs[2]?.mode, "ferry");
  });

  it("returns null when TfNSW has no itinerary", () => {
    assert.equal(parseTripPlannerResponse({ journeys: [] }), null);
    assert.equal(parseTripPlannerResponse({ error: "no trips" }), null);
    assert.equal(parseTripPlannerResponse(null), null);
  });
});

describe("TfNSW Trip Planner cache and fallback", () => {
  it("falls back to a detour estimate when the API key is absent", async () => {
    resetTripPlannerState();
    const origin = { lat: -33.87, lng: 151.21 };
    const payload = await planTripsFromOrigin({
      ...origin,
      apiKey: null,
      spots: [SUNSET_SPOTS[0]!],
    });
    assert.equal(payload.keyed, false);
    assert.equal(payload.source, "estimate");
    assert.equal(payload.trips[0]?.source, "estimate");
    assert.equal(payload.trips[0]?.trip, null);
    assert.ok((payload.trips[0]?.fallbackMinutes ?? 0) >= 8);
    assert.ok(roughTravelMinutes(4.2) >= 8);
  });

  it("caches a successful TfNSW response and reuses it", async () => {
    resetTripPlannerState();
    const cache = new ServerCache(8);
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return new Response(JSON.stringify(FIXTURE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const origin = { lat: -33.8688, lng: 151.2093 };
    const spot = SUNSET_SPOTS[0]!;
    const first = await planTripToSpot(origin, spot, {
      ...origin,
      apiKey: "test-key",
      fetchImpl,
      cache,
      now: 1_000,
    });
    const second = await planTripToSpot(origin, spot, {
      ...origin,
      apiKey: "test-key",
      fetchImpl,
      cache,
      now: 20_000,
    });
    assert.equal(first.source, "tfnsw");
    assert.equal(first.trip?.durationMinutes, 41);
    assert.equal(second.source, "tfnsw");
    assert.equal(calls, 1);
    assert.equal(
      cacheKeyForTrip(origin.lat, origin.lng, spot.lat, spot.lng),
      cacheKeyForTrip(origin.lat + 0.00001, origin.lng, spot.lat, spot.lng),
    );
  });

  it("falls back when TfNSW errors, times out, or returns no journey", async () => {
    resetTripPlannerState();
    const origin = { lat: -33.8688, lng: 151.2093 };
    const spot = SUNSET_SPOTS[8]!;
    const erroring: typeof fetch = async () =>
      new Response("nope", { status: 503 });
    const failed = await planTripToSpot(origin, spot, {
      ...origin,
      apiKey: "test-key",
      fetchImpl: erroring,
      cache: new ServerCache(4),
    });
    assert.equal(failed.source, "estimate");
    assert.match(failed.reason ?? "", /503/);

    const empty: typeof fetch = async () =>
      new Response(JSON.stringify({ journeys: [] }), { status: 200 });
    const none = await planTripToSpot(origin, spot, {
      ...origin,
      apiKey: "test-key",
      fetchImpl: empty,
      cache: new ServerCache(4),
    });
    assert.equal(none.source, "estimate");
    assert.match(none.reason ?? "", /No TfNSW itinerary/);
  });

  it("rate-limits repeated trip lookups from the same client", () => {
    resetTripPlannerState();
    for (let i = 0; i < 24; i += 1) {
      assert.equal(allowTripRequest("client-a", 1_000 + i), true);
    }
    assert.equal(allowTripRequest("client-a", 1_100), false);
    assert.equal(allowTripRequest("client-b", 1_100), true);
  });

  it("uses live TfNSW minutes in Catch reachability when a journey is present", () => {
    const parsed = parseTripPlannerResponse(FIXTURE);
    const spot = SUNSET_SPOTS[0]!;
    const live = reachabilityForSpot(spot, {
      msToGoldenHour: 90 * 60_000,
      msToSunset: 140 * 60_000,
      origin: {
        name: "Your location",
        lat: -33.87,
        lng: 151.21,
        source: "user",
      },
      trips: { [spot.id]: parsed },
    });
    assert.equal(live.routingSource, "tfnsw");
    assert.equal(live.roughEstimate, false);
    assert.equal(live.totalMinutes, 41);
    assert.match(live.summary, /live TfNSW trip/);

    const fallback = reachabilityForSpot(spot, {
      msToGoldenHour: 90 * 60_000,
      msToSunset: 140 * 60_000,
      origin: {
        name: "Your location",
        lat: DEFAULT_CATCH_ORIGIN.lat,
        lng: DEFAULT_CATCH_ORIGIN.lng,
        source: "user",
      },
    });
    assert.equal(fallback.routingSource, "estimate");
    assert.equal(fallback.roughEstimate, true);
    assert.match(fallback.summary, /rough trip/);
  });

  it("rejects invalid origin coordinates", () => {
    assert.equal(parseOriginQuery("nope", "151.2"), null);
    assert.deepEqual(parseOriginQuery("-33.86", "151.21"), {
      lat: -33.86,
      lng: 151.21,
    });
  });
});
