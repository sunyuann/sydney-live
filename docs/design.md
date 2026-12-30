# Design and purpose

## The problem

Sydney already has excellent operational maps: live traffic, trip planners, radar, tide tables. They are built for a task. A spare monitor or a phone lock-screen glance wants something else: **a place**, not a control room.

A noisy dashboard asks you to parse twenty widgets. A wallpaper never changes. Sydney Live sits between those: a photoreal harbour that happens to be alive.

## The idea

The city is the interface. Weather is the light on the water. Transit is movement on the rails and ferries. Sunset is a score you can tap. Catch the Sunset is a short list of places you might still reach.

| You'd normally open… | In Sydney Live it is… |
| --- | --- |
| A transit map | Vehicles on the harbour and corridors, with a quiet inspector |
| A weather app | Temperature in the header, fog and rain on the scene, Sky view for the day |
| A sunset forecast | A `/100` badge and ten named west-facing spots |
| A traffic site | Roads view with camera stills |
| A tide table | Coast view with Fort Denison highs and lows |

The goal is that you can look for a second, get what you wanted, and look away — or leave it on for an hour and still find it pleasant.

## Who it's for

- Anyone with a spare screen who wants Sydney as a living window.
- People who want golden hour, the next ferry, or whether Bondi is messy, without opening five tabs.
- Phone users who want the same window in a pocket.

It is a viewing instrument. Trip planning for Catch is a helper, with Google Maps directions one tap away. City operations still belong in the official TfNSW, BoM, and Live Traffic tools.

## Design principles

1. **Calm over clever.** Warm ivory type, copper live accents, slow camera flies, no flashing alerts. Delay rings appear only at 5+ and 8+ minutes late.
2. **Real, not decorative.** The sun is Sydney's sun. Golden hour follows the clock. Weather mood follows Open-Meteo. Photoreal tiles are Google's mesh of the actual harbour.
3. **The map is the product.** HUD chrome sits on glass panels. The harbour stays visible. Ambient mode fades the chrome after 4 s and keeps attribution.
4. **Human names.** Inspectors, follow pills, and Catch lists speak in route names, stop names, callsigns, and vessel names.
5. **Graceful without keys.** Zero-key 2D is a complete demo. Missing TfNSW or Cesium never blanks the canvas.
6. **One window, five glances.** Live, Sky, Roads, Coast, and City share the same camera and clock. Focus changes the panel, not the city.
7. **Built to stay on.** Hidden tabs poll more slowly. Motion interpolates between fixes. Reduced motion skips ambient drift and radar autoplay.

## Visual system

### Palette

From `src/app/globals.css`:

| Token | Value | Role |
| --- | --- | --- |
| `--bg-deep` | `#100e0c` | Harbour-night ground |
| `--bg-panel` | `rgba(18, 16, 14, 0.62)` | Glass HUD |
| `--bg-panel-border` | `rgba(232, 211, 176, 0.16)` | Warm hairline |
| `--text-primary` | `#f4efe6` | Ivory type |
| `--text-muted` | `rgba(222, 210, 192, 0.82)` | Secondary type |
| `--accent-live` | `#c9a36a` | Copper live accent |
| `--accent-warm` | `#d4b48a` | Warm highlight |

Sunset grades warm toward `#ffb060` (Epic) and `#ffc878` (Great).

### Typography

Loaded in `src/app/layout.tsx`:

- **Syne** — display / wordmark (`--font-display`)
- **Outfit** — body and HUD (`--font-body`)
- **IBM Plex Mono** — clocks, counts, telemetry (`--font-mono`)

The document language is `en-AU`. Clocks are 24-hour Sydney time.

### Atmospheric grading

Google Photorealistic 3D Tiles ship with baked daylight. `tilesetGradeForMood` (`src/lib/cesium/tilesetGrade.ts`) regrades exposure, warmth, dusk, night, and saturation from `cityMood`: time of day, weather, and sunset score. Night exposure stays in a 0.28–0.42 band so terrain drops while highlights linger.

The 2D map starts from OpenFreeMap dark and is muted toward a golden-hour harbour look (`src/lib/mapAtmosphere.ts`). Rain draws as a canvas overlay when the mood is rain.

The 24-hour scrubber drives the same mood path, labelled **Simulated**, so you can watch dawn, noon, golden hour, and night without waiting.

## Initial loading screen

The unready viewport never flashes a blank canvas. Until the harbour is ready, a full-screen loading scene holds the same harbour-night palette as the HUD: deep twilight ground, a warm horizon line, ivory wordmark, and harbour coordinates `33.8568° S · 151.2153° E`.

Motion is deliberately quiet. A thin orbital ring carries a slow copper sweep around the bridge-and-sails mark. There is no generic spinner and no fake percentage. Two glass pills report real client state:

| Milestone | Ready when |
| --- | --- |
| **Harbour scene** | MapLibre tiles for the starting view have loaded, or Cesium photoreal 3D Tiles for the starting view have finished their initial load |
| **Live Sydney feeds** | Scene capabilities, weather, transit, sunset, sky, marine, and flights have settled — including demo or fallback payloads |

The overlay holds for at least 720 ms so a fast cache does not flicker, then fades with a short blur and scale. During the exit it ignores pointer events and unmounts, leaving no leftover DOM or animation. `prefers-reduced-motion: reduce` stops the orbital sweep and shortens the exit to a plain fade. A 40-second timeout opens the window even if tiles or an upstream stall.

The 5.5 px attribution strip is unchanged and appears with the live scene.

## HUD hierarchy

1. **Place** — brand and Sydney clock
2. **Now** — temperature, weather, sunset score, golden-hour line
3. **Where to look** — focus views, then camera presets
4. **How to look** — 2D / 3D, Ambient, Link
5. **Detail** — side panels, inspector, Catch, scrubber
6. **Layers** — Live dock
7. **Credit** — Key legend and the attribution strip

Side panels are view-scoped. Live stays almost empty so the harbour can breathe. Catch opens from the score, on demand.

## Responsive breakpoints

Showcase captures use **1280×800** desktop and **390×844** phone. CSS in `globals.css`:

| Query | What changes |
| --- | --- |
| `max-width: 639px` | Phone HUD grid, stacked telemetry, shorter dock labels, panels drop, map controls lift above the dock, full-width scrubber |
| `max-width: 379px` | Tighter header padding and wordmark |
| `640px–1100px` | Mid-width scrubber and dock stacking |
| `640px–1440px` | Telemetry truncates; extra live counts hide |
| Catch panel on phone | `max-height: min(46vh, 390px)` so the map remains |

`prefers-reduced-motion: reduce` short-circuits decorative motion.

## Attribution strip

MapLibre and Cesium credits sit bottom-right at **5.5 px**, low opacity, brightening on hover or focus. Ambient idle hides HUD chrome and leaves the strip. Credits stay legally present and visually quiet.

Sky and City also print short source lines in the panel (`Data © BoM`, `Data © AEMO`). Coast prints Beachwatch and Open Waters. Radar prints RainViewer.

## Human-first data hygiene

Raw backend identifiers stay off the glass:

- Curated stop names in `src/lib/transit/stopNames.ts`, then TfNSW `stop_finder` via `/api/transit/stop-name` when a key is present.
- `RAW_STOP_ID` and `RAW_HEX_ID` reject strings like `2000223` and ICAO hex.
- If a stop name cannot be resolved, the inspector **omits the row**.
- Aircraft: callsign, else registration, else **Flight**. Type and registration hide when they look like raw IDs or `—`.
- Vessels: cleaned name, else **Harbour vessel**. Kind labels are Tug, Ferry, Passenger ship, and so on. MMSI stays internal.
- Bare `—` placeholders are stripped from public copy (`publicLabels.ts`).

The inspector in the showcase reads **T1 North Shore** and **Homebush**, with heading, speed, and delay.

## Decisions and trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| Dual engine (Cesium 3D + MapLibre 2D) | Photoreal when keyed; a complete city with zero keys | Two camera and overlay paths |
| Server `/api/*` proxies | TfNSW keys stay on the server; caches protect upstreams | A Next.js server, not a static export |
| Demo transit simulator | First load is alive without a TfNSW token | A second vehicle path |
| Opt-in hubs, ships, buses, lines | Default Live stays calm | Power users toggle the dock |
| Simulated sky, live traffic | Timelapse is about light | A clear Simulated label and Back to Live |
| Curated Catch spots | Ten known west-facing places with readable names | Not a general POI search |

## What it is for

A spare monitor. A phone on the ferry. A quiet look at whether tonight's western sky is worth the walk.
