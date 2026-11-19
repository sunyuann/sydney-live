# Sydney Live

A real-time 3D window onto Sydney — solar-lit city massing, live transit, live weather, atmospheric chrome, demo mode with **zero API keys**.

Stage 1: city map shell.  
Stage 2: live transit (trains, metro, light rail, ferry, bus).  
Stage 3: **live weather** (Open-Meteo) → map mood.  
Sunset score / sound come later.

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

No keys required.

- `/api/transit` — GTFS-RT-style **demo simulator** (or TfNSW when keyed).
- `/api/weather` — **Open-Meteo** (free, keyless). If the request fails, a deterministic demo observation is returned.

### Live TfNSW feeds (optional)

1. Create an account at [Open Data Transport NSW](https://opendata.transport.nsw.gov.au/).
2. Subscribe to **Public Transport — Realtime Vehicle Positions** (GTFS-R).
3. Copy your API key.
4. Set a **server-only** env var (never `NEXT_PUBLIC_*`):

```bash
# .env.local
TFNSW_API_KEY=your_key_here
```

5. Restart `npm run dev`. The key never reaches the browser.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js App Router + TypeScript + Tailwind CSS |
| Map | MapLibre GL (OpenFreeMap vector tiles) |
| Transit | deck.gl + `/api/transit` |
| Weather | Open-Meteo via `/api/weather` (demo fallback) |
| Sun | `suncalc` → MapLibre light + sky |
| Mood | `cityMood` — network from transit, weather from Open-Meteo |

## Stage 3 features

- Current temp, feels-like, conditions, wind in a glassy weather panel
- `cityMood.weather` / `weatherNow` wired; overcast/rain greys the map mood
- Transit keeps running independently

## Project layout

```
src/
  app/
    api/transit/
    api/weather/       # Open-Meteo + demo fallback
  components/
    weather/           # WeatherPanel
    transit/
  hooks/
    useTransitFeed.ts
    useWeatherFeed.ts
  lib/
    cityMood/
    weather/
    transit/
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint
