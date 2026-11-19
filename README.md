# Sydney Live

A real-time 3D window onto Sydney — solar-lit city massing, live transit, atmospheric chrome, demo mode with **zero API keys**.

Stage 1: city map shell.  
Stage 2: **live transit** (trains, metro, light rail, ferry, bus) on MapLibre via deck.gl.  
Weather / sunset score / sound come later.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npm start
```

### Demo mode (default)

No keys required. `/api/transit` serves a GTFS-RT-style **demo simulator** — vehicles glide along Sydney corridors, coloured by mode, with realistic lateness.

### Live TfNSW feeds (optional)

1. Create an account at [Open Data Transport NSW](https://opendata.transport.nsw.gov.au/).
2. Subscribe to **Public Transport — Realtime Vehicle Positions** (GTFS-R).
3. Copy your API key.
4. Set a **server-only** env var (never `NEXT_PUBLIC_*`):

```bash
# .env.local
TFNSW_API_KEY=your_key_here
```

5. Restart `npm run dev`. The Next.js route `/api/transit` proxies GTFS-RT feeds; the key never reaches the browser. If a feed fails, others keep running; if all fail, the demo simulator takes over.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js App Router + TypeScript + Tailwind CSS |
| Map | MapLibre GL (OpenFreeMap vector tiles) |
| Transit | deck.gl ScatterplotLayer + `/api/transit` |
| Demo | Deterministic corridor simulator (zero keys) |
| Live | TfNSW GTFS-RT via server proxy when `TFNSW_API_KEY` set |
| Sun | `suncalc` → MapLibre light + sky |
| Mood | `src/lib/cityMood` (network health wired from transit) |

No Mapbox token required. No client-side TfNSW key.

## Stage 2 features

- Modes: train, metro, light rail, ferry, bus — colour-coded, toggles + live counts
- Smooth glide between polls (no teleport flicker)
- Hover: route, destination, lateness (amber / red when late)
- Network health summary in the transit panel + `cityMood.networkHealth`
- Isolated per-source fetch — one dead feed does not kill the rest

## Project layout

```
src/
  app/
    api/transit/       # Demo or TfNSW proxy (server-only key)
  components/
    SydneyMap.tsx
    AtmosphericShell.tsx
    transit/           # deck.gl overlay, toggles, tooltip
  hooks/
    useTransitFeed.ts
  lib/
    cityMood/
    transit/           # simulator, TfNSW parse, aggregate, colours
    mapAtmosphere.ts
    sunLighting.ts
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint
