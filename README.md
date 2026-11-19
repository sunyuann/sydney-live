# Sydney Live

A real-time 3D window onto Sydney — solar-lit harbour, atmospheric chrome, demo mode with **zero API keys**.

Stage 1 ships the map shell only. Live transit, Open-Meteo weather, sunset score UI, and sound mode come later.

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

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js App Router + TypeScript + Tailwind CSS |
| Map | MapLibre GL (free OpenFreeMap vector tiles) |
| Buildings | `fill-extrusion` from OpenMapTiles `building` layer |
| Sun | `suncalc` → MapLibre light + sky from Sydney lat/lng |
| Mood | Shared `src/lib/cityMood` module (subscribe-ready for future sound) |
| Vehicles | deck.gl later — not in Stage 1 |

No Mapbox token. No TfNSW key. No weather API key.

## Demo mode

- Map tiles: public OpenFreeMap (`tiles.openfreemap.org`) — no key.
- Lighting: computed from the clock and Sydney coordinates.
- Weather / sunset score / network health: placeholders on `cityMood` until later stages.
- **TfNSW API key arrives in a later stage** for live transit. Do not put secrets in the client.

## Project layout

```
src/
  app/                 # Next.js App Router pages
  components/
    SydneyMap.tsx      # Full-bleed tilted 3D map + extrusions
    AtmosphericShell.tsx
  lib/
    cityMood/          # Mood state + subscribe/clock for future sound
    sunLighting.ts     # Solar → MapLibre light/sky
    sydney.ts          # CBD/harbour defaults
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint
