# Sydney Live

A real-time window onto the whole of Sydney — photoreal 3D when keyed, MapLibre fallback with zero keys, live weather and sun, all public-transport modes, flights, marine conditions, sunset predictor, and Catch-the-sunset spots.

Stage 1: city map shell.  
Stage 2: live transit.  
Stage 3: live weather (Open-Meteo).  
Stage 4: sunset predictor (score + cloud-layer reason).  
Stage 5: **Catch the sunset** (curated spots + PT reachability).  
Stage 6: **whole-of-Sydney live 3D** (CesiumJS photoreal + flights + marine + time-of-day preview).  
Stage 7: **focused views** — Live, Sky, Roads, Coast, City.  
Stage 8: **live Sydney integrations** — ARPANSA UV, TfNSW delays/departures, Fort Denison tides, RainViewer radar, modelled harbour tide curve, smooth motion, and anti-lag caching.  
Stage 9A: follow camera, radar playback, YSSY runway flow, ambient mode.  
Stage 9B: **AEMO NSW1 grid pulse** and **BoM station wind/gusts**.  
Stage 10A: **clearer Catch timing, unified sky scores, inspect-only clicks, map key, opt-in location**.  
Stage 10B: **24h Sky scrubber, simulated timelapse, and shareable view URLs**.  
Stage 9A: **follow camera, radar playback, inferred YSSY runway flow, and ambient mode**.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run dev` / `npm run build` copy Cesium static assets into `public/cesium` (Turbopack cannot use the old webpack copy plugin).

### Demo mode (default)

No keys required.

- `/api/transit` — demo GTFS-RT simulator (or TfNSW when keyed)
- `/api/weather` — Open-Meteo (demo fallback)
- `/api/sunset` — Open-Meteo cloud layers → sunset score (demo fallback)
- `/api/spots` — curated Catch spots + reachability vs golden hour / sunset
- `/api/spots/trips?lat=&lng=` — TfNSW Trip Planner journeys from a GPS origin (`TFNSW_API_KEY`; rough detour estimate fallback)
- `/api/flights` — ADSB.lol over Sydney (cached; demo/stale fallback)
- `/api/marine` — Open-Meteo Marine for Bondi + Harbour
- `/api/scene` — whether photoreal 3D / TfNSW are configured
- `/api/sky` — sunrise + sunset scores and sun windows (Open-Meteo)
- `/api/traffic` — TfNSW live cameras + hazards (`TFNSW_API_KEY`)
- `/api/beaches` — Beachwatch NSW water quality
- `/api/vessels` — Open Waters AIS harbour ships (CC0-1.0)
- `/api/alerts` — TfNSW GTFS-RT service alerts
- `/api/parkride` — TfNSW Park&Ride occupancy
- `/api/air` — Air Quality NSW hourly PM2.5
- `/api/rfs` — NSW RFS incidents near Sydney
- `/api/uv` — ARPANSA real-time Sydney UV (keyless)
- `/api/tides` — BoM Fort Denison tide predictions (keyless)
- `/api/radar` — RainViewer past-2h radar frames (keyless, max zoom 7)
- `/api/sharks` — NSW SharkSmart detections; Coast renders only recent Sydney records
- `/api/transit/delays` — TfNSW GTFS-RT trip updates (`TFNSW_API_KEY`)
- `/api/transit/departures?hub=` — TfNSW Trip Planner departure board (`TFNSW_API_KEY`)
- `/api/grid` — AEMO NEMweb NSW1 demand, spot price, interchange, fuel mix (keyless)
- `/api/stations` — BoM Observatory Hill, Sydney Airport, Olympic Park observations (keyless)

Without `NEXT_PUBLIC_CESIUM_ION_TOKEN` the MapLibre city shell stays the default. The 3D toggle stays available and explains that photoreal mode lights up once the token is set — never a blank canvas.

### Live keys (optional)

Copy `.env.example` to `.env.local`.

```bash
# Server only — never NEXT_PUBLIC_*
TFNSW_API_KEY=your_tfnsw_key

# Browser-visible Cesium ion token for Google Photorealistic 3D Tiles
NEXT_PUBLIC_CESIUM_ION_TOKEN=your_cesium_ion_token
```

Also accepted for Cesium: `NEXT_PUBLIC_CESIUM_TOKEN`, or server-only `CESIUM_ION_TOKEN` (forwarded to the client by `/api/scene`).

| Key | Where to get it |
| --- | --- |
| `TFNSW_API_KEY` | [TfNSW Open Data Hub](https://opendata.transport.nsw.gov.au/) — sign in → Profile → **API Tokens** → **Create API Token**. One token covers GTFS-RT v1, v2, and Trip Planner. The token is shown once. |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | [Cesium ion tokens](https://ion.cesium.com/tokens) — free Community token |

Restart `npm run dev` after changing `.env.local`. `NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing the Cesium token for production.

When `TFNSW_API_KEY` is set, `/api/transit` streams Sydney Trains, NSW Trains, Metro, Light Rail (Inner West v2, CBD & South East, Parramatta), Ferries (`/v1/gtfs/vehiclepos/ferries/sydneyferries`), Buses, plus service alerts, with ~15s server-side caching. Sydney Trains, Metro, and Inner West Light Rail use GTFS-RT **v2**; the other modes stay on v1. Each feed fails independently and falls back to a documented alternate path on HTTP 400/404. CBD & South East (`/v1/gtfs/vehiclepos/lightrail/cbdandsoutheast`) also retries the combined `/v1/gtfs/realtime/lightrail/cbdandsoutheast` sibling when vehicle positions come back empty. Sydney Trains positions are track-circuit based, so the v2 feed commonly omits `bearing` and `speed`; the inspector shows `—` unless consecutive polls can infer motion.

Photoreal 3D corridors are placed with the Sydney AUSGeoid2020 offset (~22.6 m). Cesium heights are WGS84 ellipsoidal, while Google 3D Tiles follow the geoid, so a raw `+16–22 m` ribbon sits in the harbour or under the mesh.

## Stack

| Layer | Choice |
| --- | --- |
| 2D / fallback map | MapLibre + OpenFreeMap |
| Photoreal 3D | CesiumJS + Google Photorealistic 3D Tiles via ion |
| Transit | deck.gl / Cesium entities + `/api/transit` |
| Flights | ADSB.lol `/api/flights` |
| Weather | Open-Meteo `/api/weather` |
| Marine | Open-Meteo Marine `/api/marine` |
| Sunset | Open-Meteo cloud layers → `/api/sunset` score |
| Catch | Curated spots + demo PT legs → `/api/spots` |
| Mood | `cityMood` (network, weather, sunsetScore, time preview) |

## Stage 6 features

- Wide hero camera over the harbour, Opera House, Bridge, CBD, Barangaroo, North Shore, and eastern beaches
- 3D / 2D toggle; MapLibre remains the zero-key default
- Real Sydney sun, golden hour, weather-driven fog/haze; **Live Now** plus a scrubbable time-of-day preview
- Layer HUD: Trains, NSW Trains, Metro, Buses, Ferries, Light Rail, Flights, Sunset Spots, Weather Mood
- Colour-coded network corridors and crisp directional vehicle / aircraft icons
- Click a train, ferry, bus, or plane for the inspector card
- Feed pills: **Live** / **Demo fallback** / **Needs key**
- 10 west-facing Catch spots with fly-to
- QA: `?forceCatch=make|miss`, `?spot=<spot-id>`, `?forceSunset=epic|poor|clear`, `?forceWeather=rain|cloud|clear`, `?view=2d|3d`, `?focus=live|sky|roads|coast|city`
- Shareable views: `?view=sky`, `?view=city&cam=bondi`, `?kiosk=1`, `?key=1`, `?mode=2d|3d`

## Stage 7 features

- Compact view switcher: **Live** (default, same calm HUD as Stage 6), **Sky**, **Roads**, **Coast**, **City**
- Sky: sunrise + sunset scores, next upcoming event, cloud/rain/visibility breakdown, time preview chips
- Roads: TfNSW cameras and hazards, graceful needs-key / unavailable states
- Coast: marine card, Beachwatch markers, Open Waters harbour ships (off by default in Live)
- City: service alerts, Park&Ride, air quality, RFS summary
- Public feeds return `{ source: "live" | "unavailable" }` instead of throwing

## Stage 8 features

- Sky / Coast: live ARPANSA UV badge with graceful offline fallback
- Vehicle inspector: delay badge and next-stop ETA when trip updates match
- Opt-in hub pins and a compact departures board
- Soft delay rings only for services ≥5 min late, plus a City on-time / delayed count
- Coast: Fort Denison high/low tides, modelled water temp, Open-Meteo tide sparkline
- Sky: off-by-default RainViewer radar overlay (past frames only, max zoom 7)
- Smooth vehicle / flight / ship interpolation, restrained trails, rain streaks
- Shared server cache with coalescing and stale-while-revalidate

## Stage 9B features

- City: compact NSW Grid Pulse card from AEMO DispatchIS + SCADA fuel mix (`/api/grid`, ~5 min cache)
- Sky: BoM wind, gust peaks, rain, and pressure for Observatory Hill, Sydney Airport, and Olympic Park (`/api/stations`, ~10 min cache)
- Sky-only station pins in 3D and 2D, with a tiny hover readout
- Registration-list fuel mapping cached for ~7 days; DispatchIS summary mix if the workbook is unavailable

## Stage 10A features

- Catch panel names the event and day (`Tonight's sunset · golden from 19:25`) and uses hours + minutes
- Sky and Sunset share one `/100` grade scale; the header badge reads `Sunset 66/100 · Good`
- Single-click inspects; **Zoom to** or double-click moves the camera
- Collapsed **Key** legend per view; Catch can use your location after an explicit click
- Live readouts clamp noisy zeros, label PM2.5, and use a 24-hour Sydney clock

## Stage 10B features

- Sky view: 24-hour scrubber in Sydney local time, with sun phase, cloud cover, and sunrise/sunset score
- Play / Pause timelapse across the day, with Loop and a compact speed toggle
- Simulated sky is labelled `Simulated · HH:MM AEDT` with one-tap **Back to Live**; live traffic stays live
- Shareable URLs: `?view=sky`, `?cam=harbour`, `?kiosk=1`, `?key=1`, plus a tiny **Copy view link** control

## Stage 10C features

- Catch **Use my location** asks TfNSW Trip Planner for live public-transport times, with a labelled rough detour estimate when the key or itinerary is missing
- Golden-hour spots show readable name pins on both the 3D globe and 2D map, with a warm highlight on the selected catch
- Ambient tooltip and a short hint explain the 5-view tour, 4s HUD fade, and Esc to exit
- A compact **Timelapse** chip on the default Live / City HUD opens the 24h Sky scrubber without leaving the current view; `?view=sky` still shows it directly
- Golden-hour badges print hours and minutes (`Golden in 3h 12m`) instead of raw minute counts

## Stage 9A features

- Follow / chase camera for a selected train, ferry, bus, metro, light rail, flight, or AIS ship, with a compact `Following … · Stop` pill
- Sky radar playback across the past ~2h RainViewer frames, off by default
- Airport camera / Sky readout for inferred YSSY runway flow (`Inferred from live tracks & wind`)
- Ambient mode: idle HUD fade, optional preset drift, attribution strip stays visible

## Scripts

- `npm run dev` / `npm run build` / `npm start` / `npm run lint` / `npm run typecheck` / `npm test`
