# Sydney Live

A real-time 3D window onto Sydney — cinematic harbour intro, solar-lit city massing, atmospheric chrome, demo mode with **zero API keys**.

Stage 1 ships the map shell (+ polish) only. Live transit, Open-Meteo weather, sunset score UI, and sound mode come later.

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
| Intro | Stylised Three.js harbour vignette (Opera House + Bridge) |
| Map | MapLibre GL (free OpenFreeMap vector tiles) |
| Buildings | Filtered `fill-extrusion` massing + landmark glow markers |
| Sun | `suncalc` → MapLibre light + sky from Sydney lat/lng |
| Mood | Shared `src/lib/cityMood` module (subscribe-ready for future sound) |
| Vehicles | deck.gl later — not in Stage 1 |

No Mapbox token. No TfNSW key. No weather API key.

## Demo mode

- Map tiles: public OpenFreeMap (`tiles.openfreemap.org`) — no key.
- Harbour intro: procedural Three.js scene (Opera House sails + Bridge silhouette). No third-party GLTF — avoided licence ambiguity; still zero keys.
- Lighting: computed from the clock and Sydney coordinates.
- Weather / sunset score / network health: placeholders on `cityMood` until later stages.
- **TfNSW API key arrives in a later stage** for live transit. Do not put secrets in the client.

## First load

1. Cinematic harbour vignette (gentle camera roam, water motion, ambient ferry/car lights).
2. **Enter city** or auto-continue after ~7.5s.
3. Camera eases into the live MapLibre dusk city with softer massing and landmark glow.

## Project layout

```
src/
  app/                 # Next.js App Router pages
  components/
    harbour/           # Three.js intro vignette
    SydneyMap.tsx      # Restyled MapLibre city + landmarks
    AtmosphericShell.tsx
  lib/
    cityMood/          # Mood state + subscribe/clock for future sound
    mapAtmosphere.ts   # Dusk palette, building filter, landmark pins
    sunLighting.ts
    landmarks.ts
    sydney.ts
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint
