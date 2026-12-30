// Shared Leaflet plumbing used by every map in the app (GPXMap/OverviewMap/
// WaypointMapPicker in ClimbMatch.jsx, NearMePanel in lib/DbAreaBrowser.jsx).
// Zero imports from ClimbMatch.jsx — same "leaf module" pattern as lib/db.js —
// so both files can import this without a circular dependency (ClimbMatch.jsx
// lazy-loads lib/DbAreaBrowser.jsx).
import { FT_PER_M } from "./unitFactors.js";
import { useEffect, useRef, useState } from "react";
import { loadUnits } from "./units-pref";
import { currentDateLocale } from "./date-pref";
import { offlineTileUrl, offlineLayerFor } from "./offlineTiles";
import { FIX_STALE_MS, FIX_LOST_MS, FIX_GOOD_M, acceptFix, smoothFix } from "./fixFilter.js";
import { SOLID_FILL } from "./buttonStyles.js";
import ActionIcon from "../src/components/ActionIcon.tsx";

export const MAP_TILE_URLS = {
  street: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  sat: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  topo: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
};

// THE ONE CREDIT THE APP CARRIES, because these licences make it a condition of use and nothing
// else in the app does (owner rule 2026-10-04: credit only where legally required). OSM tiles are
// ODbL and its guidelines want the credit in a map corner, visible without interaction;
// OpenTopoMap is CC-BY-SA over OSM + SRTM; Esri's terms require "Powered by Esri" plus the
// imagery providers. NASA GIBS (the Snow layer) is public domain, so it carries none. `text` is
// for a surface that cannot hold a link (the fire preview is itself one big button).
const OSM_LINK = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
export const TILE_CREDIT = {
  street: { html: "© " + OSM_LINK, text: "© OpenStreetMap" },
  topo: { html: "© " + OSM_LINK + ', SRTM · © <a href="https://opentopomap.org" target="_blank" rel="noopener noreferrer">OpenTopoMap</a> (CC-BY-SA)', text: "© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)" },
  sat: { html: 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener noreferrer">Esri</a> · Esri, Maxar, Earthstar Geographics, and the GIS User Community', text: "Powered by Esri · Esri, Maxar, Earthstar Geographics" },
};

// "Snow" is the one layer that shows the ground as it is NOW. The satellite layer above is a
// years-old mosaic, usually chosen snow-free, so it can never show fresh snow.
//
// Its picture is a single satellite PASS over the spot: Sentinel-2 (S30) or Landsat (L30),
// harmonised to 30 m a pixel with native tiles to zoom 12 -- sharp enough to see which
// glaciers and faces hold new snow. A pass only happens every 2-3 days at any one place and
// the days between are BLANK tiles, so stepping by calendar day would mostly show nothing.
// The stepper instead walks the passes NASA's granule catalogue (CMR) lists for the map's
// point, each with the cloud cover of its ~110 km scene. If CMR cannot be reached, or the map
// has no point, it falls back to the daily VIIRS composite: every day has one, but at 375 m a
// pixel it only says whether a range is white.
//
// The pass being viewed is in the layer key -- "snow:S30:2026-09-21" -- so every map's
// existing `baseLayer` state carries it without new state. Bare "snow" means "not chosen
// yet": the toggle picks one once the passes load, and until then no tiles are drawn.
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/";
const SNOW_PRODUCTS = {
  // `max` is as far in as the picture is still a picture. It used to be 19 for every pass, and
  // at 19 a 30 m pixel fills the whole map: one flat brown sheet that read as a broken map.
  S30: { layer: "HLS_S30_Nadir_BRDF_Adjusted_Reflectance", tms: "GoogleMapsCompatible_Level12", ext: "png", native: 12, view: 13, max: 14 },
  L30: { layer: "HLS_L30_Nadir_BRDF_Adjusted_Reflectance", tms: "GoogleMapsCompatible_Level12", ext: "png", native: 12, view: 13, max: 14 },
  // Beyond zoom 10 a 375 m pixel is a grey smear that reads as a broken map.
  VIIRS: { layer: "VIIRS_NOAA20_CorrectedReflectance_TrueColor", tms: "GoogleMapsCompatible_Level9", ext: "jpg", native: 9, view: 10, max: 11 },
};

// The deepest zoom each ordinary layer has REAL tiles for. Esri imagery has them to 19 over WA
// trailheads and answers 20 with a "no data" placeholder; OpenTopoMap stops at 17.
const LAYER_NATIVE_ZOOM = { sat: 19, street: 19, topo: 17 };
// ...but the map may magnify PAST that, upscaling the deepest tiles, because placing a trailhead
// exactly means enlarging the ground around its pin. A hard stop at 19 (17 on Topo) read as the
// map breaking, and switching to Topo at 19 pulled the view back out to 17.
const DEEPEST_ZOOM = 21;
// The sharpest zoom a layer draws. A map that FITS itself to its points caps the fit here, or a
// route with one pin would open magnified past the imagery.
export function layerSharpZoom(baseLayer) {
  const s = snowPick(baseLayer);
  if (s) return s.p ? SNOW_PRODUCTS[s.p].view : 13;
  return LAYER_NATIVE_ZOOM[baseLayer] || LAYER_NATIVE_ZOOM.sat;
}
const SNOW_LOOKBACK_DAYS = 60;
const SNOW_VIIRS_DAYS = 30;
// The default pass is the newest one whose scene is at most this cloudy; a fully clouded
// newest pass would open the layer on a white sheet.
const SNOW_DEFAULT_MAX_CLOUD = 50;

export function isSnowLayer(baseLayer) { return typeof baseLayer === "string" && baseLayer.indexOf("snow") === 0; }
// { p, date } for a chosen pass, { p: null } for bare "snow", null for any other layer.
function snowPick(baseLayer) {
  if (!isSnowLayer(baseLayer)) return null;
  const m = /^snow:(S30|L30|VIIRS):(\d{4}-\d{2}-\d{2})$/.exec(baseLayer);
  return m ? { p: m[1], date: m[2] } : { p: null, date: null };
}
const snowKey = (x) => "snow:" + x.p + ":" + x.date;
const isoDaysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
// VIIRS is filed by UTC day, and today's is blank until the day is processed, so it starts at 1.
const viirsPasses = () => Array.from({ length: SNOW_VIIRS_DAYS }, (_, i) => ({ p: "VIIRS", date: isoDaysAgo(i + 1), cloud: null }));

// One CMR lookup per ~1 km cell per session: reopening a route must not refetch.
const snowPassCache = new Map();
function fetchSnowPasses(lat, lng) {
  const key = lat.toFixed(2) + "," + lng.toFixed(2);
  if (snowPassCache.has(key)) return snowPassCache.get(key);
  const since = isoDaysAgo(SNOW_LOOKBACK_DAYS);
  const one = (p) => fetch("https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HLS" + p + "&version=2.0&point=" + lng + "," + lat + "&temporal=" + since + "T00:00:00Z,&page_size=100&sort_key=-start_date")
    .then((r) => { if (!r.ok) throw new Error("cmr " + r.status); return r.json(); })
    .then((j) => ((j.feed && j.feed.entry) || []).map((e) => ({ p, date: String(e.time_start).slice(0, 10), cloud: e.cloud_cover != null && e.cloud_cover !== "" ? Math.round(Number(e.cloud_cover)) : null })));
  const pr = Promise.all([one("S30"), one("L30")]).then(([a, b]) => {
    // Two passes can land on one day (two orbits, or Sentinel and Landsat): keep the clearer.
    const byDay = new Map();
    a.concat(b).forEach((x) => { const o = byDay.get(x.date); if (!o || (x.cloud != null && (o.cloud == null || x.cloud < o.cloud))) byDay.set(x.date, x); });
    return [...byDay.values()].sort((x, y) => (x.date < y.date ? 1 : -1));
  });
  // A failed lookup is not cached, so the next open tries again.
  pr.catch(() => snowPassCache.delete(key));
  snowPassCache.set(key, pr);
  return pr;
}
// The passes the stepper walks, newest first; null while loading.
function useSnowPasses(at, active) {
  const lat = at && at.lat != null ? Number(at.lat) : null, lng = at && at.lng != null ? Number(at.lng) : null;
  const [res, setRes] = useState(null);
  // `fellBack`: the catalogue did not answer, so this list is not the place's own passes.
  useEffect(() => {
    if (!active) return undefined;
    if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) { setRes({ list: viirsPasses(), fellBack: false }); return undefined; }
    let live = true;
    setRes(null);
    fetchSnowPasses(lat, lng).then(
      (list) => { if (live) setRes(list.length ? { list, fellBack: false } : { list: viirsPasses(), fellBack: true }); },
      () => { if (live) setRes({ list: viirsPasses(), fellBack: true }); }
    );
    return () => { live = false; };
  }, [active, lat, lng]);
  return active ? res : null;
}

