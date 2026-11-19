# Sydney Live

A real-time 3D window onto Sydney — solar-lit city massing, live transit, live weather, sunset predictor, atmospheric chrome, demo mode with **zero API keys**.

Stage 1: city map shell.  
Stage 2: live transit.  
Stage 3: live weather (Open-Meteo).  
Stage 4: **sunset predictor** (score + cloud-layer reason).  
Catch-the-sunset spots / sound come later.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo mode (default)

No keys required.

- `/api/transit` — demo GTFS-RT simulator (or TfNSW when keyed)
- `/api/weather` — Open-Meteo (demo fallback)
- `/api/sunset` — Open-Meteo cloud layers → sunset score (demo fallback)

### Live TfNSW feeds (optional)

```bash
# .env.local — server only, never NEXT_PUBLIC_*
TFNSW_API_KEY=your_key_here
```

Get a key: [Open Data Transport NSW](https://opendata.transport.nsw.gov.au/).

## Stack

| Layer | Choice |
| --- | --- |
| Map | MapLibre + OpenFreeMap |
| Transit | deck.gl + `/api/transit` |
| Weather | Open-Meteo `/api/weather` |
| Sunset | Open-Meteo cloud layers → `/api/sunset` score |
| Mood | `cityMood` (network, weather, sunsetScore) |

## Stage 4 features

- Score /100 + grade (Poor → Epic)
- Plain-English reason from **cloud type/placement** (low vs mid/high), not just “cloudy”
- Countdown to golden hour + sunset
- Glassy Sunset panel; weather + transit unchanged

## Scripts

- `npm run dev` / `npm run build` / `npm start` / `npm run lint`
