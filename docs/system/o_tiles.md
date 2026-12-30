# Map tiles and terrain

A map on screen is made of many small square pictures, called tiles. This part is the outside services that hand out those pictures, the heights of the ground, and the two map programs the app downloads. The climber's device asks them directly. No key is needed for any of them.

## What it does

What each request reveals is which squares of ground are on screen (and, like any web request, the device's network address). No name or account is added by the app.

| Address | What we ask it for | When |
| --- | --- | --- |
| `server.arcgisonline.com` | Satellite pictures (used when no layer is named), up to zoom 19 | "Satellite", and the picture on the 3D view |
| `tile.openstreetmap.org` | Street map tiles, up to zoom 19 | "Street" |
| `tile.opentopomap.org` | Topographic map tiles, up to zoom 17 | "Topo" |
| `a.tile.opentopomap.org` | Nine tiles at zoom 11 | The "Open fire map" card on a route |
| `opentopomap.org` | Nothing. It is the link in the map's credit line | Only if tapped |
| `basemap.nationalmap.gov` | US government satellite and topo tiles, to save for offline use | Saving a climb's map |
| `gibs.earthdata.nasa.gov` | Recent satellite pictures of snow | The "Snow" layer |
| `cmr.earthdata.nasa.gov` | The list of satellite passes over one point in the last 60 days, with cloud cover. We send latitude, longitude and a start date | When "Snow" is used on a map with a point |
| `s3.amazonaws.com` | Height-of-ground tiles (a public data set called Terrain Tiles) | The slope overlay, the shade map, the 3D view |
| `cdnjs.cloudflare.com` | The map programs themselves: Leaflet 1.9.4 (flat maps) and MapLibre 4.7.1 (3D) | The first map that opens |

Zooming past the deepest tile enlarges it, up to zoom 21.

## Step by step

**Opening a map**
1. The app loads Leaflet from `cdnjs.cloudflare.com`. It gives the browser a fingerprint of the exact file, so a changed file is refused.
2. Leaflet then asks for the tiles of the chosen layer.

**Snow layer**
1. The app asks NASA's list for passes by two satellites over the point.
2. It picks a recent pass that is not too cloudy (at most 50% cloud).
3. It draws that day's pictures. If the list does not answer or is empty, it uses a coarser daily picture for the last 30 days.

**Slope and shade**
1. Height tiles are downloaded.
2. The device itself works out steepness, or where the ground casts a shadow.

**Saving a map for offline**
1. The app chooses squares along the way in, with 1 km either side; a climb known only by one point gets 2 km around it.
2. Zoom levels 8 to 16, at most 1,500 squares for each of two layers (satellite and topo).
3. It downloads 6 at a time, each with a 20-second limit and one retry, into the device's own database. Squares already saved are skipped.
4. Only the US government service is used for this. The other three map sources are not bulk-downloaded.

## States and edge cases

- With no signal, a square that fails to load is replaced by the saved copy, if there is one. Past zoom 16 the zoom-16 square is enlarged.
- The two Leaflet files are kept by the app's offline worker, so a saved climb's map can open with no signal. MapLibre is not, and 3D needs a connection.
- A failed Leaflet load is tried again by the next map.
- Fire map with no library: "Map couldn't load"; the fire list still works.
- 3D view: "The 3D map couldn’t load. Check your connection, or use the flat map." after an error or 25 seconds. A device that cannot draw 3D is told so.
- Shade map: "Couldn’t load the terrain around this crag, so no shade is drawn. This says nothing about sun or shade." with "Try again". The last 3 blocks of terrain are kept in memory.
- A missing height tile is drawn without shade, and said.
- The fire map card's tiles that fail are hidden; the button stays.
- Satellite pass lists are kept in memory, per point, until reload. A failed list is not kept.
- How long the browser keeps ordinary tiles is left to the browser; the app sets nothing.

## Rules

- A credit line is printed on the map only where a licence requires it: OpenStreetMap, OpenTopoMap, Esri, and the terrain data when slope is on. The 3D view also credits its terrain.
- Saving tiles for offline use is limited to the public-domain US source.
- The security rule of the built site lets programs load only from the app itself, `cdnjs.cloudflare.com` and the captcha address. With ads switched on that rule is dropped.

## Reads and writes

Saved tiles live on the device in a browser database named `climbmatch-tiles`. No server table is involved. The team manager on the owner's Mac tries one sample tile from `tile.openstreetmap.org`, `a.tile.opentopomap.org`, `server.arcgisonline.com` and `basemap.nationalmap.gov`.

## What else changes

Removing a saved climb deletes its squares, except those another saved climb still needs.

## Limits and known gaps

- The US saved tiles hold little or nothing outside the US.
- A full or blocked device stops the save, and the result says so.
- The hillshade layer called "Relief" uses `elevation.nationalmap.gov`, described on the place lookups page.
- Not confirmed: the usage limits of these services, and whether any charges. The code states no charge. OpenStreetMap and OpenTopoMap run on shared public servers.

## Where the code is

- `lib/mapKit.jsx`: `baseTileLayer()`, `loadLeaflet()`, `warmLeafletOffline()`, the snow and slope layers
- `lib/offlineTiles.js`: `saveRouteMapOffline()`, `routeTileKeys()`, `removeRouteMapOffline()`
- `lib/ShadeMap.jsx`, `lib/terrainShade.js`
- `lib/Route3DView.jsx`
- `lib/FireNearRoute.jsx`: the map card
- `public/sw.js`: keeps the Leaflet files
- `scripts/lib/vite-csp.mjs`: the security rule