// SLOPE ANGLE (competitor review item 23, owner 2026-11-04; built 2026-11-11): steep ground shaded in
// the avalanche-terrain bands, over whichever base layer is showing. Drawn IN THE BROWSER from the
// public AWS Terrain Tiles (terrarium PNGs, elevation = R*256 + G + B/256 - 32768 metres; the bucket
// answers access-control-allow-origin: *), so there is no tile set to build or host. Most of that
// elevation is public domain (USGS 3DEP/SRTM), but Canada's CDEM and Mexico's INEGI make a credit a
// condition of use, so the layer carries one while it is on -- the rule above: credit only where a
// licence requires it. The credit links the dataset's registry page, which lists every credit it owes.
//
// Slope comes from each pixel's neighbours (central differences; one-sided at a tile's edge, which
// leaves no visible seam at these angles). It is drawn from zoom 11: below that a pixel is over 50 m
// of ground and every slope reads gentler than it is. Above 15 (the deepest the tiles go) Leaflet
// magnifies the zoom-15 picture.
const TERRAIN_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/";
const OVERLAY_MIN_ZOOM = 11; // Slope's and Relief's
const OVERLAY_ROW_MIN = 460; // px: Street · Satellite · Topo · Snow · 3D is ~310, the two switches ~130 more
// [from degrees, colour, legend label]. Under 27 is left clear: that is ground that rarely slides.
export const SLOPE_BANDS = [
  [27, "#f2d43a", "27"],
  [30, "#f39a1e", "30"],
  [35, "#e0352b", "35"],
  [45, "#9b3fbf", "45"],
  [60, "#1c1c3a", "60°"],
];
export const SLOPE_CREDIT = 'Slope: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">USGS, NRCan, INEGI</a>';
const _slopeRGB = SLOPE_BANDS.map(([, hex]) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
function slopeBand(deg) {
  for (let i = SLOPE_BANDS.length - 1; i >= 0; i--) if (deg >= SLOPE_BANDS[i][0]) return i;
  return -1;
}
let _SlopeLayer = null;
function slopeLayer(L) {
  if (!_SlopeLayer) {
    _SlopeLayer = L.GridLayer.extend({
      createTile(coords, done) {
        const tile = document.createElement("canvas");
        tile.width = tile.height = 256;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const src = document.createElement("canvas");
            src.width = src.height = 256;
            const sx = src.getContext("2d");
            sx.drawImage(img, 0, 0);
            const d = sx.getImageData(0, 0, 256, 256).data;
            const elev = new Float32Array(256 * 256);
            for (let i = 0; i < 256 * 256; i++) elev[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
            const out = tile.getContext("2d").createImageData(256, 256);
            const o = out.data, n = Math.pow(2, coords.z);
            for (let y = 0; y < 256; y++) {
              // Ground metres per pixel shrink with latitude (Web Mercator), row by row.
              const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (coords.y + (y + 0.5) / 256)) / n)));
              const m = (40075016.686 * Math.cos(lat)) / (256 * n);
              const y0 = y > 0 ? y - 1 : y, y1 = y < 255 ? y + 1 : y;
              for (let x = 0; x < 256; x++) {
                const x0 = x > 0 ? x - 1 : x, x1 = x < 255 ? x + 1 : x;
                const dzdx = (elev[y * 256 + x1] - elev[y * 256 + x0]) / ((x1 - x0) * m);
                const dzdy = (elev[y1 * 256 + x] - elev[y0 * 256 + x]) / ((y1 - y0) * m);
                const b = slopeBand((Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * 180) / Math.PI);
                if (b < 0) continue;
                const k = (y * 256 + x) * 4, c = _slopeRGB[b];
                o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 255;
              }
            }
            tile.getContext("2d").putImageData(out, 0, 0);
            done(null, tile);
          } catch (e) { done(e, tile); }
        };
        img.onerror = () => done(new Error("terrain tile"), tile);
        img.src = TERRAIN_URL + coords.z + "/" + coords.x + "/" + coords.y + ".png";
        return tile;
      },
    });
  }
  // Above every base layer (they sit at the default zIndex 1), so swapping Street/Satellite/Topo keeps it on top.
  return new _SlopeLayer({ minZoom: OVERLAY_MIN_ZOOM, maxNativeZoom: 15, maxZoom: DEEPEST_ZOOM, opacity: 0.55, zIndex: 5, attribution: SLOPE_CREDIT });
}

// RELIEF (owner note 2026-12: "our maps aren't detailed enough ... it gets blurry when you try and zoom in too
// much"; steep3d.com and alphd.fr both lean on lidar terrain models). A hillshade of the USGS 3D Elevation Program,
// whose ground model is built from airborne lidar -- 1 m where a lidar survey exists, 10 m elsewhere -- drawn over
// whichever base layer is showing, multiplied into it so every rib, gully, boulder field and cliff band the
// satellite picture has blurred reads crisply, and stays sharp where the satellite pixels have run out. The
// National Map's image service renders it on demand for any 256 px tile's Web Mercator box (keyless, answers
// access-control-allow-origin: *), so there is no tile set to build or host. USGS data is public domain, so no
// credit is owed. Outside the US it answers with a coarse model near the border and blank tiles beyond. The button was
// *Lidar* until 2026-12-23; the ground is lidar only where it was flown, so it is *Relief* and its key says which.
const RELIEF_SERVICE = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer";
let _ReliefLayer = null;
function reliefLayer(L) {
  if (!_ReliefLayer) {
    _ReliefLayer = L.TileLayer.extend({
      // Multiply is set on the layer's CONTAINER, which is a sibling of the base layer's: on the tile images it would
      // blend only inside this layer and the picture underneath would never be shaded.
      onAdd(map) { L.TileLayer.prototype.onAdd.call(this, map); const c = this.getContainer(); if (c) c.style.mixBlendMode = "multiply"; },
      getTileUrl(coords) {
        const n = Math.pow(2, coords.z), W = 40075016.6855784, size = W / n, x0 = -W / 2 + coords.x * size, y1 = W / 2 - coords.y * size;
        const box = [x0, y1 - size, x0 + size, y1].map((v) => v.toFixed(2)).join(",");
        return RELIEF_SERVICE + "/exportImage?bbox=" + box + "&bboxSR=3857&imageSR=3857&size=256,256&format=png&f=image&renderingRule=" + encodeURIComponent('{"rasterFunction":"Hillshade Gray"}');
      },
    });
  }
  // zIndex 4: above the base layers, under the Slope overlay (5), so a slope band stays readable on top of it.
  return new _ReliefLayer("", { minZoom: OVERLAY_MIN_ZOOM, maxNativeZoom: 17, maxZoom: DEEPEST_ZOOM, opacity: 0.6, zIndex: 4, crossOrigin: true });
}

