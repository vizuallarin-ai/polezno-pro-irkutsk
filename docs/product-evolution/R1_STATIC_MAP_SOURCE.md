# R1 static geographic preview source (single pilot)

This is a locally rendered static street base, not a Yandex tile/cache and not pedestrian routing. The interactive Yandex map remains unchanged and user-initiated. The native CMS points are projected at render time; their data are **not** baked into the base image.

## Source and licence

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
- [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines); [Produced Work guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline).
- One bounded read-only query against the public Overpass instance at https://overpass-api.de/api/interpreter (no runtime API traffic). Query is preserved verbatim in `public/map-assets/r1/overpass-query.txt`.
- Data timestamp: 2026-12-26T02:08:49Z. BBox longitude/latitude: 104.2890,52.2857,104.3075,52.2925. Raw public extract 904842 bytes, SHA-256 `1365418c80be1362589e1e03d687940c12a8ebc91d8ed940fbf895be7eaa0d94`. The same exact bytes are downloadable as gzip at `/map-assets/r1/osm-source.json.gz` (ODbL). No account, CMS, private or customer data in this extract.
- 1311 source features, 728 road/path ways, 571 closed buildings, 12 closed parks; labels are native OSM name tags. The renderer styles/omits categories for legibility without changing coordinates. No other data layer is merged into the extract.
- Equirectangular rectangle, northwest upper-left, same fixed bounds used by `lib/route-geometry/r1-static-preview.ts`. Approximate map scale at center latitude; no pedestrian geometry or distances claimed. Public on-map credit/caption links to OSM copyright and the exact underlying extract.

## Reproduce offline

From this exact commit with locked dependencies installed, Linux Node22 and DejaVu Sans font:

```sh
node scripts/render-r1-static-map.mjs public/map-assets/r1/osm-source.json.gz public/map-assets/r1/street-base.webp
```

The script requires no network and reads only the saved OSM data. Raster output is 1920×1160 WebP; no native stop titles, points or paths in that file. No publishing from the script. The map is an approximate orientation aid; field verification and real path geometry are separate.

Do not expand to other routes/cities or make runtime Overpass requests. A reviewed new base extent may be generated later from licensed extracts, with provenance and acceptance. If native points cannot all be represented within this exact extent (or the image fails to load), render the existing truthful coordinate-only landmark scheme instead.
