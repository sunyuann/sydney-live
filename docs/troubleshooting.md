# Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| Loading screen stays up for several seconds | Scene tiles or a core feed is still settling | Wait. The overlay tracks harbour scene tiles and live feeds, then opens. After 40 seconds it dismisses even if a tile host or API is slow. |
| Map stays 2D after pressing **3D** | No Cesium ion token | Set `NEXT_PUBLIC_CESIUM_ION_TOKEN` or `CESIUM_ION_TOKEN`, restart `npm run dev`, or rebuild if the token is `NEXT_PUBLIC_*`. The hint reads *Set NEXT_PUBLIC_CESIUM_ION_TOKEN to light up photoreal 3D.* |
| 3D starts, then drops to 2D | Cesium failed to create the viewer or tileset | Check the browser console and WebGL. Confirm the ion token is valid and allowed for your origin. The 2D city stays live. |
| Photoreal tiles stay lavender or empty | Tiles still streaming, blocked WebGL, or token / ion quota | Wait a few seconds. Enable hardware acceleration. Check `chrome://gpu`. On a headless capture box, SwiftShader flags in `scripts/capture-media.mjs` are expected. |
| Fan spins up / 3D stutters | Photoreal 3D Tiles are GPU-heavy | Switch to **2D**, close other GPU tabs, or use a machine with a discrete GPU. Hidden tabs already slow polling. |
| Transit dock says **Demo** | `TFNSW_API_KEY` unset | Add the server-only key to `.env.local` or Vercel env and restart / redeploy. Demo vehicles are intentional without a key. |
| Roads / alerts / Park&Ride say needs key or unavailable | Same TfNSW key, or upstream error | Set `TFNSW_API_KEY`. If the key is set, wait for the 90 s / 45 s cache and retry. |
| TfNSW HTTP 429 | Open Data rate limit | The server caches and holds last-good snapshots. Wait, then reload. Catch trips are also limited to 24 requests per IP per minute. |
| Inspector shows a route but no next stop | Stop name unresolved | Curated names cover major stations. With a TfNSW key, `/api/transit/stop-name` asks Stop Finder. If the name still looks like a raw ID, the row is omitted on purpose. |
| Sydney Trains heading / speed missing | Track-circuit GTFS-RT often omits bearing and speed | The inspector hides empty fields. Motion may be inferred from consecutive polls. |
| Flights missing or labelled demo | adsb.lol budget, 429, or sparse sky | The server caches ~3 min and backs off after 429. Demo aircraft fill a sparse harbour. Wait and reload. |
| No harbour ships | AIS quiet, reader idle, or Ships layer off | Coast turns Ships on by default. On Live, enable **Ships**. The reader tears down after 90 s idle and reconnects on the next poll. |
| UV / tides / BoM / radar unavailable | Upstream miss | Panels show unavailable or hold the last snapshot. These feeds are keyless; retry later. |
| Radar on in 3D does nothing visible | Radar tiles draw on the 2D map | Use **Switch to 2D** on the Sky panel. |
| Catch **Use my location** does nothing | Permission denied, timeout (8 s), or insecure origin | Allow location for the site. Use HTTPS or localhost. On failure the origin stays Circular Quay / CBD with a note. |
| Catch times say **Rough estimate** | No TfNSW key, Trip Planner miss, or 429 | Live routing needs `TFNSW_API_KEY`. The estimate is labelled and is not live TfNSW routing. |
| Timelapse sky moves but trains do not follow the scrubber | By design | Simulated sky is labelled. Flights, transit, and ships stay live. Press **Back to Live** to restore the real sun clock. |
| Ambient HUD disappeared | 4 s idle fade | Move the pointer. **Esc** exits ambient mode. |
| Follow camera stopped | Drag, zoom, preset, view change, **Esc**, or stale target | Click the entity and press **Follow** again. |
| Preview URL shows a Vercel login | Deployment Protection on previews | Use [https://sydney-live.vercel.app](https://sydney-live.vercel.app) for the public app, or sign in to Vercel for the preview. |
| `NEXT_PUBLIC_*` token change did nothing in production | Public env is inlined at build time | Redeploy after changing the token. |
| Port 3000 in use | Another dev server | Stop it, or run `npx next dev --port 3001` after `npm run copy-cesium`. |
| `npm run build` fails copying Cesium | `node_modules/cesium` missing | `npm install`, then `npm run copy-cesium`. |

## WebGL check

1. Open `chrome://gpu` (or the equivalent).
2. Confirm WebGL and WebGL2 are hardware accelerated.
3. Reload Sydney Live.

2D MapLibre still needs WebGL. If both engines fail, the canvas stays empty.

## Keys checklist

```bash
# .env.local — placeholders only
TFNSW_API_KEY=
NEXT_PUBLIC_CESIUM_ION_TOKEN=
```

- TfNSW token: [Open Data Hub](https://opendata.transport.nsw.gov.au/) → Profile → API Tokens. Shown once.
- Cesium: [ion.cesium.com/tokens](https://ion.cesium.com/tokens).

Never paste real keys into issues, screenshots, or docs.

## Still stuck

- [How to use](how-to-use.md)
- [Data sources](data-sources.md)
- [Development](development.md)