// The one place a base tile layer is built, so a map that swaps layers in place and one that
// builds its layer at init cannot disagree about a layer's URL or zoom limits.
export function baseTileLayer(L, baseLayer) {
  const s = snowPick(baseLayer);
  if (s && !s.p) return L.layerGroup();
  if (s) {
    const P = SNOW_PRODUCTS[s.p];
    // Enlarged satellite pixels are drawn as crisp squares: the browser's default smoothing turned
    // a 30 m pixel magnified a few levels into a blur (owner note 2026-12: "The snow map is very blurry").
    return L.tileLayer(GIBS + P.layer + "/default/" + s.date + "/" + P.tms + "/{z}/{y}/{x}." + P.ext, { maxNativeZoom: P.native, maxZoom: P.max, className: "cm-snow-tiles" });
  }
  const url = MAP_TILE_URLS[baseLayer] ? baseLayer : "sat";
  return new (offlineFallbackLayer(L))(MAP_TILE_URLS[url], { maxNativeZoom: LAYER_NATIVE_ZOOM[url], maxZoom: DEEPEST_ZOOM, attribution: TILE_CREDIT[url].html, cmOffline: offlineLayerFor(url) });
}
// NO SIGNAL, AND THE MAP STILL SHOWS THE GROUND YOU PACKED. A tile that fails to load is replaced,
// one tile at a time, by the trip pack's saved copy (lib/offlineTiles.js) -- USGS imagery under
// Satellite, USGS topo under Topo and Street. Online every tile loads and none of this runs. The
// error is passed on only when there is no saved tile either, so Leaflet's own handling is unchanged.
let _FallbackLayer = null;
function offlineFallbackLayer(L) {
  if (_FallbackLayer) return _FallbackLayer;
  _FallbackLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const layer = this.options.cmOffline;
      let tried = false;
      const tile = L.TileLayer.prototype.createTile.call(this, coords, (err, t) => {
        if (!err || tried || !layer) { if (tile._cmUrl) { URL.revokeObjectURL(tile._cmUrl); tile._cmUrl = null; } done(err, t); return; }
        tried = true;
        offlineTileUrl(layer, coords.z, coords.x, coords.y).then((u) => {
          if (!u) { done(err, t); return; }
          tile._cmUrl = u; tile.src = u; // its load (or error) event re-enters this callback with tried=true
        }, () => done(err, t));
      });
      return tile;
    },
  });
  return _FallbackLayer;
}
// Choosing a snow picture steps OUT to the zoom its pixels can carry. The climber can still
// zoom back in; nothing is locked.
export function fitZoomToLayer(map, baseLayer) {
  const s = snowPick(baseLayer);
  if (s && s.p && map.getZoom() > SNOW_PRODUCTS[s.p].view) map.setZoom(SNOW_PRODUCTS[s.p].view);
}

// Injects the Leaflet CDN css/js once (dedupes what used to be 4 copy-pasted
// bootstraps) and calls onReady once window.L is available, or onError if the
// script fails to load.
// Leaflet comes from a CDN, so whatever that host returns EXECUTES in this app's origin with
// the signed-in session available. Until now nothing pinned what it may return: the loader
// handled the script *failing* with some care (see the captive-portal branch below) and not at
// all the possibility of it being *substituted*.
//
// `integrity` fixes that -- the browser hashes the response and refuses to apply it on a
// mismatch. `crossorigin` is not optional beside it: without it a cross-origin subresource is
// opaque, cannot be hashed, and is rejected outright. cdnjs answers
// `access-control-allow-origin: *`, checked rather than assumed.
//
// THE URL AND ITS HASH LIVE IN ONE OBJECT ON PURPOSE. They are a pair, and a version bump that
// updates only the URL takes down every map in the app -- which is the one way this change can
// make things worse than leaving it unpinned. Get a new hash from the publisher, never by
// hashing whatever you happened to download:
//   curl -s 'https://api.cdnjs.com/libraries/leaflet/<version>?fields=sri'
// These are cdnjs's own published sha512 values, confirmed byte-identical to what the CDN
// actually served on 2026-08-19.
const LEAFLET = {
  version: "1.9.4",
  css: {
    url: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css",
    sri: "sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==",
  },
  js: {
    url: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
    sri: "sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==",
  },
};

// A map with no signal needs Leaflet itself, not only tiles. public/sw.js keeps a copy of these
// two pinned files (network-first, like the app shell); packing a climb fetches them through it,
// so a climber who packed without ever opening a map still gets one at the trailhead. Same URL,
// same integrity hash, so the browser still verifies what the cache hands back.
export function warmLeafletOffline() {
  try {
    return Promise.all([LEAFLET.js, LEAFLET.css].map((f) => fetch(f.url, { mode: "cors", credentials: "omit", integrity: f.sri }).catch(() => null)));
  } catch (e) { return Promise.resolve(); }
}

// PINCHING PAST THE DEEPEST ZOOM BLANKED THE WHOLE MAP. Leaflet's default `bounceAtZoomLimits`
// lets a pinch carry the map's zoom beyond the tile layer's maxZoom (then 19 satellite, 17 topo) and
// rubber-band back on release. While it is over, GridLayer._pruneTiles() opens with
// `if (map.getZoom() > this.options.maxZoom) this._removeAllTiles()` -- and _tileReady schedules
// that prune on a bare setTimeout(250) that the pinch's own _noPrune guard does not cover. So a
// tile finishing its load mid-pinch deleted EVERY tile: the map went to its dark background until
// release, then snapped back and reloaded. Reproduced on the live route map, driving Leaflet's own
// TouchZoom handler: pinch zoom 19.81, tiles 4 -> 0; with this off, zoom clamps at 19, tiles 4 -> 4.
// Set once on the class, before any map exists, so every map in the app gets it.
function tuneLeaflet() {
  const L = window.L;
  if (L && L.Map && !L.Map.prototype.options.__cmTuned) L.Map.mergeOptions({ bounceAtZoomLimits: false, __cmTuned: true });
}

export function loadLeaflet(onReadyRaw, onError) {
  const onReady = () => { tuneLeaflet(); onReadyRaw(); };
  if (window.L) { onReady(); return; }
  // A LOAD THAT FAILED IS TRIED AGAIN by the next map that opens. The failed script tag used to stay on the page and
  // every later map was told "failed" from it, so one map opened with no signal left every map in the app dead
  // until the app was reloaded.
  const old = document.getElementById("leaflet-js");
  if (old && old.dataset.state && old.dataset.state !== "loading") {
    old.remove();
    const css = document.getElementById("leaflet-css"); if (css) css.remove();
  }
  if (!document.getElementById("leaflet-css")) {
    const lk = document.createElement("link");
    lk.id = "leaflet-css"; lk.rel = "stylesheet";
    // Both attributes must be set BEFORE the element is appended -- appending starts the
    // fetch, and an integrity set afterwards is simply ignored. Same below for the script.
    lk.crossOrigin = "anonymous";
    lk.integrity = LEAFLET.css.sri;
    lk.href = LEAFLET.css.url;
    document.head.appendChild(lk);
  }
  let sc = document.getElementById("leaflet-js");
  if (!sc) {
    sc = document.createElement("script");
    sc.id = "leaflet-js";
    sc.crossOrigin = "anonymous";
    sc.integrity = LEAFLET.js.sri;
    sc.src = LEAFLET.js.url;
    // Record the outcome ON the element. A later consumer cannot learn it any other
    // way: `load` and `error` are one-shot events, so a listener attached after the
    // script has already settled never fires. Both terminal states below were
    // unreachable-by-callback before this, and each one strands a map.
    sc.dataset.state = "loading";
    sc.onload = () => { sc.dataset.state = window.L ? "loaded" : "error"; if (window.L) onReady(); else if (onError) onError(); };
    // A REFUSED INTEGRITY HASH LANDS HERE, not anywhere new: the browser treats it as a load
    // failure, so a wrong or stale hash degrades to the caller's "map unavailable" state
    // rather than breaking the page. Verified by injecting a bad hash, not assumed.
    sc.onerror = () => { sc.dataset.state = "error"; if (onError) onError(); };
    document.body.appendChild(sc);
  } else {
    sc.addEventListener("load", () => { if (window.L) onReady(); else if (onError) onError(); });
    if (onError) sc.addEventListener("error", onError);
  }
}

// Swaps the base tile layer in place on an already-created map, instead of
// tearing the whole map down — preserves pan/zoom/markers/geolocation state,
// which matters most for WaypointMapPicker (don't lose a precise pick) and
// NearMePanel (don't refire a network refetch on every toggle tap).
// Leaflet draws a tooltip's text as HTML. Names typed by climbers, or read from OpenStreetMap and the fire services, go
// through here first.
const TIP_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** @param {unknown} t @returns {string} */
export const tipText = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => TIP_ESC[c]);
// The tile credit's own control, once per map. Every map is built with attributionControl:false (Leaflet's default
// prefix links Leaflet itself, which its BSD licence does not require); Leaflet then shows the credit of every layer
// on the map -- the base layer's, and the slope overlay's while it is on. A map that builds its first layer itself
// (GPXMap) calls this too: on first load the route map carried no credit until a layer button was pressed.
export function addTileCredit(map, L) {
  if (!map.__cmCredit) map.__cmCredit = L.control.attribution({ prefix: false, position: "bottomright" }).addTo(map);
}
export function applyBaseLayer(map, tileRef, baseLayer) {
  if (!map || !window.L) return;
  const L = window.L;
  // Every map is built with attributionControl:false (Leaflet's default prefix links Leaflet
  // itself, which its BSD licence does not require), so the tile credit gets its own control,
  // once per map. Leaflet then shows the ACTIVE layer's credit and swaps it with the layer.
  addTileCredit(map, L);
  // BaseLayerToggle's row sits at top-left (top:10, ~38px tall), exactly where Leaflet puts its
  // +/- by default: the + was hidden under the first layer button. Drop the zoom below the row.
  if (map.zoomControl && !map.__cmZoomMoved) { map.__cmZoomMoved = true; try { map.zoomControl.getContainer().style.marginTop = "56px"; } catch (e) {} }
  if (tileRef.current) { try { map.removeLayer(tileRef.current); } catch (e) {} }
  tileRef.current = baseTileLayer(L, baseLayer).addTo(map);
  fitZoomToLayer(map, baseLayer);
}

