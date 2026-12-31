# Maps

This is the shared code behind the app's maps. It holds the map pictures and where they come from, the layer buttons, the slope and relief shading, the "Me" button that shows where you are, the 3D view, the tool that follows footpaths while you draw, and the sums that work out which ground is in shade.

## What it does

**The map kit, `lib/mapKit.jsx`**

The base layers, and where each picture comes from:

| Button | Comes from | Real detail to zoom |
|---|---|---|
| Street | `tile.openstreetmap.org` | 19 |
| Satellite | `server.arcgisonline.com` (Esri) | 19 |
| Topo | `tile.opentopomap.org` | 17 |
| Snow | `gibs.earthdata.nasa.gov` (NASA satellite passes) | 12, or 9 for the daily view |

The first three can be enlarged to zoom 21; past their real detail the picture is only magnified. Snow stops at zoom 14, or 11 for the daily view. Two shadings can be laid over a base layer, both from zoom 11:

- **Slope** colours steep ground: yellow from 27°, orange from 30°, red from 35°, purple from 45°, near-black from 60°. The colours are worked out on the device from height tiles at `s3.amazonaws.com`.
- **Relief** draws the shape of the ground from the US Geological Survey's height model at `elevation.nationalmap.gov`. Its key says whether the ground at the middle of the map was surveyed by lidar.

The exported pieces:

- `loadLeaflet()` fetches Leaflet, the library that draws the flat maps, from `cdnjs.cloudflare.com`. `warmLeafletOffline()` fetches it early, for a saved climb.
- `applyBaseLayer()`, `baseTileLayer()`, `fitZoomToLayer()`, `layerSharpZoom()` and `isSnowLayer()` swap and limit the base layers.
- `BaseLayerToggle` is the row of layer buttons. The one in use has an orange edge and white words, and keeps the same dark fill as the rest so it reads over any map; Slope and Relief look the same when switched on. `ViewToggle` is the List / Map switch.
- `useOverlays()` holds the Slope and Relief switches. `reliefKind()` and `reliefWords()` word the relief key.
- `useFollowMe()` follows your position. `LocateButton`, `locateLabel()` and `fmtFixAcc()` draw its button.
- `addTileCredit()`, `TILE_CREDIT`, `SLOPE_CREDIT` and `useCreditLift()` print the credits the picture licences require, and keep buttons clear of them.
- `pinHtml()` draws an area pin with its name curved round it. `tipText()` makes a name safe to print in a map label.
- `searchPlaces()` looks up a town, county or zip typed into a map.
- `MAP_TILE_URLS`, `SLOPE_BANDS`, `FIX_STALE_MS`, `FIX_LOST_MS` and `acceptFix()` are shared values and rules.

**The 3D view, `lib/Route3DView.jsx`.** Opened by the **3D** button. It drapes Esri's satellite picture over real terrain and draws the route line, climbers' tracks and pins on it. It uses a second library, MapLibre, also from `cdnjs.cloudflare.com`.

**Following footpaths, `lib/trailRouting.js`.** `routeLeg()` asks `brouter.de` for the footpath between two points you tapped. `pathLenM()` measures a line in metres.

**Draw the approach, `lib/DrawRoute.jsx`.** `DrawRouteView` is a website page for windows 1,024 px and wider. You click along the way in, read its length, gain and loss, and press **Download GPX**. On a crag you can also press **Suggest this as the trail**.

**Shade from terrain, `lib/terrainShade.js`.** This file is sums only; it fetches nothing.

- `shadeGrid()`, `tileFrac()`, `tileLatLng()` and `gridPx()` choose a block of 4 by 4 height tiles at zoom 14 and place points on it.
- `decodeTerrarium()` turns a tile's colours into heights.
- `shadeMask()` marks all ground in shadow for one position of the sun. `pointShaded()` answers for one point, and `pinSunSpans()` gives the times of day a pin is in the sun.
- `steepMask()` marks ground of 35° or more.
- `faceSunBands()` and `d8()` work out when sun first reaches the steep ground above a route. `faceBearing()` reads a direction out of a route's aspect text.
- `highestNear()` reads a summit at the highest point near its pin. The shared distance is 30 m.
- `terrainCredits()` lists any credit the height data's licence requires.

## Step by step

**A map opens**

1. `loadLeaflet()` adds Leaflet's style file and script, once per page. Each is checked against a stored fingerprint (hash); a changed file is refused.
2. The screen builds its map and `applyBaseLayer()` puts the pictures in.
3. The credit for the layer in use appears at the bottom right.

**Snow is pressed**

1. The code asks `cmr.earthdata.nasa.gov` which Sentinel-2 and Landsat passes crossed this point in the last 60 days. If two fall on one day it keeps the clearer.
2. It opens the newest pass with 50% cloud or less, or else the newest.
3. The small ‹ and › buttons step from pass to pass, with the date and cloud.
4. If the catalogue does not answer, or has nothing, it uses a coarse daily picture for the last 30 days.

**Me is pressed**

1. The browser is asked for a running, high-accuracy position. While you have not answered its question, the button reads "Allow location".
2. The first reading centres the map. If it is worse than 100 m the map shows the whole circle of doubt, then zooms in when a better reading lands.
3. The button then shows the accuracy, for example "±16 ft". The dot is smoothed between readings.
4. Dragging the map stops it following. Pressing the button follows again.

