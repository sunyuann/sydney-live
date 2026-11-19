# Landmark model credits

## Sydney Opera House

- **Title:** Sydney Opera House, Sydney, Australia  
- **Author:** Brian Trepanier ([@CMBC](https://sketchfab.com/CMBC))  
- **Source:** [Sketchfab](https://sketchfab.com/3d-models/sydney-opera-house-sydney-australia-73267b70f8fd46a8a175bd51f1c77b1c)  
- **Distribution:** [SOAR `models-v1.0.0` `glb_models.zip`](https://github.com/Robotics-STAR-Lab/SOAR/releases/download/models-v1.0.0/glb_models.zip) (`sydney_opera_house_sydney_australia.glb`)  
- **License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)  
- **Notes:** Photogrammetry mesh + JPEG albedo (Draco). Full atlas kept at **4096²** (earlier 2048 downsize crushed sail detail). Maps **do** bind at runtime; quality is still noisy photogrammetry — **not** photoreal ceramic tiles. Placed at Bennelong Point via WGS84 → local metres (`src/lib/harbourGeo.ts`), ~650m from Bridge mid-span.

## Sydney Harbour Bridge

- **Title:** Sydney Harbour Bridge  
- **Author:** Rory Squires ([bobthebuilder12](https://www.thingiverse.com/bobthebuilder12))  
- **Source:** [Thingiverse thing:4141871](https://www.thingiverse.com/thing:4141871) (parts A + B)  
- **License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)  
- **Notes:** STL parts combined, oriented Y-up with the arch upright, scaled to the real ~503–511m pylon span. **No albedo textures** (solid steel material) — free textured Bridge GLBs were not downloadable without Sketchfab auth / paid stores. Placed on Dawes ↔ Milsons (N–S) via `harbourGeo.ts`.
