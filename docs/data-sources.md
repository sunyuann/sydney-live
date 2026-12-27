# Data sources

Every live feed is proxied through `src/app/api/`. The browser calls same-origin routes. Server code holds `TFNSW_API_KEY`, caches upstreams, and returns JSON (or a JPEG for camera stills).

HTTP responses use `Cache-Control: no-store, max-age=0`. Freshness is the server TTL below.

Signup pointers (no secrets in this repo):

- TfNSW: [opendata.transport.nsw.gov.au](https://opendata.transport.nsw.gov.au/) → Profile → API Tokens
- Cesium ion: [ion.cesium.com/tokens](https://ion.cesium.com/tokens)

## Environment

| Variable | Scope | Purpose |
| --- | --- | --- |
| `TFNSW_API_KEY` | Server only | GTFS-RT, Trip Planner, stop finder, traffic, Park&Ride |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | Build-time / browser | Preferred public Cesium ion token |
| `NEXT_PUBLIC_CESIUM_TOKEN` | Build-time / browser | Alternate public Cesium token |
| `CESIUM_ION_TOKEN` | Server | Forwarded by `/api/scene` when no public token is set |

## Cache primitives

- **`ServerCache`**: TTL, stale window (default 4× TTL), timeout 5–8 s, coalesce, last-good.
- **`TtlCache`**: in-memory TTL; many getters `peek()` the last snapshot on failure.

## Route catalog

### `GET /api/scene`

Capability flags for the HUD. No upstream.

| | |
| --- | --- |
| Returns | `{ cesium, cesiumIonToken, tfnsw }` |
| Auth | Reads env only. Never returns `TFNSW_API_KEY`. |
| Cache | None |
| Fallback | Missing tokens → `false` / `null` |

Cesium uses the token with `Cesium.createGooglePhotorealistic3DTileset()`.

### `GET /api/weather`

| | |
| --- | --- |
| Upstream | `https://api.open-meteo.com/v1/forecast` (Sydney current conditions) |
| Auth | Keyless |
| Server cache | 5 min TTL, 30 min stale |
| Fallback | Demo weather. `?force=rain\|cloud\|clear` pins a demo snapshot. |
| Attribution | Open-Meteo |

### `GET /api/sunset`

| | |
| --- | --- |
| Upstream | Open-Meteo cloud layers + SunCalc clocks |
| Auth | Keyless |
| Server cache | 10 min TTL, 40 min stale |
| Fallback | Demo sunset. `?force=epic\|poor\|clear` pins demo clouds. |
| Score | `scoreSunsetFromClouds` — low thick cloud scores poor; broken mid/high with an open west scores high |

### `GET /api/sky`

| | |
| --- | --- |
| Upstream | `https://api.open-meteo.com/v1/forecast` (2-day Sydney sky) |
| Auth | Keyless |
| Server cache | 8 min (`TtlCache`) |
| Fallback | Demo sky |
| Attribution | Open-Meteo |

Sunrise and sunset share the `/100` grade bands in `src/lib/sky/grade.ts`: Poor &lt; 35, Fair ≥ 35, Good ≥ 55, Great ≥ 70, Epic ≥ 85.

### `GET /api/marine`

| | |
| --- | --- |
| Upstream | `https://marine-api.open-meteo.com/v1/marine` plus Open-Meteo forecast for harbour wind |
| Auth | Keyless |
| Server cache | 10 min TTL, 40 min stale |
| Fallback | Demo marine |
| Notes | Live payloads set `modelled: true` |

### `GET /api/spots`

| | |
| --- | --- |
| Upstream | Curated catalog + sunset clocks (Open-Meteo via `/api/sunset` path) |
| Auth | Keyless |
| Query | `?force=make\|miss` (QA) |
| Fallback | Curated times even if sunset clocks fail |
| Origin | Circular Quay / CBD until the user opts in |

### `GET /api/spots/trips?lat=&lng=`

| | |
| --- | --- |
| Upstream | `https://api.transport.nsw.gov.au/v1/tp/trip` |
| Auth | `TFNSW_API_KEY` for live itineraries |
| Server cache | 2 min TTL, 8 min stale, concurrency 3 |
| Rate limit | 24 requests / client IP / 60 s → HTTP 429 |
| Fallback | `source: "estimate"` with rough travel minutes (`ROUGH_DETOUR_FACTOR = 1.58`, `ROUGH_EFFECTIVE_KMH = 16`) |

### `GET /api/transit`

| | |
| --- | --- |
| Upstream | TfNSW GTFS-RT vehicle positions (table below) + `v2/gtfs/alerts/all` + trip updates |
| Auth | No key → demo simulator (`keyed: false`). With key → live. |
| Server cache | Snapshot 8 s, stale serve up to 45 s; per-feed TTLs 12–18 s; feed error hold 120 s; alerts refresh 30 s |
| Fallback | Demo overlay and `networkHealth: "degraded"` if keyed feeds all fail |
| Filter | Greater Sydney bbox |

**Vehicle position URLs** (`https://api.transport.nsw.gov.au`). Prefer v2 where documented; retry v1 on HTTP 400/404.

| Feed | Mode | Order |
| --- | --- | --- |
| sydneytrains | train | `/v2/gtfs/vehiclepos/sydneytrains` → v1 |
| nswtrains | nsw_train | `/v1/gtfs/vehiclepos/nswtrains` |
| metro | metro | `/v2/gtfs/vehiclepos/metro` → v1 |
| lightrail-innerwest | light_rail | v2 → v1 innerwest → `/v1/gtfs/vehiclepos/lightrail` |
| lightrail-cbdandsoutheast | light_rail | `/v1/gtfs/vehiclepos/lightrail/cbdandsoutheast` → combined `/v1/gtfs/realtime/lightrail/cbdandsoutheast` if positions are empty |
| lightrail-parramatta | light_rail | `/v1/gtfs/vehiclepos/lightrail/parramatta` |
| ferries | ferry | `/v1/gtfs/vehiclepos/ferries/sydneyferries` → `/v1/gtfs/vehiclepos/ferries` |
| buses | bus | `/v1/gtfs/vehiclepos/buses` |

Sydney Trains positions are track-circuit based, so bearing and speed are often missing; the client may infer motion from consecutive polls.

Corridor overlay attribution: **© OpenStreetMap contributors**.

### `GET /api/transit/delays`

| | |
| --- | --- |
| Upstream | TfNSW GTFS-RT trip updates (v2 then v1, same mode paths as vehicle positions) |
| Auth | `TFNSW_API_KEY` |
| Server cache | 15 s TTL, 90 s stale |
| Notes | Merged into `/api/transit`. The React app does not poll this route directly. |

### `GET /api/transit/departures?hub=`

| | |
| --- | --- |
| Upstream | `https://api.transport.nsw.gov.au/v1/tp/departure_mon` |
| Auth | `TFNSW_API_KEY` |
| Server cache | 20 s TTL, 90 s stale |
| Default hub | `central` |
| Fallback | `status: "unavailable"` |
| Hubs | `central`, `circular-quay`, `town-hall`, `wynyard`, `martin-place`, `chatswood`, `parramatta`, `barangaroo`, `manly` |

### `GET /api/transit/stop-name?id=`

| | |
| --- | --- |
| Upstream | Curated catalog, then `https://api.transport.nsw.gov.au/v1/tp/stop_finder` |
| Auth | Catalog works keyless; remote resolve needs `TFNSW_API_KEY` |
| Server cache | 24 h TTL, 7 d stale |
| Fallback | Omit the stop row rather than show a raw ID |

### `GET /api/alerts`

| | |
| --- | --- |
| Upstream | TfNSW GTFS-RT alerts per mode (v2 then v1): sydneytrains, metro, ferries, lightrail |
| Auth | `TFNSW_API_KEY` |
| Server cache | 45 s |
| Fallback | Empty list + needs-key / stale reason |

### `GET /api/parkride`

| | |
| --- | --- |
| Upstream | `https://api.transport.nsw.gov.au/v1/carpark/full-list`, then `v1/carpark`, then per-facility |
| Auth | `TFNSW_API_KEY` |
| Server cache | 90 s |
| Fallback | Unavailable / stale facilities |

### `GET /api/traffic`

| | |
| --- | --- |
| Upstream | `https://api.transport.nsw.gov.au/v1/live/cameras` and `/v1/live/hazards/{incident\|roadwork\|majorevent\|flood\|fire}/open` |
| Auth | `TFNSW_API_KEY` |
| Server cache | 90 s |
| Fallback | `source: "unavailable"`; stale flag when holding last snapshot |

### `GET /api/traffic/still?id=`

| | |
| --- | --- |
| Upstream | Camera `href` from the traffic snapshot |
| Auth | Same TfNSW key, via the snapshot |
| Returns | JPEG, or JSON 400 / 404 / 502 |
| Cache | Snapshot 90 s; image fetch 8 s, no-store |
| Safety | URL allowlist + JPEG sniff. Still requests send `Referer: https://www.livetraffic.com/`. |

### `GET /api/flights`

| | |
| --- | --- |
| Upstream | `https://api.adsb.lol/v2/lat/-33.8688/lon/151.2093/dist/60` |
| Auth | Keyless. Internal daily cap **420** (adsb.lol ~500/day). Backoff 60 s, 10 min after 429. |
| Server cache | 3 min TTL, 15 min stale; TTL stretches to 10 min after 429 |
| Fallback | Stale cache, then demo flights if the harbour is sparse (&lt; 3 aircraft) |
| Attribution | adsb.lol |

### `GET /api/vessels`

| | |
| --- | --- |
| Upstream | Open Waters AIS SSE `https://ais.openwaters.io/v1/stream?bbox=…&snapshot=1` and snapshot `https://ais.openwaters.io/v1/vessels?bbox=…&max_age=30m` |
| Bbox | Harbour: lat −33.9…−33.8, lon 151.16…151.32 |
| Auth | Keyless |
| Cache | In-process reader; prune after 30 min; stale if last event &gt; 3 min; idle teardown 90 s |
| Fallback | Empty vessel list + reason |
| Attribution | **Open Waters AIS (CC0-1.0)** |

### `GET /api/uv`

| | |
| --- | --- |
| Upstream | `https://uvdata.arpansa.gov.au/xml/uvvalues.xml` |
| Auth | Keyless |
| Server cache | 10 min TTL, 40 min stale |
| Fallback | `source: "unavailable"` |
| Attribution | **UV observations courtesy of ARPANSA** |

### `GET /api/tides`

| | |
| --- | --- |
| Upstream | BoM Fort Denison print page `https://www.bom.gov.au/australia/tides/print.php` (`aac=NSW_TP007`) |
| Auth | Keyless |
| Server cache | 12 h TTL, 36 h stale, keyed by Sydney date |
| Fallback | Empty days + reason |
| Attribution | **Tide predictions © Bureau of Meteorology** |

### `GET /api/stations`

| | |
| --- | --- |
| Upstream | `https://www.bom.gov.au/fwo/IDN60901/IDN60901.{wmo}.json` |
| Stations | Observatory Hill `94768`, Sydney Airport `94767`, Olympic Park `95765` |
| Auth | Keyless |
| Server cache | 10 min TTL, 40 min stale |
| Fallback | Per-station unavailable rows |
| Attribution | **Data © BoM** |

Pin coordinates are curated; BoM JSON lat/lon is rounded to 1 decimal.

### `GET /api/radar`

| | |
| --- | --- |
| Upstream | `https://api.rainviewer.com/public/weather-maps.json`, tiles on the returned host or `tilecache.rainviewer.com` |
| Auth | Keyless |
| Server cache | 5 min TTL, 20 min stale |
| Notes | Past frames only, `maxZoom: 7` |
| Fallback | Empty frames, `source: "unavailable"` |
| Attribution | **Radar © RainViewer** |

### `GET /api/grid`

| | |
| --- | --- |
| Upstream | NEMWeb `DispatchIS_Reports` and `Dispatch_SCADA` zips; AEMO registration list xlsx for fuel mapping |
| Auth | Keyless |
| Server cache | Grid 5 min TTL / 20 min stale; registry 7 d TTL / 21 d stale |
| Fallback | Null metrics, still `attribution: "Data © AEMO"`. DispatchIS summary mix if the workbook is unavailable. |
| Attribution | **Data © AEMO** |

### `GET /api/beaches`

| | |
| --- | --- |
| Upstream | `https://api.beachwatch.nsw.gov.au/public/sites/geojson` |
| Auth | Keyless |
| Server cache | 10 min |
| Fallback | Stale sites or empty list |
| Attribution | Beachwatch NSW |

### `GET /api/sharks`

| | |
| --- | --- |
| Upstream | NSW SharkSmart ArcGIS FeatureServer detections |
| Auth | Keyless |
| Server cache | 15 min TTL, 60 min stale |
| Filter | Sydney bbox, detections newer than 30 days |
| Fallback | `source: "unavailable"`, `render: false` |
| Attribution | **Detections courtesy of NSW SharkSmart** |

### `GET /api/air`

| | |
| --- | --- |
| Upstream | `https://data.airquality.nsw.gov.au/api/Data/get_Observations` and `get_SiteDetails` |
| Auth | Keyless |
| Server cache | 15 min |
| Fallback | Last hourly reading, else empty regions |
| Notes | East / CBD / west PM2.5 |

### `GET /api/rfs`

| | |
| --- | --- |
| Upstream | `https://www.rfs.nsw.gov.au/feeds/majorIncidents.json` |
| Auth | Keyless |
| Server cache | 2 min |
| Fallback | Stale incidents or empty list |
| Filter | Greater Sydney |

## Open-Meteo endpoints

| Use | URL |
| --- | --- |
| Current weather, sunset clouds, sky, harbour wind | `https://api.open-meteo.com/v1/forecast` |
| Waves, SST, sea level | `https://marine-api.open-meteo.com/v1/marine` |

Requests use `timezone=Australia/Sydney`, `cache: "no-store"`, and 8 s timeouts.

## Keyless vs keyed

| Keyless | Needs a key |
| --- | --- |
| Open-Meteo weather / sky / sunset / marine | TfNSW GTFS-RT, Trip Planner, stop finder, traffic stills, Park&Ride, alerts, departures |
| adsb.lol flights | Cesium ion token for Google Photorealistic 3D Tiles |
| Open Waters AIS | |
| BoM stations and Fort Denison tides | |
| ARPANSA UV | |
| AEMO / NEMWeb grid | |
| RainViewer radar | |
| Beachwatch, SharkSmart, Air Quality NSW, NSW RFS | |

## Client poll intervals

See [architecture.md](architecture.md#client-hooks-and-polling). Hidden tabs stretch polls to at least 30 s.

The initial loading screen waits on the first settlement of `/api/scene`, `/api/weather`, `/api/transit`, `/api/sunset`, `/api/sky`, `/api/marine`, and `/api/flights`. Later polls do not bring the overlay back.
