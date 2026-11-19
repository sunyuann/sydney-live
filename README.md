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
| Intro | Real Opera/harbour **drone cinematic** (Pexels) → Enter city → MapLibre |
| Map | MapLibre GL (free OpenFreeMap vector tiles) |
| Buildings | Filtered `fill-extrusion` massing + landmark glow markers |
| Sun | `suncalc` → MapLibre light + sky from Sydney lat/lng |
| Mood | Shared `src/lib/cityMood` module (subscribe-ready for future sound) |
| Vehicles | deck.gl later — not in Stage 1 |

No Mapbox token. No TfNSW key. No weather API key.

## Demo mode

- Map tiles: public OpenFreeMap (`tiles.openfreemap.org`) — no key.
- Harbour intro: real Sydney Opera / harbour **drone footage** (Pexels, graded cinematic) — Opera-first, real water; Bridge optional. Then **Enter city** → MapLibre. Zero API keys. Credits: [public/intro/ATTRIBUTION.md](public/intro/ATTRIBUTION.md). Legacy GLB experiments remain under `public/models/` for reference.
- Lighting: Stage 1 demo forces a golden sunset look (`DEMO_LOOK`); solar elevation/azimuth stay real for later stages.
- Weather / sunset score / network health: placeholders on `cityMood` until later stages.
- **TfNSW API key arrives in a later stage** for live transit. Do not put secrets in the client.

## First load

1. Opera-first drone cinematic — real harbour water, golden open, then aerial Opera.
2. **Enter city** (primary) pulls back into MapLibre. **Skip** or soft auto-continue.
3. City continues golden-hour lighting from `cityMood` / solar position — “the city, lit by the real sun.”

### Intro footage

See [public/intro/ATTRIBUTION.md](public/intro/ATTRIBUTION.md) (Pexels).

### Feasibility notes

- **Blender / Unreal** offline render: not in this environment (no Blender/UE install, no GPU). Possible later on a GPU box with paid/clean assets.
- **Photoreal 3D tiles** (Mapbox/Google): strongest live 3D path; needs API secrets — none bound yet.
- **Shipped path:** real drone video intro (whoa-factor in first seconds) → MapLibre city shell.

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
