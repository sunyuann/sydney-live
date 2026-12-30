# Development

## Requirements

- Node.js **20.9+** (Next.js 16 engine requirement)
- npm
- A WebGL-capable browser

To regenerate media you also need Chrome or Chromium, `playwright-core`, Python 3 with Pillow, and optionally `ffmpeg`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Copy Cesium assets, then Next.js dev server on [http://localhost:3000](http://localhost:3000) |
| `npm run build` | Copy Cesium assets, then production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Node test runner via `tsx --test` — **143** tests in **49** suites |
| `npm run copy-cesium` | Copy Cesium Workers / Assets / Widgets into `public/cesium` |
| `node scripts/capture-media.mjs` | Capture README stills from a running app |
| `python3 scripts/build-corridor-shapes.py` | Rebuild OSM-derived corridor shapes (optional) |

## Local setup

```bash
git clone https://github.com/sunyuann/sydney-live.git
cd sydney-live
npm install
cp .env.example .env.local   # optional keys
npm run dev
```

Without `.env.local` the app still runs: 2D map, demo transit, keyless public feeds.

## `.env.local`

`.env*` is git-ignored except `.env.example`. Never commit real tokens.

```bash
# Server only — never NEXT_PUBLIC_*
TFNSW_API_KEY=

# Browser-visible Cesium ion token
NEXT_PUBLIC_CESIUM_ION_TOKEN=
# NEXT_PUBLIC_CESIUM_TOKEN=
# CESIUM_ION_TOKEN=
```

| Variable | Notes |
| --- | --- |
| `TFNSW_API_KEY` | Live GTFS-RT, Trip Planner, traffic, Park&Ride, alerts, departures, stop finder |
| `NEXT_PUBLIC_CESIUM_ION_TOKEN` | Preferred public Cesium token; inlined at build time |
| `NEXT_PUBLIC_CESIUM_TOKEN` | Alternate public name |
| `CESIUM_ION_TOKEN` | Server-only; `/api/scene` forwards it to the client |

Restart `npm run dev` after edits. Rebuild production after changing a `NEXT_PUBLIC_*` token.

Free signup:

- TfNSW Open Data Hub: [https://opendata.transport.nsw.gov.au/](https://opendata.transport.nsw.gov.au/)
- Cesium ion Community token: [https://ion.cesium.com/tokens](https://ion.cesium.com/tokens)

## Tests, lint, types, build

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm audit
```

Tests live next to the modules they cover (`src/lib/**/*.test.ts` and `src/components/loading/LoadingScreen.test.ts`): URL params, camera presets, ambient mode, boot readiness, loading-screen markup, GTFS parse, trip updates, stop names, sky scrubber and timelapse, vessel parse, server cache, and more.

## Project layout

```
sydney-live/
├─ src/app/            App Router page + /api proxies
├─ src/components/     HUD, Cesium, MapLibre, view panels
├─ src/hooks/          client feed pollers
├─ src/lib/            domain logic, caches, motion
├─ scripts/
│  ├─ copy-cesium.mjs
│  ├─ capture-media.mjs
│  ├─ capture-clips.mjs
│  └─ build-corridor-shapes.py
├─ docs/               this documentation suite
├─ docs/media/         screenshots, GIFs, MP4s
├─ public/             static assets; Cesium copies here at dev/build
└─ .env.example
```

## Regenerating screenshots, GIFs, and videos

`scripts/capture-media.mjs` drives headless Chrome against a running app. Defaults capture production; point `BASE_URL` at localhost while developing.

```bash
# one-off tooling (not app dependencies)
npm install --no-save playwright-core
# python3 + Pillow, Chrome/Chromium, optional ffmpeg

# production (default)
node scripts/capture-media.mjs

# local
npm run dev
BASE_URL=http://localhost:3000 OUT_DIR=docs/media node scripts/capture-media.mjs
```

| Variable | Default | Role |
| --- | --- | --- |
| `BASE_URL` | `https://sydney-live.vercel.app` | App origin |
| `OUT_DIR` | `<repo>/docs/media` | Named stills |
| `WORK_DIR` | OS temp `sydney-live-media-work` | Scratch frames |
| `CHROME_PATH` | first Chrome/Chromium found | Browser binary |

The script waits for photoreal tiles, rejects blank / lavender frames, and writes:

- `hero-harbour.png`, `bondi-3d.png`, `catch-sunset.png`, `transit-inspector.png`
- `sky-timelapse.png`, `coast-panel.png`, `roads-panel.png`, `phone.png`, `loading-screen.png`
- scratch: camera presets, day-strip sources (`strip-dawn.png` …), timelapse frames `tl-000.png` …

Encode the day strip and timelapse clip when `ffmpeg` is installed:

```bash
node scripts/capture-media.mjs --assemble
```

Tour, views, timelapse, and the combined demo (`tour.gif` / `tour.mp4`, `views.gif` / `views.mp4`, `timelapse.gif` / `timelapse.mp4`, `demo.mp4`) are recorded frame-by-frame at a steady 30 fps with eased camera motion:

```bash
BASE_URL=http://localhost:3000 OUT_DIR=docs/media node scripts/capture-clips.mjs
```

The page must be opened with photoreal 3D available. `?capture=1` lets the script set Cesium camera poses between frames so the encode is not a real-time screen grab.

`--help` prints flags. `--out` / `--work` / `--base` override the env vars.

## Deploying

### Vercel (live app)

Production: **[https://sydney-live.vercel.app](https://sydney-live.vercel.app)**, auto-deployed from `main`.

1. Import `sunyuann/sydney-live` in Vercel (or keep the existing project).
2. Set environment variables for Production (and Preview if you want keyed previews):
   - `TFNSW_API_KEY`
   - `CESIUM_ION_TOKEN` and/or `NEXT_PUBLIC_CESIUM_ION_TOKEN`
3. Redeploy after changing a `NEXT_PUBLIC_*` value so the client bundle picks it up.

**Deployment Protection.** Vercel can put preview deployments behind SSO / Vercel Authentication. A preview URL that returns a login page is expected when protection is on. The production hostname `sydney-live.vercel.app` is the public app. Use production (or a protection bypass) when capturing media or sharing a link.

`NEXT_PUBLIC_*` Cesium tokens are visible in the browser by design. Keep `TFNSW_API_KEY` server-only.

### Other hosts

```bash
npm run build
npm start
```

Serve over HTTPS if you want Catch **Use my location** (geolocation needs a secure context, except on localhost).

## Code conventions

- TypeScript throughout `src/`.
- App Router route handlers under `src/app/api/`.
- Domain logic in `src/lib/`; UI in `src/components/`.
- Public copy goes through `publicLabels` / `cleanStopName` so raw IDs stay off the HUD.
- Do not commit `.env.local` or real API keys.

## Related docs

- [Architecture](architecture.md)
- [Data sources](data-sources.md)
- [Troubleshooting](troubleshooting.md)
