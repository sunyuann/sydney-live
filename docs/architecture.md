# Architecture

Sydney Live is a Next.js App Router app: a single client window, a set of server `/api/*` proxies, and two map engines. This page walks through how the pieces fit.

## The big picture

```mermaid
flowchart TB
  subgraph Browser
    HC[HomeClient]
    BOOT[LoadingScreen + boot gate]
    HUD[AtmosphericShell HUD]
    CES[CesiumSydney]
    MAP[SydneyMap MapLibre]
    DGL[deck.gl overlays]
    MOT[motionStore + VehicleGlider]
    HOOKS[Feed hooks]
  end

  subgraph Server["Next.js /api"]
    PX[Route handlers]
    SC[ServerCache / TtlCache]
    CAP["/api/scene caps"]
  end

  subgraph Upstream
    TF[TfNSW]
    OM[Open-Meteo]
    ADSB[adsb.lol]
    OW[Open Waters]
    OTHER[BoM ARPANSA AEMO RainViewer Beachwatch RFS Air Quality SharkSmart]
    ION[Cesium ion Google 3D Tiles]
  end

  HC --> BOOT
  HC --> HUD
  HC --> CES
  HC --> MAP
  MAP --> DGL
  CES --> MOT
  DGL --> MOT
  HC --> HOOKS
  HOOKS --> PX
  PX --> SC
  SC --> TF
  SC --> OM
  SC --> ADSB
  SC --> OW
  SC --> OTHER
  CAP --> CES
  ION --> CES
```

- **`HomeClient`** owns focus view, layers, camera, follow, ambient, URL sync, and which feeds are enabled.
- **`AtmosphericShell`** is the DOM HUD: brand, telemetry, switchers, panels, dock, legend.
- **`CesiumSydney`** draws Google Photorealistic 3D Tiles, graded entities, corridors, and the chase camera.
- **`SydneyMap`** is the MapLibre host. Transit and flights ride deck.gl.
- **`/api/*`** fetches upstreams, normalises payloads, and caches. The TfNSW key never ships to the browser.

## Startup

1. `src/app/page.tsx` renders `HomeClient` inside `ErrorBoundary` and `Suspense`. The Suspense fallback is the same harbour loading screen the client uses.
2. `LoadingScreen` covers the viewport until `useBootGate` dismisses it.
3. `useSceneCaps` reads `/api/scene`: whether a Cesium token exists, the token string if so, and whether TfNSW is keyed. `/api/scene` never returns `TFNSW_API_KEY`.
4. Map mode resolves as `manualView ?? urlMode ?? (token ? "3d" : "2d")`. A Cesium failure forces 2D.
5. View URL params (`src/lib/viewUrl.ts`) set focus, camera, kiosk, and Key.
6. Always-on feeds start: transit, weather, sunset, spots, sky, marine, and flights. Other feeds enable with the matching view, then prefetch after **2200 ms**.
7. Cesium assets are copied to `public/cesium` by `scripts/copy-cesium.mjs` on `dev` and `build`.

### Boot readiness

`src/lib/bootReadiness.ts` is the state machine. The loading screen stays visible until **both** of these are true, or the timeout fires:

| Signal | Source |
| --- | --- |
| Scene ready | `SydneyMap` reports MapLibre tiles loaded / idle; `CesiumSydney` reports the photoreal tileset's initial view loaded. A Cesium failure resets the scene and waits for the 2D map. |
| Core feeds ready | `/api/scene`, `/api/weather`, `/api/transit`, `/api/sunset`, `/api/sky`, `/api/marine`, and `/api/flights` have settled. A failed fetch still counts as settled so a dark upstream cannot trap the overlay. |
| Minimum hold | **720 ms**, so a warm cache does not flicker |
| Timeout | **40 000 ms** — the screen never hangs on a slow tile host or API |

Dismiss runs `visible → exiting → gone`. The exit is 880 ms (160 ms with reduced motion), sets `pointer-events: none`, then unmounts.

## Dual-engine maps

```mermaid
flowchart LR
  TOKEN{Cesium ion token?}
  TOKEN -->|yes| C3D[CesiumJS + Google Photorealistic 3D Tiles]
  TOKEN -->|no| C2D[MapLibre + OpenFreeMap dark]
  C3D --> GRADE[tilesetGradeForMood]
  C2D --> ATM[mapAtmosphere restyle]
  C3D --> ENT[Cesium entities + corridors]
  C2D --> DECK[deck.gl vehicles flights ships]
```

Photoreal corridors use `SYDNEY_GEOID_N_M = 22.63`: Cesium heights are WGS84 ellipsoidal, Google tiles follow the geoid, so a raw `+16–22 m` ribbon would sit in the harbour. `sydneyEllipsoidHeight` lifts each mode's clearance above AHD.

Camera presets live in `src/lib/cameraPresets.ts`. Cesium poses are look-at stands; MapLibre uses centre, zoom, pitch, and bearing.

## Server proxies and caching

Every `/api/*` response sets `Cache-Control: no-store`. Freshness is server-side.

**`ServerCache`** (`src/lib/serverCache.ts`): per-key TTL, default stale window **4× TTL**, fetch timeout clamped to 5–8 s (default 7 s), in-flight coalescing, stale-while-revalidate, last-good fallback, max 64 entries.

**`TtlCache`** (`src/lib/cache.ts`): simpler in-memory TTL used by several getters, often with `peek()` to hold the last snapshot.

**`coalesce`**: one upstream flight for concurrent identical loads.

Public Stage 7 feeds prefer `{ source: "live" | "unavailable" }` over throwing. Weather, sunset, sky, marine, and spots keep demo-shaped fallbacks so the HUD stays populated.

Full TTL table: [data-sources.md](data-sources.md).

## Client hooks and polling

`usePageVisibility` + `pollIntervalMs(base, visible)`:

- visible tab → `base`
- hidden tab → `max(base * 3, 30_000)`
- becoming visible triggers a fresh poll in hooks that use this helper

| Feed | Route | Base interval |
| --- | --- | --- |
| Transit | `/api/transit` | 15 s |
| Flights | `/api/flights` | 20 s |
| Vessels | `/api/vessels` | 8 s |
| Departures | `/api/transit/departures?hub=` | 20 s |
| Alerts | `/api/alerts` | 45 s |
| Traffic / Park&Ride | `/api/traffic`, `/api/parkride` | 90 s |
| RFS | `/api/rfs` | 2 min |
| Weather / radar / grid | matching routes | 5 min |
| Sky | `/api/sky` | 8 min |
| Sunset, spots, marine, UV, beaches, stations | matching routes | 10 min |
| Air | `/api/air` | 15 min |
| Sharks | `/api/sharks` | 15 min |
| Tides | `/api/tides` | 30 min |

`useSunsetFeed` keeps a 1 s countdown ticker and does not slow down when the tab is hidden. The wall clock ticks every 1 s.

`useJsonFeed` is the generic poller for sky, UV, tides, sharks, radar, traffic, beaches, vessels, and City feeds.

## Motion interpolation

GTFS-RT and ADS-B arrive in jumps. The client glides between fixes.

```mermaid
flowchart LR
  POLL[Poll /api/transit or /api/flights]
  GLIDE[VehicleGlider / motionStore]
  RAF[requestAnimationFrame]
  HUD[Throttled React HUD]
  POLL --> GLIDE --> RAF
  GLIDE --> HUD
```

- **`VehicleGlider`** (`useTransitFeed`): default span ~15.5 s (`poll + 500 ms`), snap if a jump exceeds 1800 m. HUD snapshots throttle at 400 ms. Drawing uses RAF.
- **`motionStore`** (`src/lib/motion/store.ts`): aircraft tracks default **18 s**, jump cap 12 km in `sampleFlight`. React subscribes for HUD; interpolation stays in refs.
- **`interpolate.ts`**: lerp, heading wrap, haversine, dead reckoning, `prefersReducedMotion()`, `documentHidden()`.
- Follow reads interpolated positions when the store has them.

Ships currently render from the latest AIS snapshot (`harbourShips`); ferry silhouettes are deduped against AIS so the same boat is not drawn twice.

## URL state

`parseViewUrl` / `serializeViewUrl` / `replaceViewUrl` keep the address bar aligned with focus, `mode`, `cam`, `kiosk`, and `key`, and preserve unrelated keys such as `spot`. Updates use `history.replaceState`.

## Graceful degradation

| Condition | Behaviour |
| --- | --- |
| No Cesium token | 2D default; 3D toggle explains how to enable photoreal |
| Cesium init failure | Force 2D |
| No `TFNSW_API_KEY` | Demo GTFS-RT simulator; traffic / alerts / Park&Ride / Trip Planner unavailable or estimated |
| TfNSW feed HTTP 400/404 | Retry documented alternate path (v2 → v1, combined light-rail sibling) |
| All transit feeds down while keyed | Demo overlay, `networkHealth: "degraded"` |
| Open-Meteo miss | Demo weather / sky / sunset / marine |
| adsb.lol 429 or daily budget | Stretch cache, then demo / stale flights |
| Public feed miss | `source: "unavailable"` plus `FeedDegraded` (`unavailable` or `stale · retrying`) |
| Geolocation denied | Catch stays on Circular Quay / CBD with a note |

`/api/scene` failure keeps any public Cesium token already inlined and treats TfNSW as unkeyed.

## Directory map of `src/`

```
src/
├─ app/
│  ├─ layout.tsx          fonts, metadata, globals
│  ├─ page.tsx            HomeClient shell
│  ├─ globals.css         tokens, HUD, breakpoints, 5.5 px credits
│  └─ api/                one folder per proxy (see data-sources.md)
├─ components/
│  ├─ HomeClient.tsx      orchestrator
│  ├─ AtmosphericShell.tsx
│  ├─ loading/LoadingScreen.tsx
│  ├─ SydneyMap.tsx       MapLibre host
│  ├─ cesium/CesiumSydney.tsx
│  ├─ hud/                views, cameras, dock, legend, follow, scrubber chip
│  ├─ sky/ coast/ roads/ city/ spots/ transit/ flights/ vessels/
│  └─ overlays/           rain, focus decks
├─ hooks/                 feed pollers, visibility, scene caps, boot gate
└─ lib/
   ├─ transit/ flights/ weather/ sky/ sunset/ spots/ marine/ vessels/
   ├─ traffic/ beaches/ alerts/ air/ rfs/ parkride/ radar/ tides/ uv/
   ├─ sharks/ grid/ stations/ cityMood/
   ├─ cesium/             token, heights, look-at, grade, corridors
   ├─ motion/             interpolate + store
   ├─ viewUrl.ts ambient.ts cameraPresets.ts followCamera.ts
   ├─ bootReadiness.ts    initial scene + feed gate
   └─ display/publicLabels.ts
```

## Follow camera

`src/lib/followCamera.ts` builds a chase pose behind the entity:

| Kind | Back | Height | Pitch |
| --- | --- | --- | --- |
| Flight | 1680 m | 380 m | −16° |
| Ship | 460 m | 160 m | −22° |
| Vehicle | 420 m | 210 m | −20° |

Damping is stronger on flights. Vehicle follow keys strip embedded ISO timestamps from GTFS-RT ids so a refresh does not drop the chase.

## Ambient mode

`src/lib/ambient.ts`: idle **4000 ms**, dwell **18000 ms**, fly **4200 ms**, hint **5600 ms**. Drift runs only when ambient is on, motion is allowed, the tab is visible, the user is not pausing, and follow is off.

## Security notes

- `TFNSW_API_KEY` is server-only.
- Cesium ion tokens are designed to be browser-visible. Prefer `CESIUM_ION_TOKEN` if you want `/api/scene` to hand the token to the client without inlining it at build time.
- `/api/spots/trips` rate-limits **24** requests per client IP per minute.
- Traffic stills are proxied through `/api/traffic/still` with an allowlist and JPEG sniff.

## Related docs

- [Data sources](data-sources.md)
- [Development](development.md)
- [How to use](how-to-use.md)
