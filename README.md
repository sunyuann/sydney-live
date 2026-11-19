# Sydney Live

A real-time 3D window onto Sydney — solar-lit city massing, live transit, live weather, sunset predictor, Catch-the-sunset spots, atmospheric chrome, demo mode with **zero API keys**.

Stage 1: city map shell.  
Stage 2: live transit.  
Stage 3: live weather (Open-Meteo).  
Stage 4: sunset predictor (score + cloud-layer reason).  
Stage 5: **Catch the sunset** (curated spots + PT reachability).  
Trails / sound come later.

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
- `/api/spots` — curated Catch spots + reachability vs golden hour / sunset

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
| Catch | Curated spots + demo PT legs → `/api/spots` |
| Mood | `cityMood` (network, weather, sunsetScore) |

## Stage 5 features

- Curated west-facing / harbour viewing spots on the map
- Public-transport reachability from Circular Quay / CBD (curated legs + buffer)
- Verdict: make golden hour / make sunset / too late
- Glassy Catch panel; fly-to on select; pin colours by verdict
- QA: `?forceCatch=make|miss`, `?spot=<spot-id>` (e.g. `cremorne-point`, `bondi-icebergs`); also `?forceSunset=epic|poor|clear`

## Scripts

- `npm run dev` / `npm run build` / `npm start` / `npm run lint`
