# How to use Sydney Live

Open **[https://sydney-live.vercel.app](https://sydney-live.vercel.app)** or run the app locally.

The first paint is a harbour-dusk loading screen: the Sydney Live wordmark, harbour coordinates, and two readiness rows — **Harbour scene** and **Live Sydney feeds**. The screen stays until the starting map tiles or photoreal 3D tiles are loaded and the core feeds have settled, then it fades into **Live** over Sydney Harbour. If a tile host or API is slow, the window still opens after 40 seconds.

This guide matches the current HUD: five focus views, five camera presets, a 2D / 3D toggle, Catch the Sunset, the 24-hour Sky scrubber, and ambient kiosk mode.

## The HUD

| Region | What it does |
| --- | --- |
| Top left | Brand, Sydney clock, temperature, weather, sunset / sunrise score, golden-hour line |
| Top centre | Focus views: **Live**, **Sky**, **Roads**, **Coast**, **City** |
| Under the views | Camera presets: **Harbour**, **Bridge**, **CBD**, **Bondi**, **Airport** |
| Top right | **2D** / **3D**, **Ambient**, **Link** (copy view URL) |
| Bottom left | **Key** — collapsed map legend for the current view |
| Bottom centre | **Timelapse** chip (except on Sky, where the scrubber is already open) |
| Bottom dock | Live-only layer pills and the transit feed label (**Live** or **Demo**) |
| Bottom right | 5.5 px attribution strip |

Single-click a vehicle, plane, ship, camera, or spot to **inspect**. **Zoom to** or a double-click flies the camera. Dragging or zooming the map cancels follow.

## Focus views

### Live

The default window. Transit vehicles move on the harbour and rail corridors. Default layers: Trains, Metro, Light Rail, Ferries, and Flights **on**; NSW TrainLink, Buses, Lines, Ships, Hubs, and Sunset **off** until you turn them on (Sunset also auto-shows from 60 minutes before golden hour through sunset).

Click a vehicle for the inspector: route name, destination, heading, speed, delay, next stop when known, **Zoom to**, and **Follow**.

The bottom dock:

| Pill | Default | Notes |
| --- | --- | --- |
| **All** | — | Turns on Lines, Trains, NSW TrainLink, Metro, Buses, Ferries, Light Rail, Flights, and Sunset. Ships and Hubs stay as they are. |
| **Lines** | Off | OSM-derived corridor ribbons |
| **Trains** | On | Sydney Trains |
| **NSW TrainLink** (short: **Regional**) | Off | Regional services |
| **Metro** | On | |
| **Light Rail** (short: **Rail**) | On | Inner West, CBD & South East, Parramatta |
| **Ferries** | On | Boat silhouettes, distinct from AIS ships |
| **Buses** | Off | |
| **Flights** | On | ADS-B over Sydney |
| **Sunset** | Auto | Named Catch pins |
| **Ships** | Off | Open Waters AIS, shown as white arrows |
| **Hubs** | Off | Central, Circular Quay, Town Hall, Wynyard, Martin Place, Chatswood, Parramatta, Barangaroo, Manly Wharf. Click a hub for the departures board. |

Delay rings: amber at **5+ min** late, red at **8+ min** late.

### Sky

Sunrise and sunset scores on a shared `/100` scale (Poor / Fair / Good / Great / Epic). Cloud, rain, visibility, and humidity. ARPANSA UV. BoM wind and gusts for Observatory Hill, Sydney Airport, and Olympic Park, with station pins on the map. Inferred YSSY runway flow (`Inferred from live tracks & wind`). Optional RainViewer radar (past frames only, max zoom 7). Radar tiles draw on the 2D map; in 3D the panel offers **Switch to 2D**.

Time chips jump the preview: **Now**, **Sunrise**, **Golden morning**, **Golden evening**, **Sunset**, **Night**.

On Sky, Catch the Sunset can retarget to **sunrise** when the next sky event is a morning one.

### Roads

TfNSW live traffic cameras and open hazards (incident, roadwork, major event, flood, fire). Click a camera for the still, refresh time, and **Zoom to**. Without `TFNSW_API_KEY` the panel shows a needs-key / unavailable state.

### Coast

Bondi and Harbour marine (swell, wind). Beachwatch water-quality pins. Fort Denison high / low tides and a harbour tide sparkline. Modelled water temperature. **Ships** is on by default in Coast. Recent Sydney SharkSmart detections appear when the feed has them. Open Waters AIS attribution is on the panel.

### City

On-time / delayed counts, **NSW Grid Pulse** (AEMO NSW1 demand, price, interchange, fuel mix), and tabs for **Alerts**, **Park&Ride**, **Air**, and **Bushfire**. **Hubs** is opt-in. RFS incidents can be selected and zoomed.

## 3D and 2D

- With a Cesium ion token, the default engine is **3D** (Google Photorealistic 3D Tiles).
- Without a token, the default is **2D** (MapLibre + OpenFreeMap dark style, restyled toward harbour light).
- Choosing **3D** without a token keeps 2D and shows: *Set NEXT_PUBLIC_CESIUM_ION_TOKEN to light up photoreal 3D. The 2D city stays live.*
- If Cesium fails to start, the app falls back to 2D.

`?mode=2d` or `?mode=3d` pins the engine. Legacy `?view=2d` / `?view=3d` still sets map mode.

## Camera presets

| Preset | `cam=` | What you see |
| --- | --- | --- |
| Harbour | `harbour` | Hero stand over Cremorne / Neutral Bay looking at the Bridge, Opera House, Quay, and CBD |
| Bridge | `bridge` | Closer Bridge cluster |
| CBD | `cbd` | City towers |
| Bondi | `bondi` | Bondi Beach aerial |
| Airport | `airport` | YSSY, with runway-flow readout on Sky / Airport |

Preset flies take about **1.8 s** in normal use and **4.2 s** in ambient mode.

## Follow a vehicle, flight, or ship

1. Click the entity.
2. Press **Follow** on the inspector (or the follow pill).
3. The camera chases behind the heading. A pill reads `Following … · Stop`.

Follow stops on **Esc**, drag, zoom, a camera preset, a 2D / 3D change, **Stop**, or after the target goes missing for four checks.

## Sky scrubber and Timelapse

On Sky the scrubber is always there. On other views, press **Timelapse**.

| Control | Action |
| --- | --- |
| Scrubber | Sydney local time, 00:00–23:59. Marks: Night, Sunrise, Midday, Sunset |
| **Play** / **Pause** | Sweep the day. A full day takes **28 s** at 1× |
| **1×** / **2×** | Speed |
| **Loop** | Repeat the day |
| **Back to Live** | Return to the real clock |
| Close | Hide the scrubber on non-Sky views |

While previewing, the HUD labels `Simulated · HH:MM AEDT` (or AEST). Flights, transit, and ships stay live.

## Catch the Sunset

Open it from the header score, for example `Sunset 66/100 · Good`.

- Default origin: **Circular Quay / CBD**.
- Ten spots: Mrs Macquaries Chair, Observatory Hill, Barangaroo Reserve, Balls Head Reserve, Blues Point Reserve, Cremorne Point, Bradleys Head, Wendy Whiteley's Garden, Bondi Icebergs, Dobroyd Head.
- Verdicts: **Make golden hour**, **Make sunset**, **Too late**, or **Timing…**.
- Curated CBD legs are used until you opt in to location.
- **Use my location** asks the browser once. With `TFNSW_API_KEY`, times come from TfNSW Trip Planner (**Live TfNSW**). Otherwise the panel shows a labelled **rough estimate** (Sydney detour factor, not live routing).
- If permission is denied or times out, the origin stays Circular Quay / CBD and a short note explains why.
- **Google Maps directions** opens transit directions to the selected spot.
- Pins show readable names on both 3D and 2D. The selected catch is highlighted.
- Deep-link a spot with `?spot=mrs-macquaries` (any catalog id).

Sunset score tooltip: colour comes from cloud layers — low cloud can block the horizon; broken mid and high cloud often catch gold and pink; rain, haze, and humidity lower the score.

## Ambient kiosk mode

Press **Ambient**, or open `?kiosk=1`.

- Tours Harbour → Bridge → CBD → Bondi → Airport, dwelling **18 s** on each preset.
- After **4 s** idle the HUD chrome fades. Move the pointer to wake it.
- Pointer down, touch, or wheel pauses the tour for 18 s.
- Follow and `prefers-reduced-motion` pause preset drift.
- The attribution strip stays visible.
- **Esc** exits ambient mode (and stops follow).

A short hint appears when ambient starts: *Ambient tour on · auto-flies views & hides HUD after 4s idle · Esc to exit*.

## Map Key

**Key** opens a per-view legend (train glyphs, ferry vs ship, Beachwatch colours, cameras, hazards, and so on). `?key=1` opens it on load. **Esc** closes the legend.

## Shareable URLs

The address bar updates as you change view, camera, map mode, ambient, and Key. **Link** copies the full URL.

| Param | Values | Default |
| --- | --- | --- |
| `view` | `live` `sky` `roads` `coast` `city` | `live` |
| `cam` | `harbour` `bridge` `cbd` `bondi` `airport` | Harbour framing |
| `mode` | `2d` `3d` | Token-dependent |
| `kiosk` | `1` or `true` | Off |
| `key` | `1` or `true` | Off |
| `spot` | Catch spot id | None |

Legacy: `?focus=` is accepted as a focus alias and rewritten to `view`. Unknown values fall back to defaults.

QA switches (for screenshots and demos):

| Param | Values |
| --- | --- |
| `forceCatch` | `make` `miss` |
| `forceSunset` | `epic` `poor` `clear` |
| `forceWeather` | `rain` `cloud` `clear` |

## Keyboard

| Key | Action |
| --- | --- |
| `Esc` | Stop follow, exit ambient, close the map Key |

There are no other global shortcuts.

## Mobile

On a narrow phone the header stacks telemetry under the brand. Ambient's label hides. The layer dock uses short names and scrolls. Panels sit lower. The Sky scrubber goes full width. Catch the Sunset caps its height so the map stays visible. Extra telemetry hides on mid-width screens.

Use the same views, presets, Catch, Timelapse, and Link controls. Location for Catch still needs a tap on **Use my location** and a browser permission prompt.

## Feed labels

| Label | Meaning |
| --- | --- |
| **Live** | Keyed TfNSW (or a live public feed) |
| **Demo** | Simulator or demo fallback |
| **Needs key** | TfNSW route waiting on `TFNSW_API_KEY` |
| **unavailable** / **stale · retrying** | Upstream miss; last good snapshot may still show |

See [troubleshooting.md](troubleshooting.md) when a feed stays dark.
