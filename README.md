# Sydney Live

A real-time 3D window onto Sydney — cinematic harbour intro under **golden sunset**, solar-lit city massing, atmospheric chrome, demo mode with **zero API keys**.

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
| Intro | Three.js harbour vignette (geo-correct landmarks; **not** photoreal yet) |
| Map | MapLibre GL (free OpenFreeMap vector tiles) |
| Buildings | Filtered `fill-extrusion` massing + landmark glow markers |
| Sun | `suncalc` → MapLibre light + sky from Sydney lat/lng |
| Mood | Shared `src/lib/cityMood` module (subscribe-ready for future sound) |
| Vehicles | deck.gl later — not in Stage 1 |

No Mapbox token. No TfNSW key. No weather API key.

## Demo mode

- Map tiles: public OpenFreeMap (`tiles.openfreemap.org`) — no key.
- Harbour intro: **CC-BY** GLBs on real lat/lng under golden-hour lighting. Textures load, but free photogrammetry / untextured Bridge do **not** meet a photoreal bar — see Stage 1 photoreal blocker notes. Still zero API keys. Credits: [public/models/ATTRIBUTION.md](public/models/ATTRIBUTION.md).
- Lighting: Stage 1 demo forces a golden sunset look (`DEMO_LOOK`); solar elevation/azimuth stay real for later stages.
- Weather / sunset score / network health: placeholders on `cityMood` until later stages.
- **TfNSW API key arrives in a later stage** for live transit. Do not put secrets in the client.

## First load

1. Quiet harbour vignette — geo-correct Opera + Bridge under golden hour (placeholder fidelity).
2. **Enter city** (primary) pulls back, then eases into MapLibre. **Skip** or a soft auto-continue after ~60s.
3. City continues golden-hour lighting from `cityMood` / solar position — “the city, lit by the real sun.”

### Landmark credits (CC BY 4.0)

- Opera House — Brian Trepanier ([Sketchfab](https://sketchfab.com/3d-models/sydney-opera-house-sydney-australia-73267b70f8fd46a8a175bd51f1c77b1c)); distributed via [SOAR models-v1.0.0](https://github.com/Robotics-STAR-Lab/SOAR/releases/tag/models-v1.0.0)
- Harbour Bridge — Rory Squires / bobthebuilder12 ([Thingiverse](https://www.thingiverse.com/thing:4141871)) — **untextured** STL-derived mesh

Placement uses real WGS84 positions (Bennelong Point vs Dawes/Milsons pylons) in `src/lib/harbourGeo.ts`. Full notes: [public/models/ATTRIBUTION.md](public/models/ATTRIBUTION.md).

### Photoreal status (blocked)

Free GLBs are **not** shipping as “HD/photoreal.” Open options: Mapbox/Google photoreal 3D tiles for the intro, or user-supplied paid/clean architectural assets. Do not treat muddy photogrammetry as done.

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
    mapAtmosphere.ts   # Golden-hour palette, building filter, landmark pins
    sunLighting.ts
    demoLook.ts        # Stage 1 presentation bias (force golden hour)
    landmarks.ts
    sydney.ts
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint
