<div align="center">

# Sydney Live

**A real-time photorealistic window into Sydney — harbour light, live city, calm glass.**

Sydney Live is a production-grade viewing instrument: Google Photorealistic 3D Tiles when keyed, a complete MapLibre city with zero keys, and a multi-source live pipeline for transit, flights, vessels, weather, tides, and golden hour. It is designed to sit on a spare monitor or open cleanly on a phone.

[Live app →](https://sydney-live.vercel.app) · [Watch the full tour (MP4)](docs/media/demo.mp4) · [How to use](#how-to-use) · [Quick start](#quick-start) · [Docs](#documentation)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![CesiumJS](https://img.shields.io/badge/CesiumJS-1.148-6cadde)
![MapLibre + deck.gl](https://img.shields.io/badge/MapLibre%20%2B%20deck.gl-2D%20engine-396CB2)
![TfNSW GTFS-RT](https://img.shields.io/badge/TfNSW-GTFS--RT-F37021)
![Open-Meteo](https://img.shields.io/badge/Open--Meteo-weather%20%26%20marine-1B4F72)
![adsb.lol](https://img.shields.io/badge/adsb.lol-live%20flights-2ea44f)

<a href="https://sydney-live.vercel.app"><img src="docs/media/tour.gif" alt="Sydney Live: a slow 3D tour of the harbour, Bridge, CBD, Bondi, and airport" width="860"></a>

**[▶ Watch the full combined tour (MP4)](docs/media/demo.mp4)** · [Tour clip](docs/media/tour.mp4)

</div>

---

## Executive summary

Most city dashboards shout. Sydney Live is a **calm atmospheric window** onto everything happening in Sydney right now: photoreal 3D when a Cesium ion token is set, a MapLibre city shell with zero keys, live trains and ferries, aircraft over YSSY, harbour ships, the real sun, and tonight's sunset score.

The first paint is a harbour-dusk loading screen, not a blank canvas. The window stays covered until the map tiles or photoreal 3D tiles for the starting view are actually loaded **and** the core live feeds have settled — then it dissolves into the city. A 40-second fallback opens the harbour even if a tile host or API is slow.

Leave it fullscreen on a spare display. Glance at it. The harbour light follows the real clock and the sky forecast. A train inspector names the route and the next stop. Catch the Sunset tells you whether you can still make Mrs Macquaries Chair.

It is built to stay readable: ivory type on a harbour-night palette, a 5.5 px attribution strip, and human names instead of GTFS IDs.

> Design rationale: [**docs/design.md**](docs/design.md).

## See it

<table>
  <tr>
    <td width="50%"><img src="docs/media/hero-harbour.png" alt="Photorealistic Sydney Harbour at golden hour"><br><sub><b>Harbour hero.</b> Photoreal 3D at golden hour, labeled sunset spots, live transit counts, and the Timelapse chip.</sub></td>
    <td width="50%"><img src="docs/media/bondi-3d.png" alt="3D aerial camera over Bondi Beach"><br><sub><b>Bondi.</b> The Bondi camera preset, with the City panel and NSW Grid Pulse.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/catch-sunset.png" alt="Catch the Sunset panel with Mrs Macquaries Chair selected"><br><sub><b>Catch the Sunset.</b> Selected golden-hour pin, trip time from Circular Quay, and reachability.</sub></td>
    <td><img src="docs/media/transit-inspector.png" alt="Live train inspector over the harbour"><br><sub><b>Transit inspector.</b> T1 North Shore to Homebush, heading, speed, delay, Follow, and Zoom to.</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/media/day-strip.jpg" alt="Sydney Live at dawn, noon, golden hour, and night"><br><sub>Dawn, noon, golden hour, night — Sydney's light shifts continuously with the real sun and sky forecast.</sub></p>

### Focus views and motion

<table>
  <tr>
    <td width="50%"><a href="docs/media/timelapse.mp4"><img src="docs/media/timelapse.gif" alt="24-hour Sky Timelapse scrubbing Sydney light"></a><br><sub><b>24h Sky Timelapse.</b> Scrub or play the day. <a href="docs/media/timelapse.mp4">Watch the MP4</a>.</sub></td>
    <td width="50%"><a href="docs/media/views.mp4"><img src="docs/media/views.gif" alt="Tour of Live, Sky, Roads, Coast, City, and Catch the Sunset"></a><br><sub><b>Focus views.</b> Live, Sky, Roads, Coast, City, and Catch the Sunset. <a href="docs/media/views.mp4">Watch the MP4</a>.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/sky-timelapse.png" alt="Sky view with UV, BoM stations, and the 24h scrubber"><br><sub><b>Sky.</b> Sunrise and sunset scores, UV, BoM wind and gusts, YSSY runway flow, and the 24h scrubber.</sub></td>
    <td><img src="docs/media/roads-panel.png" alt="Roads view with a live Sydney traffic camera"><br><sub><b>Roads.</b> TfNSW live traffic cameras and hazards, with a still from King St and Sussex St.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/media/coast-panel.png" alt="Coast view with tides, swell, beaches, and harbour vessels"><br><sub><b>Coast.</b> Bondi swell, Beachwatch water quality, Fort Denison tides, and Open Waters harbour ships.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/media/phone.png" alt="Sydney Live on a phone" width="260">
  <br><sub>The same window on a phone: Live view, camera presets, Timelapse, and the layer dock.</sub>
</p>

<p align="center">
  <img src="docs/media/loading-screen.png" alt="Sydney Live initial loading screen over a harbour-dusk backdrop" width="860">
  <br><sub><b>Opening the window.</b> Harbour-dusk loading screen with live readiness for the scene and Sydney feeds.</sub>
</p>

## Features

| | |
| --- | --- |
| **Photorealistic 3D + 2D map** | CesiumJS with Google Photorealistic 3D Tiles when a Cesium ion token is set. MapLibre GL + OpenFreeMap + deck.gl as the zero-key default. Toggle **2D** / **3D** in the HUD. |
| **Live NSW transit and departures** | Sydney Trains, NSW TrainLink, Metro, Light Rail, Ferries, and Buses from TfNSW GTFS-RT. Inspector cards, delay rings, opt-in hub pins, and a compact departures board. Demo simulator when `TFNSW_API_KEY` is unset. |
| **Live flights and harbour vessels** | ADS-B aircraft from [adsb.lol](https://adsb.lol) within ~60 NM of the CBD. Open Waters AIS ships on Coast (and optionally on Live). Follow camera for a train, ferry, bus, plane, or ship. |
| **Sky, weather, and 24h timelapse** | Open-Meteo weather and cloud-layer sunset / sunrise scores, ARPANSA UV, BoM station wind and gusts, RainViewer radar, and a 24-hour Sky scrubber with Play, 1× / 2×, Loop, and Back to Live. |
| **Catch the Sunset + TfNSW Trip Planner** | Ten curated west-facing spots. Default origin is Circular Quay / CBD. **Use my location** asks TfNSW Trip Planner for live public-transport times, with a labelled rough estimate when the key or itinerary is missing. |
| **Coast, Roads, and City** | Coast: marine, Beachwatch, Fort Denison tides, SharkSmart. Roads: TfNSW cameras and hazards. City: service alerts, Park&Ride, air quality, RFS incidents, and AEMO NSW1 grid pulse. |
| **Ambient kiosk mode** | Auto-tours Harbour → Bridge → CBD → Bondi → Airport, fades the HUD after 4 s idle, and keeps the attribution strip. **Esc** exits. `?kiosk=1` starts it. |
| **Shareable URL presets** | `?view=`, `?cam=`, `?mode=`, `?kiosk=1`, `?key=1`, `?spot=`. **Link** copies the current view. |
| **Premium first paint** | Harbour-dusk loading screen covers the unready viewport, tracks real scene and feed readiness, then fades out and unmounts. |

## How to use

Open **[sydney-live.vercel.app](https://sydney-live.vercel.app)**. A harbour-dusk loading screen holds until the scene and core live feeds are ready, then the default **Live** view opens over the harbour.

**Focus views** (top centre): `LIVE` · `SKY` · `ROADS` · `COAST` · `CITY`.

**Camera presets:** `HARBOUR` · `BRIDGE` · `CBD` · `BONDI` · `AIRPORT`.

**2D / 3D** sits top right. Photoreal 3D lights up when a Cesium ion token is configured; otherwise the 2D city stays live.

**Timelapse** on Live / City / Roads / Coast opens the 24-hour Sky scrubber. Sky shows it directly. Play, Loop, 1× / 2×, and **Back to Live** are on the scrubber. Flights, transit, and ships stay live while the sky is simulated.

**Catch the Sunset** opens from the sunset score in the header. Ten named pins appear on the map. **Use my location** is opt-in.

**Ambient** starts the kiosk tour. **Esc** exits. The map **Key** legend is bottom left.

**Shareable URLs**

| Param | Values | Effect |
| --- | --- | --- |
| `view` | `live` `sky` `roads` `coast` `city` | Focus view |
| `cam` | `harbour` `bridge` `cbd` `bondi` `airport` | Camera preset |
| `mode` | `2d` `3d` | Map engine |
| `kiosk` | `1` | Ambient tour |
| `key` | `1` | Open the map Key |
| `spot` | e.g. `mrs-macquaries` | Select a Catch spot |

Examples: [`?view=sky`](https://sydney-live.vercel.app/?view=sky) · [`?view=city&cam=bondi`](https://sydney-live.vercel.app/?view=city&cam=bondi) · [`?kiosk=1`](https://sydney-live.vercel.app/?kiosk=1) · [`?spot=mrs-macquaries`](https://sydney-live.vercel.app/?spot=mrs-macquaries)

Full manual: [**docs/how-to-use.md**](docs/how-to-use.md).

## Architecture at a glance

```mermaid
flowchart LR
  subgraph Browser
    HUD[Atmospheric HUD]
    C3D[CesiumJS 3D Tiles]
    C2D[MapLibre + deck.gl]
    MOT[Motion interpolation]
  end
  subgraph Next["Next.js App Router"]
    API["/api/* proxies + cache"]
  end
  subgraph Feeds
    TF[TfNSW GTFS-RT / Trip Planner]
    OM[Open-Meteo]
    AD[adsb.lol]
    AIS[Open Waters AIS]
    PUB[BoM · ARPANSA · AEMO · RainViewer · Beachwatch]
  end
  HUD --> C3D
  HUD --> C2D
  C3D --> MOT
  C2D --> MOT
  HUD --> API
  API --> TF
  API --> OM
  API --> AD
  API --> AIS
  API --> PUB
```

The browser never talks to TfNSW with a secret. Server routes cache, coalesce, and fall back. The client polls on a visibility-aware interval and interpolates vehicle, flight, and ship motion between fixes. Initial boot waits on the active map engine plus weather, transit, sunset, sky, marine, and flights, with a hard timeout so the loading screen cannot hang.

→ [**docs/architecture.md**](docs/architecture.md) · [**docs/data-sources.md**](docs/data-sources.md)

## Quick start

**Requirements:** [Node.js](https://nodejs.org) 20.9 or newer, and a browser with WebGL (Chrome, Edge, Firefox, or Safari).

```bash
git clone https://github.com/sunyuann/sydney-live.git
cd sydney-live
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

`npm run dev` and `npm run build` copy Cesium static assets into `public/cesium`.

### Keyless 2D mode

The app runs with no keys. You get the MapLibre city, demo transit, Open-Meteo weather, flights, marine, and Catch spots. Photoreal 3D and live TfNSW feeds stay off until you add keys.

### Optional keys

Copy `.env.example` to `.env.local`. Never commit real tokens.

```bash
# Server only — never NEXT_PUBLIC_*
TFNSW_API_KEY=

# Browser-visible Cesium ion token for Google Photorealistic 3D Tiles
NEXT_PUBLIC_CESIUM_ION_TOKEN=
```

Also accepted for Cesium: `NEXT_PUBLIC_CESIUM_TOKEN`, or server-only `CESIUM_ION_TOKEN` (forwarded to the client by `/api/scene`).

| Key | Where to get it |
| --- | --- |
| `TFNSW_API_KEY` | [TfNSW Open Data Hub](https://opendata.transport.nsw.gov.au/) — sign in → Profile → **API Tokens** → **Create API Token**. One token covers GTFS-RT v1, v2, and Trip Planner. The token is shown once. |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | [Cesium ion tokens](https://ion.cesium.com/tokens) — free Community token |

Restart `npm run dev` after changing `.env.local`. `NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing a public Cesium token.

### Spare-monitor display

```bash
npm run build && npm start
```

Open [http://localhost:3000/?kiosk=1](http://localhost:3000/?kiosk=1) fullscreen on the spare screen. **Esc** leaves ambient mode.

A borderless app window:

```bash
google-chrome --app=http://localhost:3000/?kiosk=1 --start-fullscreen
```

### Vercel

The live app is **[https://sydney-live.vercel.app](https://sydney-live.vercel.app)**, deployed from `main`. Set `TFNSW_API_KEY` and a Cesium token in the Vercel project environment. Preview URLs may sit behind Vercel Deployment Protection; production is public. Details: [docs/development.md](docs/development.md#deploying).

## Documentation

| Doc | What's in it |
| --- | --- |
| [How to use](docs/how-to-use.md) | First paint, every focus view, layer toggle, camera preset, follow camera, Sky scrubber, Catch the Sunset, ambient mode, URL params, and mobile layout. |
| [Design](docs/design.md) | Why the window stays calm, the loading screen, palette and type, atmospheric grading, HUD hierarchy, breakpoints, attribution, and human-first labels. |
| [Architecture](docs/architecture.md) | Boot readiness, App Router proxies, dual 3D/2D engines, motion store, polling, graceful degradation, and a map of `src/`. |
| [Data sources](docs/data-sources.md) | Every `/api/*` feed: upstream, auth, cache TTL, fallback, and attribution. |
| [Development](docs/development.md) | Local setup, `.env.local`, tests (137), lint, typecheck, build, Vercel, and regenerating media. |
| [Troubleshooting](docs/troubleshooting.md) | Loading-screen timeout, 3D falling back to 2D, WebGL, TfNSW 429 / missing key, geolocation, and preview SSO. |
| [Media](docs/media/) | Screenshots, GIFs, and MP4s captured from the live app. |

## Tech

Next.js 16 · React 19 · TypeScript · CesiumJS · MapLibre GL · deck.gl · TfNSW GTFS-RT · Open-Meteo · adsb.lol · Open Waters AIS · BoM · ARPANSA · AEMO · RainViewer