**A leg is drawn with footpaths on**

1. Legs over 10 km are not asked for ("far").
2. At most 3 requests run at once. Each has 8 seconds once it starts. A leg waits in line for at least 45 seconds before it gives up.
3. A path more than 8 times the straight distance plus 1 km is refused ("detour").
4. The path is thinned to 3 m. Ends within 15 m of your taps are dropped.
5. No path, or no answer, leaves a straight leg. The code tells "no trail here" and "could not ask" apart.

**The drawn line is measured.** 0.6 seconds after the line settles, up to 100 points along it go to `api.open-meteo.com` for their heights. Gain and loss are added up from those.

## States and edge cases

- **Loading.** The 3D view says "Loading 3D map…". After 25 seconds, or on a failed download, it says "The 3D map couldn’t load. Check your connection, or use the flat map."
- **A device that cannot draw 3D** reads "This device can’t draw 3D maps. The flat map still works." With nothing to show: "This route has nothing to draw in 3D yet."
- **A failed Leaflet download** is tried again by the next map that opens.
- **Offline.** For Street, Satellite and Topo, a tile that fails is replaced by one saved with the climb, if there is one. Saved tiles are the US Geological Survey's own maps, handled by `lib/offlineTiles.js`. Past zoom 16 a saved tile is enlarged. Leaflet itself is kept by `public/sw.js`. Snow, Slope, Relief, 3D and footpath following have no saved copy.
- **A narrow map** writes "Sat" for "Satellite". Where the button row is 460 px or wider, Slope and Relief sit in it. Otherwise they sit under the full-screen button.
- **Below zoom 11** the key says "Zoom in to see slope", or relief, or both.
- **Location refused:** "Location permission is off for this site — allow it in your browser or device settings to see where you are."
- **No reading for 45 seconds** changes the button to "No GPS fix".
- **3D names.** With 40 pins or fewer in view all are named. In a crowded view the busiest 15 are, 60 from zoom 11, and all from zoom 12. Names are cut at 26 letters. The view is tilted 62° and the ground raised 1.3 times, except on a crag's own map, which is not raised.
- **Footpath answers** are kept for the session, up to 200 legs. "No trail" and "detour" are asked again after 5 minutes.
- **Place search** returns at most 5 places, in the US and Canada only.
- **Draw the approach** needs 2 points to download and 10 to suggest. A failed height read says "Couldn’t read the terrain".

## Rules

- Anyone can use the maps, signed in or not.
- The position is used on the device to draw the dot. This code does not store it or send it to us.
- A map that shows your dot without being asked does so only if you have already allowed location for the site.
- The downloaded file says it is a hand-drawn sketch and not a recorded track.
- Place search runs when you submit it, not on every letter.
- Credits are printed only where a licence requires them. NASA's pictures and the Relief layer carry none.
- Distances, heights and accuracy follow the climber's units setting. Dates on the Snow layer follow their date setting.

## Reads and writes

No table, file store or background function. Outside services:

- `tile.openstreetmap.org`, `server.arcgisonline.com`, `tile.opentopomap.org`: base pictures.
- `gibs.earthdata.nasa.gov` and `cmr.earthdata.nasa.gov`: snow pictures and the list of passes.
- `s3.amazonaws.com` (`elevation-tiles-prod`): height tiles for Slope, 3D and shade.
- `elevation.nationalmap.gov`: Relief, and which survey made it.
- `cdnjs.cloudflare.com`: Leaflet 1.9.4 and MapLibre 4.7.1.
- `nominatim.openstreetmap.org`: place search.
- `brouter.de`: footpaths.
- `api.open-meteo.com`: heights along a drawn line.

On the device, saved tiles are read from a browser database named `climbmatch-tiles`.

## What else changes

- **Suggest this as the trail** hands the drawn line to the GPS track form, which sends it for review.
- In the area map's 3D view, each move tells the area screen what ground is showing, so it can load the pins there.
- The alpine card's start time can use `faceSunBands()` to count when sun reaches the face.

## Limits and known gaps

- Relief is for the US. Over the border it is coarse, and beyond that blank.
- Shade knows terrain only: not trees, roofs or one side of a boulder. The block reaches roughly 2.5 km from the pin.
- Slope is drawn from tiles no deeper than zoom 15, so a short steep step can read gentler than it is.
- A 3D pin behind a ridge is still drawn in full.
- Not confirmed: that each outside picture service is answering today. No address was called for this page.

## Where the code is

- `lib/mapKit.jsx`: layers, buttons, location, place search.
- `lib/Route3DView.jsx`: `Route3DView`.
- `lib/trailRouting.js`: `routeLeg()`, `pathLenM()`.
- `lib/terrainShade.js`: the shade sums. The download and drawing are in `lib/ShadeMap.jsx`.
- `lib/DrawRoute.jsx`: `DrawRouteView`. The drawing surface itself is `lib/TrailDrawMap.jsx`.
- `lib/fixFilter.js`: which position readings count, and the smoothing.
- `lib/offlineTiles.js`: saved map tiles.
- Maps that use the kit: `src/components/GPXMap.tsx`, `src/components/NearMePanel.tsx`, `src/components/WaypointMapPicker.tsx`, `lib/WalkInMap.jsx` and `lib/FireMap.jsx`.