// The street/satellite/topo button row — lifted verbatim from GPXMap, the one
// map that already had this toggle. Street leads: it is the one a climber reads a town off. `snow` opts a map into the Snow layer, and `snowAt`
// ({lat,lng}) is the point whose satellite passes it lists. Its stepper sits top-right under
// the full-screen button (44px from top:10), so a map that puts its own controls there
// (FireMap's zoom) leaves it off.
// `overlays` (what useOverlays returns) opts a map into the two switches drawn OVER a base layer, Slope and Relief.
// WHERE THEY SIT (owner note 2026-12-23: "find a better placement for it on the maps. Especially for desktop"): they
// were two buttons stacked down the right edge, each pushing its key further down the map, a monitor's width away from
// the layer buttons. Where the row has room (OVERLAY_ROW_MIN: a website map, a tablet) they now end that row, after a
// gap, because they answer the same question; on a phone, whose row is full, they sit side by side under ⤢. The key
// is one box at the map's bottom left, where CalTopo draws its own. `keyBottom` lifts it over, and `keyLeft` moves it past,
// a control already in that corner.
// `on3d` puts a 3D button at the END of the same row, next to the layers, where a climber looks for
// another way to see the map (owner, 2026-11-14: "move it higher with the rest of the views near
// satellite"). It opens a view rather than picking a layer, so it is never marked current.
/** @param {{baseLayer: string, setBaseLayer: (k: string) => void, C: Record<string, string>, snow?: boolean, snowAt?: {lat?: number|null, lng?: number|null}|null, overlays?: MapOverlays|null, keyBottom?: number, keyLeft?: number, on3d?: () => void}} props */
export function BaseLayerToggle({ baseLayer, setBaseLayer, C, snow, snowAt, overlays, keyBottom, keyLeft, on3d }) {
  const rowRef = useRef(null);
  const [roomy, setRoomy] = useState(false);
  const hasOverlays = !!overlays;
  useEffect(() => {
    const el = rowRef.current;
    if (!hasOverlays || !el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setRoomy(el.clientWidth >= OVERLAY_ROW_MIN));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasOverlays]);
  // EVERY BUTTON ON THE MAP'S LAYER ROW IS 36px TALL (mobile audit, 2026-12-24; they were 32px): lib/tapSlop.js never acts
  // inside a map, so a layer button is reached only where it is drawn. 36px is the height of ⤢ Full screen beside them and
  // of the fire map's layer chips.
  // A CHOSEN ONE KEEPS THE DARK FILL and says "on" with its orange edge and white words: these lie on the map itself, and
  // the see-through fill a chosen chip has on a page left white words on the pale street map (seen live, 2026-12-30).
  const sw = (label, title, on, set) => <button key={label} type="button" className="cm-lyr-btn" title={title} onClick={() => set(!on)} aria-pressed={on} style={{ padding: "12px 12px", borderRadius: 8, border: "1px solid " + (on ? C.brand : C.border), background: C.surface, color: on ? "#fff" : C.textSub, fontSize: 11, fontWeight: 700, cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.4)", pointerEvents: "auto" }}>{label}</button>;
  const switches = overlays ? [
    sw("Slope", "Shade steep ground by its angle", overlays.slopeOn, overlays.setSlopeOn),
    sw("Relief", "Shade the shape of the ground, from lidar where it has been surveyed", overlays.reliefOn, overlays.setReliefOn),
  ] : null;
  const pick = snow ? snowPick(baseLayer) : null;
  const passes = useSnowPasses(snowAt, !!pick);
  const list = passes ? passes.list : null;
  const hasPick = !!pick, pickP = pick ? pick.p : null, pickDate = pick ? pick.date : null, fellBack = !!passes && passes.fellBack;
  // Bare "snow" becomes a real pass as soon as the list is in. So does a pass that never flew over the place the map has
  // been moved to: its tiles there are blank. Not when the list is only the fallback, which cannot say.
  useEffect(() => {
    if (!hasPick || !list || !list.length) return;
    if (pickP && (fellBack || list.some((x) => x.p === pickP && x.date === pickDate))) return;
    const clear = list.find((x) => x.cloud != null && x.cloud <= SNOW_DEFAULT_MAX_CLOUD);
    setBaseLayer(snowKey(clear || list[0]));
  }, [hasPick, pickP, pickDate, list, fellBack, setBaseLayer]);
  // Stepping is by DATE, not by index, so a key chosen before a remount still steps correctly.
  const older = pick && pick.p && list ? list.find((x) => x.date < pick.date) : null;
  const newer = pick && pick.p && list ? list.filter((x) => x.date > pick.date).pop() : null;
  const cur = pick && pick.p && list ? list.find((x) => x.date === pick.date && x.p === pick.p) : null;
  const opts = [["street", "Street"], ["sat", "Satellite"], ["topo", "Topo"]].concat(snow ? [["snow", "Snow"]] : []);
  const step = { width: 30, height: 30, borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 16, fontWeight: 800, lineHeight: 1, padding: 0, cursor: "pointer" };
  const off = { opacity: 0.35, cursor: "default" };
  // The climber's date preference, read from its store: this file is imported BY core, so it
  // cannot read core's DLOCALE, and five callers hand this toggle no locale.
  const fmt = (d) => new Date(d + "T12:00:00Z").toLocaleDateString(currentDateLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <>
      {/* The row stops 66px short of the right edge, where the map's ⤢ Full screen sits: in the desktop
          rail's 276px map the four buttons ran under it and "Snow" could not be pressed (owner's audit,
          2026-11-04). It is a CONTAINER, so when what is left is narrow, index.html's @container rule
          shortens "Satellite" to "Sat" rather than letting a button disappear. */}
      <div ref={rowRef} style={{ position: "absolute", top: 10, left: 10, right: 66, zIndex: 1000, display: "flex", gap: 4, containerType: "inline-size", pointerEvents: "none" }}>
        {opts.map(([k, lbl]) => {
          const on = k === "snow" ? pick != null : baseLayer === k;
          return <button key={k} className="cm-lyr-btn" onClick={() => { if (!(k === "snow" && on)) setBaseLayer(k); }} aria-current={on ? "true" : undefined} style={{ padding: "12px 12px", borderRadius: 8, border: "1px solid " + (on ? C.brand : C.border), background: C.surface, color: on ? "#fff" : C.textSub, fontSize: 11, fontWeight: 700, cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.4)", pointerEvents: "auto" }}>{k === "sat" ? <><span className="cm-lyr-long">{lbl}</span><span className="cm-lyr-short">Sat</span></> : lbl}</button>;
        })}
        {on3d ? <button type="button" className="cm-lyr-btn cm-lyr-3d" onClick={on3d} aria-label="View in 3D" style={{ padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 11, fontWeight: 800, cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.4)", pointerEvents: "auto", flexShrink: 0 }}>3D</button> : null}
        {roomy && switches ? <div style={{ display: "flex", gap: 4, marginLeft: 12 }}>{switches}</div> : null}
      </div>
      {/* The right-hand column under ⤢ Full screen: the overlay switches where the row had no room for them, then
          the Snow stepper. One column, so the two can never draw over each other. */}
      {pick || (switches && !roomy) ? <div style={{ position: "absolute", top: 62, right: 10, zIndex: 1000, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, pointerEvents: "none" }}>
      {switches && !roomy ? <div style={{ display: "flex", gap: 4 }}>{switches}</div> : null}
      {pick ? (
        <div style={{ pointerEvents: "auto", background: C.surface, border: "1px solid " + C.border, borderRadius: 12, padding: 8, boxShadow: "0 2px 8px rgba(0,0,0,0.4)", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, maxWidth: 150 }}>
          {pick.p ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button onClick={() => { if (older) setBaseLayer(snowKey(older)); }} disabled={!older} aria-label="Show the picture before" style={older ? step : Object.assign({}, step, off)}>‹</button>
                <div aria-live="polite" style={{ textAlign: "center", minWidth: 58 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{fmt(pick.date)}</div>
                  {cur && cur.cloud != null ? <div style={{ fontSize: 10, color: C.textSub }}>{cur.cloud + "% cloud"}</div> : null}
                </div>
                <button onClick={() => { if (newer) setBaseLayer(snowKey(newer)); }} disabled={!newer} aria-label="Show the picture after" style={newer ? step : Object.assign({}, step, off)}>›</button>
              </div>
              <div style={{ fontSize: 10, color: C.textMuted, textAlign: "center", lineHeight: 1.3 }}>{pick.p === "VIIRS" ? "Daily, coarse view. Cloud looks white too." : "Cloud % is for the wider area. Cloud looks white too."}</div>
            </>
          ) : (
            <div aria-live="polite" style={{ fontSize: 11, color: C.textSub, padding: "4px 2px", textAlign: "center" }}>Finding recent pictures…</div>
          )}
        </div>
      ) : null}
      </div> : null}
      {overlays ? <OverlayKey overlays={overlays} C={C} bottom={keyBottom} left={keyLeft} /> : null}
    </>
  );
}

// A small "List | Map" segmented control for screens that toggle between a
// list view and a map view of the same data.
export function ViewToggle({ mode, onList, onMap, C }) {
  const seg = (k, lbl, onClick) => (
    <button onClick={onClick} style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", background: mode === k ? C.actionSolid : "transparent", color: mode === k ? "#fff" : C.textSub, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{lbl}</button>
  );
  return (
    <div style={{ display: "flex", gap: 3, background: C.surface, border: "1px solid " + C.border, borderRadius: 12, padding: 3, marginBottom: 12 }}>
      {seg("list", "List", onList)}
      {seg("map", "⤢ Map", onMap)}
    </div>
  );
}

// Cluster/single-pin SVG builder — curved name text following the inside of
// the circle's top arc, and for a long name its bottom arc drawn upright (can't
// overlap a neighboring marker's label the way free-floating text can), a center count badge, and an optional pre-rendered
// discipline-icon markup string (a full <svg>...</svg> from
// ReactDOMServer.renderToStaticMarkup) shown centered (single pins, replacing
// the count) or as a small corner badge (cluster pins, alongside the count).
export function pinHtml(nm, n, d, color, brd, iconMarkup) {
  const r = d / 2, rt = r - Math.max(5, d * 0.11), id = "cp" + Math.random().toString(36).slice(2, 10);
  const safe = (nm || "").replace(/[<>&]/g, "");
  const fs = Math.max(7, Math.min(11, Math.round(d * 0.17)));
  const maxChars = Math.max(3, Math.floor((Math.PI * rt) / (fs * 0.56)));
  const splitAt = (s, max) => {
    if (s.length <= max) return [s, ""];
    let cut = s.lastIndexOf(" ", max);
    if (cut < Math.floor(max * 0.4)) cut = max;
    return [s.slice(0, cut).trim(), s.slice(cut).trim()];
  };
  let top = safe, bottom = "";
  if (safe.length > maxChars) {
    const parts = splitAt(safe, maxChars);
    top = parts[0]; bottom = parts[1];
    if (bottom.length > maxChars) bottom = bottom.slice(0, Math.max(1, maxChars - 1)) + "…";
  }
  const numFs = Math.round(d * 0.32);
  const sw = brd === "#ffffff" ? 2.5 : 3; // non-white border (e.g. "on your list" amber) draws a touch thicker
  const cr = r - sw / 2 - 0.5;
  const rb = rt + fs * 0.7;

  const showIconCenter = iconMarkup && (n == null || n <= 1);
  const showIconBadge = iconMarkup && n != null && n > 1;
  const centerMarkup = showIconCenter
    ? "<g transform='translate(" + (r - 8) + "," + (r - 8) + ")'>" + iconMarkup + "</g>"
    : (n != null ? "<text x='" + r + "' y='" + (r + d * 0.16) + "' text-anchor='middle' dominant-baseline='central' font-weight='800' font-size='" + numFs + "' fill='#fff'>" + n + "</text>" : "");
  const badgeMarkup = showIconBadge
    ? "<circle cx='" + (d * 0.17) + "' cy='" + (d * 0.17) + "' r='" + (d * 0.15) + "' fill='#ffffff' stroke='" + color + "' stroke-width='1.5'/><g transform='translate(" + (d * 0.17 - 6) + "," + (d * 0.17 - 6) + ")'>" + iconMarkup + "</g>"
    : "";

  return "<svg width='" + d + "' height='" + d + "' viewBox='0 0 " + d + " " + d + "' style='overflow:visible;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45))' xmlns:xlink='http://www.w3.org/1999/xlink'>" +
    "<defs><path id='" + id + "' d='M " + (r - rt) + " " + r + " A " + rt + " " + rt + " 0 1 1 " + (r + rt) + " " + r + "'/>" +
    // The second line runs left→right along the BOTTOM (sweep 0), so it reads upright rather
    // than upside down. Upright glyphs there grow INWARD from the baseline, so the baseline sits
    // one cap-height further out (rb) to occupy the same ring band as the top line.
    (bottom ? "<path id='" + id + "b' d='M " + (r - rb) + " " + r + " A " + rb + " " + rb + " 0 1 0 " + (r + rb) + " " + r + "'/>" : "") +
    "</defs>" +
    "<circle cx='" + r + "' cy='" + r + "' r='" + cr + "' fill='" + color + "' stroke='" + brd + "' stroke-width='" + sw + "'/>" +
    centerMarkup +
    "<text font-size='" + fs + "' font-weight='700' fill='#fff' stroke='rgba(0,0,0,0.85)' stroke-width='2.5' paint-order='stroke fill' style='stroke-linejoin:round'><textPath href='#" + id + "' xlink:href='#" + id + "' startOffset='50%' text-anchor='middle'>" + top + "</textPath></text>" +
    (bottom ? "<text font-size='" + fs + "' font-weight='700' fill='#fff' stroke='rgba(0,0,0,0.85)' stroke-width='2.5' paint-order='stroke fill' style='stroke-linejoin:round'><textPath href='#" + id + "b' xlink:href='#" + id + "b' startOffset='50%' text-anchor='middle'>" + bottom + "</textPath></text>" : "") +
    badgeMarkup +
    "</svg>";
}

// "WHERE AM I" ON EVERY MAP, and why it is a WATCH, not one reading.
// Every map's locate button used to call getCurrentPosition once, with maximumAge 30 s, and draw
// whatever came back. On a phone the FIRST answer is nearly always the network fix (wifi / cell
// tower, often 30-500 m out) or a cached one; the GPS fix that follows a few seconds later was
// never asked for. And a single reading never moves, so the dot fell behind as soon as you
// walked -- "a little off", exactly when you are hunting for the start of a route.
//
// So the button starts a watchPosition with enableHighAccuracy and maximumAge 0 that runs while the
// map is open. GPS needs no network: once the page is loaded the dot keeps tracking with no signal
// and no wifi (the TILES do need one -- the service worker does not cache them).
//
// Which readings count, where the dot sits between them (a running estimate, not the latest raw
// reading), and why a coarse first fix is framed rather than zoomed in on: lib/fixFilter.js.
//
// The map follows you until you drag it; the button then re-centres and resumes following.
export { FIX_STALE_MS, FIX_LOST_MS, acceptFix };

const ASK_MSG = "Your browser is asking to use your location — choose Allow to see where you are.";
/**
 * @param {import("react").MutableRefObject<any>} mapRef the Leaflet map, once built
 * @param {{ C?: any, zoom?: number, onFix?: (fix: any, first: boolean) => void }} [opts]
 */
export function useFollowMe(mapRef, { C, zoom = 15, onFix } = {}) {
  const [locating, setLocating] = useState(false);
  const [following, setFollowing] = useState(false);
  const [acc, setAcc] = useState(null);
  // Where the dot is, for a caller that measures from the climber (the Near me list). Set by a quiet
  // watch too, and only when it has moved ~30 m, so a list is not re-sorted on every GPS reading.
  const [at, setAt] = useState(null);
  const [lost, setLost] = useState(false);
  const [err, setErr] = useState("");
  const watchRef = useRef(null), curRef = useRef(null), estRef = useRef(null), zoomPendingRef = useRef(false), autoRef = useRef(false), quietRef = useRef(false);
  const dotRef = useRef(null), ringRef = useRef(null), hookedRef = useRef(null), onFixRef = useRef(onFix), centredRef = useRef(false);
  onFixRef.current = onFix;
  const stop = () => { if (watchRef.current != null) { try { navigator.geolocation.clearWatch(watchRef.current); } catch (e) {} watchRef.current = null; } };
  useEffect(() => stop, []);
  // Has the browser been told whether this site may use location? "prompt" = it is still asking.
  // null when the browser cannot say (no Permissions API), which reads as "not asking".
  const askState = (then) => { try { if (!navigator.permissions || !navigator.permissions.query) { then(null); return; } navigator.permissions.query({ name: "geolocation" }).then((p) => then(p ? p.state : null), () => then(null)); } catch (e) { then(null); } };
  // A fix that has stopped arriving must not keep reading as current: say how old it is.
  useEffect(() => {
    if (!following) return;
    const t = setInterval(() => { const c = curRef.current; setLost(!!c && Date.now() - c.seen > FIX_LOST_MS); }, 5000);
    return () => clearInterval(t);
  }, [following]);
  const draw = (fix, first) => {
    const L = window.L, map = mapRef.current;
    if (!L || !map) return;
    // The map can be rebuilt under us (route change, fullscreen); a marker on a removed map is invisible.
    if (hookedRef.current !== map) { hookedRef.current = map; dotRef.current = null; ringRef.current = null; map.on("dragstart", () => { autoRef.current = false; }); }
    const ll = [fix.lat, fix.lng], r = Number.isFinite(fix.acc) ? fix.acc : 50;
    if (dotRef.current) dotRef.current.setLatLng(ll);
    // An HTML marker lifted above every other marker, not a circleMarker: vector shapes draw in the
    // overlay pane UNDER all markers, so on the area map a cluster bubble over a city hid the dot.
    else dotRef.current = L.marker(ll, { icon: L.divIcon({ html: "<div style='width:14px;height:14px;border-radius:50%;background:" + C.green + ";border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,0.6);'></div>", className: "", iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 5000, keyboard: false }).addTo(map).bindTooltip("You are here", { direction: "top" });
    if (ringRef.current) ringRef.current.setLatLng(ll).setRadius(r);
    else ringRef.current = L.circle(ll, { radius: r, color: C.green, weight: 1, fillColor: C.green, fillOpacity: 0.12, interactive: false }).addTo(map);
    if (first) frame(map, ll, fix.acc);
    else if (zoomPendingRef.current && autoRef.current && fix.acc <= FIX_GOOD_M) { zoomPendingRef.current = false; map.setView(ll, Math.max(map.getZoom(), zoom)); }
    else if (autoRef.current) map.panTo(ll, { animate: true });
  };
  // THE DOT SURVIVES A REBUILT MAP. Full screen builds a new map on most of them, and the dot came back only with the
  // next reading, which a phone lying still or a laptop may not send for minutes. Runs after every render: a rebuilt
  // map is a ref, and its host always renders when one is ready.
  useEffect(() => {
    const c = curRef.current, e = estRef.current;
    if (c && e && mapRef.current && hookedRef.current && hookedRef.current !== mapRef.current) draw({ ...c, lat: e.lat, lng: e.lng }, false);
  });
  // Centre on a fix. A GPS-grade one zooms in; a coarse one (wifi / tower) frames its whole ring, and
  // the map zooms in when the first GPS-grade reading lands -- not street level on a 1 km guess.
  const frame = (map, ll, acc) => {
    if (Number.isFinite(acc) && acc > FIX_GOOD_M && ringRef.current) {
      zoomPendingRef.current = true;
      try { map.fitBounds(ringRef.current.getBounds(), { maxZoom: zoom }); return; } catch (e) {}
    }
    zoomPendingRef.current = false;
    map.setView(ll, Math.max(map.getZoom(), zoom));
  };
  // `quiet` (from showDot) draws the dot and nothing else: no re-centre, no follow, no message,
  // no button state. A climber who opened the map on Utah keeps Utah, and sees where they are on it.
  const locate = (quiet) => {
    quiet = quiet === true;
    if (typeof navigator === "undefined" || !navigator.geolocation) { if (!quiet) setErr("Location isn’t available on this device."); return; }
    const map = mapRef.current;
    if (!quiet) { setErr(""); autoRef.current = true; quietRef.current = false; }
    if (watchRef.current != null) {
      if (quiet) return;
      // Already watching: the button re-centres on the latest fix and resumes following.
      const c = curRef.current, e = estRef.current;
      if (c && e && map) {
        frame(map, [e.lat, e.lng], c.acc);
        if (!centredRef.current) { centredRef.current = true; setFollowing(true); if (onFixRef.current) onFixRef.current({ ...c, lat: e.lat, lng: e.lng }, true); }
      } else setLocating(true);
      return;
    }
    quietRef.current = quiet;
    if (!quiet) setLocating(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords || {};
        const fix = { lat: c.latitude, lng: c.longitude, acc: Number.isFinite(c.accuracy) ? c.accuracy : Infinity, t: pos.timestamp || Date.now(), seen: Date.now() };
        if (curRef.current) curRef.current.seen = fix.seen;
        setLost(false);
        if (!acceptFix(curRef.current, fix)) return;
        curRef.current = fix;
        estRef.current = smoothFix(estRef.current, fix);
        const shown = { ...fix, lat: estRef.current.lat, lng: estRef.current.lng };
        const q = quietRef.current;
        // The first fix after the button is pressed re-centres, even when a quiet watch started it.
        const centre = !q && !centredRef.current;
        if (!q) { setLocating(false); setFollowing(true); setErr(""); centredRef.current = true; }
        setAcc(Number.isFinite(fix.acc) ? fix.acc : null);
        setAt((p) => (p && Math.abs(p.lat - shown.lat) < 0.0003 && Math.abs(p.lng - shown.lng) < 0.0003 ? p : { lat: shown.lat, lng: shown.lng }));
        draw(shown, centre);
        if (onFixRef.current && !q) onFixRef.current(shown, centre);
      },
      (e) => {
        if (quietRef.current) { if (e && e.code === 1) stop(); return; }
        if (e && e.code === 1) { stop(); centredRef.current = false; setLocating(false); setFollowing(false); setErr("Location permission is off for this site — allow it in your browser or device settings to see where you are."); return; }
        // A timeout or a lost signal is not the end of a watch: it keeps trying.
        // ...unless nobody has ANSWERED the browser's question yet: then no signal is being looked for.
        if (!curRef.current) askState((s) => { if (!curRef.current && watchRef.current != null) setErr(s === "prompt" ? ASK_MSG : "Still looking for a GPS signal — step out from under trees or the wall."); });
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
    // WAITING ON THE CLIMBER, NOT ON A SATELLITE (owner's own Chrome, 2026-11-18: a Near me tap sat on
    // "Locating…" over the whole country, then said "Still looking for a GPS signal — step out from
    // under trees" on a desktop PC whose location prompt had never been answered). While the browser
    // is still asking, the map says so from the start; the first fix, or a refusal, replaces it.
    if (!quiet) askState((s) => { if (s === "prompt" && !curRef.current && watchRef.current != null && !quietRef.current) setErr(ASK_MSG); });
  };
  // A view the climber asked for (Reset view, Fit all) must not be yanked back by the next fix.
  // The dot keeps moving; the button resumes following.
  const release = () => { autoRef.current = false; };
  // The dot without the ask: only when this site ALREADY has location permission, so opening a
  // map never pops a permission prompt the climber did not request.
  const showDot = () => {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return;
      navigator.permissions.query({ name: "geolocation" }).then((p) => { if (p && p.state === "granted") locate(true); }, () => {});
    } catch (e) {}
  };
  // Stop listening altogether, for a map that is still mounted but out of sight (the trail drawer behind another tab
  // of its sheet): no GPS kept awake, no re-centring a hidden map. The dot stays where it was; Me starts again.
  const halt = () => { stop(); centredRef.current = false; autoRef.current = false; setLocating(false); setFollowing(false); };
  // `asking`: err is the browser's-question line, an instruction and not a failure, so a map can draw it calmly.
  return { locate: () => locate(false), showDot, release, halt, locating, following, acc, lost, err, asking: err === ASK_MSG, at };
}
// The locate button's words. Once following, the label IS the accuracy, in the climber's units, so
// "a little off" is something the screen states rather than something you discover at the crag.
export function fmtFixAcc(m) {
  if (!Number.isFinite(m)) return "";
  return loadUnits() === "metric" ? Math.round(m) + " m" : Math.round(m * FT_PER_M).toLocaleString() + " ft";
}
export function locateLabel(st, idle) {
  if (st.locating) return st.asking ? "Allow location" : "Locating…";
  if (st.following) return st.lost ? "No GPS fix" : st.acc != null ? "±" + fmtFixAcc(st.acc) : idle;
  return idle;
}

// ONE MAP KIT (owner, 2026-12-02: "one map kit everywhere"). The "Me" button every map a climber stands on carries:
// the route map, the area map, the Fire map, Getting there, the waypoint picker and the trail drawer. It was three
// hand-copied buttons before; a new map now takes this one, so the six cannot drift apart. Bottom-right, the
// palette's solid fill, a pin and the word (the accuracy once following, see locateLabel). `me` is useFollowMe's
// return. `bottom` lets a map with a caption strip along its foot lift the button above it; `onClick` replaces
// me.locate for a map that says something first (the Fire map, when its map never loaded).
// CLEAR OF THE TILE CREDIT, however tall it is. A fixed 26px cleared a one-line credit only: Esri's satellite credit
// and any credit with Slope's beside it wrap to two lines on a phone, and a control along the map's foot sat on them
// (seen on the waypoint picker and Getting there, 2026-12-02; the route map did it too). Returns the height a control
// set from the bottom must stand at to clear the credit (its height + 6px), 0 while there is none. `getBox` returns the
// element the map's Leaflet container sits in; `key` re-runs the watch when that element is replaced (a map moved into
// a full-screen portal is a new box).
/** @param {() => Element | null} getBox @param {unknown} [key] @returns {number} */
export function useCreditLift(getBox, key) {
  const [lift, setLift] = useState(0);
  const getRef = useRef(getBox);
  getRef.current = getBox;
  useEffect(() => {
    const box = getRef.current();
    if (!box || typeof ResizeObserver === "undefined") return undefined;
    let seen = null;
    const ro = new ResizeObserver(() => { setLift(seen && seen.isConnected ? Math.ceil(seen.getBoundingClientRect().height) + 6 : 0); });
    const find = () => { const el = box.querySelector(".leaflet-control-attribution"); if (el !== seen) { if (seen) ro.unobserve(seen); seen = el; if (el) ro.observe(el); else setLift(0); } };
    // Tiles stream in as DOM nodes, so the look-up runs at most once a frame, not once a tile.
    let raf = 0;
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; find(); }); });
    mo.observe(box, { childList: true, subtree: true });
    find();
    return () => { mo.disconnect(); ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [key]);
  return lift;
}
/** @param {{ me: { locate: () => void, locating: boolean, following: boolean, acc: number|null, lost: boolean, asking: boolean }, C: Record<string, string>, bottom?: number, onClick?: () => void }} props */
export function LocateButton({ me, C, bottom = 26, onClick }) {
  // It stands above the credit of the map it sits on: the Leaflet container beside it in the same box.
  const ref = useRef(null);
  const lift = useCreditLift(() => ref.current && ref.current.parentElement);
  // THE NAME STARTS WITH THE WORDS ON THE BUTTON (WCAG 2.5.3, check:axe 2026-12-03). It was the bare sentence, so a
  // climber using voice control who said the word they could see ("Me") matched nothing, on every map.
  return <button ref={ref} type="button" onClick={onClick || me.locate} disabled={me.locating} aria-label={locateLabel(me, "Me") + ". Show my location on the map"} style={{ position: "absolute", bottom: Math.max(bottom, lift), right: 10, zIndex: 1000, ...SOLID_FILL(C), color: C.onSolid, border: "none", borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, cursor: me.locating ? "default" : "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.4)" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><ActionIcon name="pin" size={14} color="currentColor" />{locateLabel(me, "Me")}</span></button>;
}

// The overlays a map can draw over its base layer, and their on/off state: pass the result to BaseLayerToggle's
// `overlays`. `map` is the Leaflet map itself (state, not a ref), so a map REBUILT (full screen does that) gets its
// overlays again rather than the old map keeping them.
/** @typedef {{ map: any, slopeOn: boolean, setSlopeOn: (on: boolean) => void, reliefOn: boolean, setReliefOn: (on: boolean) => void }} MapOverlays */
/** @param {any} map @returns {MapOverlays} */
export function useOverlays(map) {
  const [slopeOn, setSlopeOn] = useState(false);
  const [reliefOn, setReliefOn] = useState(false);
  useOverlayLayer(map, slopeOn, slopeLayer);
  useOverlayLayer(map, reliefOn, reliefLayer);
  return { map, slopeOn, setSlopeOn, reliefOn, setReliefOn };
}
function useOverlayLayer(map, on, make) {
  useEffect(() => {
    if (!map || !on || !window.L) return undefined;
    const layer = make(window.L).addTo(map);
    return () => { try { map.removeLayer(layer); } catch (e) { /* the map was removed first */ } };
  }, [map, on, make]);
}

// IS IT REALLY LIDAR? (owner note, 2026-12-23.) Only where USGS has flown it, so the key says which it is at the middle
// of the map instead of the button claiming it everywhere. The image service answers for a point with the surveys
// under it. Its 1 m models are made only from lidar (USGS's own product description) and Alaska's 5 m only from radar;
// the older 3 m ones do not say, so they are never called lidar. Checked 2026-12-23: 1 m at Index, Colchuck,
// Forbidden, El Cap, Red Rock, the Grand Teton and Longs; 3 m on Rainier; radar on Denali; 30 m just over the
// Canadian border. Resolves to "lidar" | "fine" | "radar" | "none"; rejects when the service does not answer.
export function reliefKind(features) {
  const at = (features || []).map((f) => (f && f.attributes) || {});
  if (at.some((a) => a.LowPS > 0 && a.LowPS < 1.5)) return "lidar";
  if (at.some((a) => a.LowPS >= 1.5 && a.LowPS < 4)) return "fine";
  return at.some((a) => /ifsar/i.test(a.title || "")) ? "radar" : "none";
}
const _reliefAt = new Map();
function fetchReliefKind(lat, lng) {
  const k = lat.toFixed(2) + "," + lng.toFixed(2);
  if (!_reliefAt.has(k)) {
    const q = new URLSearchParams({ geometry: JSON.stringify({ x: +lng.toFixed(4), y: +lat.toFixed(4), spatialReference: { wkid: 4326 } }), geometryType: "esriGeometryPoint", spatialRel: "esriSpatialRelIntersects", where: "Category=1 AND LowPS<9", outFields: "LowPS,title", returnGeometry: "false", f: "json" });
    const p = fetch(RELIEF_SERVICE + "/query?" + q, { priority: "high" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("relief " + r.status)))).then((d) => (d && Array.isArray(d.features) ? reliefKind(d.features) : Promise.reject(new Error("relief"))));
    p.catch(() => _reliefAt.delete(k)); // a failed read is asked again, never remembered as an answer
    _reliefAt.set(k, p);
  }
  return _reliefAt.get(k);
}
export function reliefWords(kind) {
  const d = (m, ft) => (loadUnits() === "metric" ? m + " m" : ft + " ft") + " detail";
  return kind === "lidar" ? "Relief: lidar here, " + d(1, 3)
    : kind === "fine" ? "Relief: older survey here, " + d(3, 10)
    : kind === "radar" ? "Relief: radar here, not lidar, " + d(5, 16)
    : kind === "none" ? "Relief: no lidar here, coarse ground"
    : "Relief: lidar where surveyed, US only";
}
// The key of whichever overlay is on: one box, bottom left, clear of the tile credit.
function OverlayKey({ overlays, C, bottom = 26, left = 10 }) {
  const { map, slopeOn, reliefOn } = overlays;
  const ref = useRef(null);
  const any = slopeOn || reliefOn;
  const lift = useCreditLift(() => ref.current && ref.current.parentElement, any);
  const [far, setFar] = useState(false);
  const [kind, setKind] = useState(null);
  useEffect(() => {
    if (!map || !any) return undefined;
    let live = true, t = 0;
    const read = () => {
      const out = map.getZoom() < OVERLAY_MIN_ZOOM;
      setFar(out);
      clearTimeout(t);
      if (!reliefOn || out) return;
      const c = map.getCenter().wrap();
      t = setTimeout(() => fetchReliefKind(c.lat, c.lng).then((k) => { if (live) setKind(k); }, () => { if (live) setKind(null); }), 400);
    };
    // The old answer is about the old place: it goes as soon as the map moves.
    const moved = () => { setKind(null); read(); };
    try { read(); } catch (e) { /* a map with no view yet reads on its first moveend */ }
    map.on("moveend", moved);
    return () => { live = false; clearTimeout(t); map.off("moveend", moved); };
  }, [map, any, reliefOn]);
  if (!any) return null;
  return (
    <div ref={ref} style={{ position: "absolute", left, bottom: Math.max(bottom, lift), zIndex: 1000, maxWidth: `calc(100% - ${left + 100}px)`, boxSizing: "border-box", background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "8px 8px 8px", boxShadow: "0 2px 8px rgba(0,0,0,0.4)", fontSize: 11, lineHeight: 1.35, color: C.textSub, pointerEvents: "none" }}>
      {far ? <div>Zoom in to see {slopeOn && reliefOn ? "slope and relief" : slopeOn ? "slope" : "relief"}</div> : <>
        {slopeOn ? <div role="img" aria-label="Slope shading: yellow from 27 degrees, orange from 30, red from 35, purple from 45, near-black from 60" style={{ display: "flex" }}>{SLOPE_BANDS.map(([, hex, lbl]) => <div key={lbl} style={{ width: 26 }}><div style={{ height: 8, background: hex, opacity: 0.85 }} /><div style={{ marginTop: 2 }}>{lbl}</div></div>)}</div> : null}
        {reliefOn ? <div aria-live="polite" style={{ marginTop: slopeOn ? 4 : 0 }}>{reliefWords(kind)}</div> : null}
      </>}
    </div>
  );
}

// "Where is Moab?" -- a town, county, city, zip or Canadian postal code typed into a map, answered by
// OpenStreetMap's place index. Run on submit only (its usage policy forbids per-keystroke
// lookups). `bounds` ({minLat,maxLat,minLng,maxLng}) ranks places in the current view first, so
// "Springdale" on a Utah map is the Zion one. Resolves to [] for no match; rejects on a failed read,
// which the caller must say -- a network failure is not "no such place".
export function searchPlaces(q, bounds) {
  const t = String(q || "").trim();
  if (!t) return Promise.resolve([]);
  let url = "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=us,ca&limit=5&dedupe=1&" + (/^\d{5}$/.test(t) ? "postalcode=" : "q=") + encodeURIComponent(t);
  if (bounds && Number.isFinite(bounds.minLat)) url += "&viewbox=" + [bounds.minLng, bounds.maxLat, bounds.maxLng, bounds.minLat].map((n) => n.toFixed(4)).join(",");
  return fetch(url, { headers: { Accept: "application/json" } }).then((r) => {
    if (!r.ok) throw new Error("place search " + r.status);
    return r.json();
  }).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => {
    const parts = String(r.display_name || "").split(", ").filter((x) => x !== "United States" && x !== "Canada");
    const bb = (r.boundingbox || []).map(Number);
    return { name: parts[0] || t, sub: parts.slice(1).filter((x) => !/^(\d{5}|[A-Z]\d[A-Z] ?\d[A-Z]\d)$/i.test(x)).join(", "), lat: Number(r.lat), lng: Number(r.lon), bbox: bb.length === 4 && bb.every(Number.isFinite) ? [[bb[0], bb[2]], [bb[1], bb[3]]] : null };
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)));
}
