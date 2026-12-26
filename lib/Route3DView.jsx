// THE ROUTE IN 3D: the same line, pins and climbers' tracks as the route map, draped over the terrain and
// tilted, so a climber can see the ridge, the gully and the glacier the line crosses. CalTopo, Strava
// and Gaia GPS all open 3D from a "3D" button on the map they already show, and that is how this opens
// (owner's note, 2026-10-24: "a 3d map view of the route ie for gpx tracks").
//
// MapLibre GL draws it, because Leaflet has no 3D. It comes from cdnjs with its integrity hash pinned,
// for the same reason lib/mapKit.jsx pins Leaflet: what a CDN returns runs in this origin. Get a new
// hash from the publisher, never by hashing a download:
//   curl -s 'https://api.cdnjs.com/libraries/maplibre-gl/<version>?fields=sri'
// The ground is the free, keyless Terrarium elevation tiles on AWS (Tilezen), which answer CORS `*`;
// MapLibre assumes the other encoding unless told, and a wrong one draws noise rather than failing, so
// `encoding: "terrarium"` is load-bearing. The picture on it is the route map's own Esri imagery.
// The AREA map opens it too (owner, 2026-11-14: "I want the 3d map while on the areas view map too"):
// `view` is the flat map's box, which the 3D view opens on, and the areas in it come as pins with their
// own colour, icon, climb count and an Open button.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, WP_COLORS, WP_STYLE, wpType, wpIconHtml, wpInk } from "../ClimbMatchCore.jsx";
import { MAP_TILE_URLS, TILE_CREDIT } from "./mapKit";
import { FULL_PAD, POP_CLOSE } from "./popupChrome.js";
import { knotHead } from "./accents.js";

const MAPLIBRE = {
  css: { url: "https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.css", sri: "sha512-6AYkNPc8EvA9WwC0CvbRQHWpK1zV1+QeW+lVBfYqN2zTfG9IfWMRMyUDOw6GdF5US0poI/C/pz8tkiL+nfmYHg==" },
  js: { url: "https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.js", sri: "sha512-x8Bt/82VRs91xVTqHDpQ1t8c4qit3QCRbo9BVqnUsyw5yKqzvL4BAgcz7R34BDCiCwx9ypXPTnxPaNnazQz1ag==" },
};
const TERRAIN_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const TERRAIN_CREDIT = 'Terrain: <a href="https://github.com/tilezen/joerd" target="_blank" rel="noopener noreferrer">Mapzen / Tilezen</a>';

function loadMaplibre(onReady, onError) {
  if (window.maplibregl) { onReady(); return; }
  if (!document.getElementById("maplibre-css")) {
    const lk = document.createElement("link");
    lk.id = "maplibre-css"; lk.rel = "stylesheet"; lk.crossOrigin = "anonymous"; lk.integrity = MAPLIBRE.css.sri; lk.href = MAPLIBRE.css.url;
    document.head.appendChild(lk);
  }
  let sc = document.getElementById("maplibre-js");
  if (!sc) {
    sc = document.createElement("script");
    sc.id = "maplibre-js"; sc.crossOrigin = "anonymous"; sc.integrity = MAPLIBRE.js.sri; sc.src = MAPLIBRE.js.url; sc.async = true;
    document.head.appendChild(sc);
  }
  const ok = () => { if (window.maplibregl) onReady(); else onError(); };
  sc.addEventListener("load", ok, { once: true });
  sc.addEventListener("error", () => { sc.remove(); onError(); }, { once: true });
}

const lineFeature = (pts) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: pts.map((p) => [p[1], p[0]]) } });

/**
 * @param {{ line?: Array<Array<number|null>>|null,
 *   waypoints?: Array<{lat:number,lng:number,name?:string|null,type?:string|null,color?:string,iconHtml?:string|null,sub?:string|null,onOpen?:() => void,openLabel?:string,key?:string,weight?:number,disc?:string|null}>,
 *   tracks?: Array<{id:string,color:string,label:string,pts:Array<Array<number|null>>}>, title?: string,
 *   view?: {minLat:number,maxLat:number,minLng:number,maxLng:number}|null, kind?: string, maxZoom?: number, exaggeration?: number,
 *   onView?: (v: {near: {minLat:number,maxLat:number,minLng:number,maxLng:number}, far: {minLat:number,maxLat:number,minLng:number,maxLng:number}}) => void,
 *   note?: string, onClose: () => void }} props
 */
// `kind` names the map for a screen reader when it is neither of the two below. `maxZoom` is how close the view may
// open: 15 frames a route, but a crag's walk in is a few hundred feet and at 15 its two pins sit on top of each other.
// `exaggeration` raises the ground so relief reads from far off. Up close it only stretches the picture down a steep
// face (the terrain is far coarser than the imagery), so a crag's own map passes 1.
// THE PINS FOLLOW THE MAP (owner note, 2026-12-25: "The 3d map doesn't always show all the areas"). The pins used to be
// drawn once, from the areas in the flat map's box when 3D was pressed. But a tilted camera sees far past that box, and
// a climber pans, turns and zooms out: none of that ground ever got a pin. Now `waypoints` is LIVE (pins are added and
// removed by `key` as the list changes) and `onView` tells the opener what ground is on screen each time the map
// settles, so it can read the areas there: `near` is the lower half of the screen (the ground close to the camera) and
// `far` everything out to the horizon. `weight` (the climb count) decides which pins are NAMED when a view is crowded;
// `note` is a line under the map (loading, "busiest only", a filter still on).
export default function Route3DView({ line, waypoints, tracks, title, view, kind: kindProp, maxZoom = 15, exaggeration = 1.3, onView, note, onClose }) {
  const kind = kindProp || (view ? "map" : "route map");
  const div = useRef(null), mapRef = useRef(null);
  const wpRef = useRef(waypoints), syncRef = useRef(null), onViewRef = useRef(onView);
  useEffect(() => { onViewRef.current = onView; }, [onView]);
  useEffect(() => { wpRef.current = waypoints; if (syncRef.current) syncRef.current(); }, [waypoints]);
  const [state, setState] = useState("loading");
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    let cancelled = false;
    // A download that neither arrives nor fails (a captive portal) said "Loading" for ever.
    const slow = setTimeout(() => { if (!cancelled && !mapRef.current) setState("fail"); }, 25000);
    loadMaplibre(() => {
      clearTimeout(slow);
      if (cancelled || !div.current) return;
      const ml = window.maplibregl;
      if (ml.supported && !ml.supported()) { setState("nogl"); return; }
      const all = [];
      (line || []).forEach((p) => all.push([p[1], p[0]]));
      (tracks || []).forEach((t) => t.pts.forEach((p) => all.push([p[1], p[0]])));
      (waypoints || []).forEach((w) => all.push([w.lng, w.lat]));
      if (!all.length && !view) { setState("empty"); return; }
      let map;
      try {
        map = new ml.Map({
          container: div.current,
          attributionControl: false,
          maxPitch: 80,
          style: {
            version: 8,
            sources: {
              sat: { type: "raster", tiles: [MAP_TILE_URLS.sat], tileSize: 256, maxzoom: 19, attribution: TILE_CREDIT.sat.html },
              dem: { type: "raster-dem", tiles: [TERRAIN_TILES], tileSize: 256, maxzoom: 14, encoding: "terrarium", attribution: TERRAIN_CREDIT },
            },
            layers: [{ id: "sat", type: "raster", source: "sat" }, { id: "relief", type: "hillshade", source: "dem", paint: { "hillshade-exaggeration": 0.3, "hillshade-shadow-color": "#000000", "hillshade-highlight-color": "#ffffff" } }],
            terrain: { source: "dem", exaggeration },
          },
          center: view ? [(view.minLng + view.maxLng) / 2, (view.minLat + view.maxLat) / 2] : all[0], zoom: 12,
        });
      } catch { setState("nogl"); return; }
      mapRef.current = map;
      map.addControl(new ml.NavigationControl({ visualizePitch: true }), "top-right");
      map.on("error", () => { /* a tile that fails is drawn as a gap; the rest of the map stands */ });
      map.on("load", () => {
        if (cancelled) return;
        if (line && line.length >= 2) {
          map.addSource("route", { type: "geojson", data: lineFeature(line) });
          map.addLayer({ id: "route-casing", type: "line", source: "route", paint: { "line-color": "#000", "line-width": 6, "line-opacity": 0.45 }, layout: { "line-join": "round", "line-cap": "round" } });
          map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": C.blue, "line-width": 3.5 }, layout: { "line-join": "round", "line-cap": "round" } });
        }
        (tracks || []).forEach((t, i) => {
          const id = "trk" + i;
          map.addSource(id, { type: "geojson", data: lineFeature(t.pts) });
          map.addLayer({ id: id + "-casing", type: "line", source: id, paint: { "line-color": "#000", "line-width": 5, "line-opacity": 0.4 }, layout: { "line-join": "round", "line-cap": "round" } });
          map.addLayer({ id, type: "line", source: id, paint: { "line-color": t.color, "line-width": 3 }, layout: { "line-join": "round", "line-cap": "round" } });
        });
        // key -> { marker, lb, w, i }: the pins drawn now. `w` is the newest copy of the pin, so its Open button never calls a stale handler.
        const drawn = new Map();
        const addPin = (key, w0) => {
          const w = w0;
          const ty = w.color && !w.type ? null : wpType(w), st = ty ? WP_STYLE[ty] : null, col = w.color || (ty && WP_COLORS[ty]) || (st && st.color) || C.blue;
          const el = document.createElement("button");
          el.type = "button";
          el.style.cssText = "width:24px;height:24px;border-radius:12px;border:2px solid #fff;background:" + col + ";color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,0.6)";
          // iconHtml is the app's own static SVG (discIconMarkup), never text from the data.
          // A typed pin draws its type's own icon (wpIconHtml, the app's static SVG), the crag one its `disc`, in the ink that reads on its fill.
          if (w.iconHtml) el.innerHTML = w.iconHtml; else if (st) { el.innerHTML = wpIconHtml(ty, 14, wpInk(col), w.disc); } else el.textContent = "•";
          // The pin's NAME is written beside it (owner, 2026-12: "add names to the 3d areas page"), so the map reads without
          // tapping each pin. Text only, set with textContent. A crowded view names its busiest pins and names the rest
          // as the climber zooms in (see showLabels below).
          let lb = null;
          if (w.name) {
            lb = document.createElement("span");
            lb.setAttribute("aria-hidden", "true");
            lb.textContent = w.name.length > 26 ? w.name.slice(0, 25) + "…" : w.name;
            lb.style.cssText = "position:absolute;top:26px;left:50%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;font-size:11px;font-weight:700;line-height:1.2;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 2px #000";
            // The label hangs off the pin, which MapLibre already positions (.maplibregl-marker is absolute). Do NOT
            // give the pin an inline `position`: "relative" (written here 2026-12-17 to 2026-12-25) put every pin back
            // in the page's flow, each 24px lower than the one before, so all but the first dozen or so sat off the
            // bottom of the map. That was the owner's "doesn't always show all the areas".
            el.appendChild(lb);
          }
          const pop = new ml.Popup({ offset: 14, closeButton: false, maxWidth: "240px" });
          const card = document.createElement("div");
          card.style.cssText = "font-size:13px;line-height:1.4;color:#111";
          const nm = document.createElement("div"); nm.style.fontWeight = "700"; nm.textContent = w.name || ty || "Waypoint"; card.appendChild(nm);
          if (ty && w.name) { const t2 = document.createElement("div"); t2.style.cssText = "font-size:11px;font-weight:700;text-transform:uppercase;opacity:0.7"; t2.textContent = ty; card.appendChild(t2); }
          if (w.sub) { const s2 = document.createElement("div"); s2.style.cssText = "font-size:12px;opacity:0.8"; s2.textContent = w.sub; card.appendChild(s2); }
          if (w.onOpen) {
            const ob = document.createElement("button");
            ob.type = "button";
            ob.style.cssText = "margin-top:6px;padding:7px 12px;border-radius:8px;border:none;background:" + C.actionSolid + ";color:#fff;font-size:13px;font-weight:700;cursor:pointer";
            ob.textContent = w.openLabel || "Open";
            ob.addEventListener("click", () => { const e = drawn.get(key), f = e && e.w.onOpen; if (f) f(); });
            card.appendChild(ob);
          }
          pop.setDOMContent(card);
          // NEVER FADED. MapLibre draws a pin at 20% when it judges the ground covers it, and over satellite imagery a
          // pin at 20% is a pin that is not there. The judgement is also often wrong: measured on the area map, most
          // pins on open ground toward the horizon were faded out (the same owner note: the 3D map "doesn't always show
          // all the areas"). A pin behind a ridge is drawn in full, as Google Earth draws a placemark.
          const marker = new ml.Marker({ element: el, opacityWhenCovered: "1" }).setLngLat([w.lng, w.lat]).setPopup(pop).addTo(map);
          // MapLibre's Marker overwrites the element's aria-label with "Map marker"; put the pin's own name back.
          el.setAttribute("aria-label", (w.name || ty || "Waypoint") + (ty && w.name ? ", " + ty : "") + (w.sub ? ", " + w.sub : ""));
          return { marker, lb, w, i: 0 };
        };
        // Names: every pin IN VIEW when there are few, else the busiest 15 out, 60 from zoom 11, all from zoom 12.
        // "Busiest" is by `weight` where pins carry one, else the order they were given in.
        const showLabels = () => {
          let vb = null;
          try { vb = map.getBounds(); } catch { /* the map is being torn down */ }
          const inView = [];
          drawn.forEach((e) => { if (!e.lb) return; if (!vb || vb.contains(e.marker.getLngLat())) inView.push(e); else e.lb.style.display = "none"; });
          const z = map.getZoom(), cap = inView.length <= 40 || z >= 12 ? Infinity : z >= 11 ? 60 : 15;
          inView.sort((a, b) => (b.w.weight || 0) - (a.w.weight || 0) || a.i - b.i);
          inView.forEach((e, n) => { e.lb.style.display = n < cap ? "" : "none"; });
        };
        const sync = () => {
          const seen = new Map(), keep = new Set();
          (wpRef.current || []).forEach((w, i) => {
            if (w.lat == null || w.lng == null) return;
            const base = w.key || [w.lat, w.lng, w.name || "", w.type || ""].join("|"), n = seen.get(base) || 0;
            seen.set(base, n + 1);
            const key = n ? base + "#" + n : base;
            keep.add(key);
            let e = drawn.get(key);
            if (!e) { e = addPin(key, w); drawn.set(key, e); }
            e.w = w; e.i = i;
          });
          drawn.forEach((e, key) => { if (!keep.has(key)) { e.marker.remove(); drawn.delete(key); } });
          showLabels();
        };
        syncRef.current = sync;
        sync();
        // A pin is placed at the height of the ground under it, and it is placed before the terrain tiles arrive, so on a
        // slope it sat below its own line until the map next moved. Each time the map settles, seat the pins again.
        map.on("idle", () => { drawn.forEach((e) => e.marker.setLngLat(e.marker.getLngLat())); });
        // WHAT GROUND IS ON SCREEN, told to the opener each time the map settles. `near` is read off the lower 55% of the
        // screen; `far` is the whole view, held to a few times `near` so a camera looking at the horizon does not ask
        // for half a continent (that read is capped at its busiest areas and would leave the near ground bare).
        const report = () => {
          showLabels();
          if (!onViewRef.current) return;
          const c = map.getContainer(), W = c.clientWidth, H = c.clientHeight;
          if (!W || !H) return;
          const b = { minLat: 90, maxLat: -90, minLng: 180, maxLng: -180 };
          let ok = 0;
          [[0, H], [W / 2, H], [W, H], [0, H * 0.45], [W / 2, H * 0.45], [W, H * 0.45]].forEach((pt) => {
            let ll = null;
            try { ll = map.unproject(pt); } catch { /* a point above the horizon has no ground under it */ }
            if (!ll || !Number.isFinite(ll.lat) || !Number.isFinite(ll.lng)) return;
            ok++;
            b.minLat = Math.min(b.minLat, ll.lat); b.maxLat = Math.max(b.maxLat, ll.lat); b.minLng = Math.min(b.minLng, ll.lng); b.maxLng = Math.max(b.maxLng, ll.lng);
          });
          let gb = null;
          try { gb = map.getBounds(); } catch { /* the map is being torn down */ }
          if (ok < 3 && !gb) return;
          const whole = gb ? { minLat: gb.getSouth(), maxLat: gb.getNorth(), minLng: gb.getWest(), maxLng: gb.getEast() } : b;
          const near = ok >= 3 ? b : whole;
          const dLat = (near.maxLat - near.minLat) * 2 + 0.01, dLng = (near.maxLng - near.minLng) * 2 + 0.01;
          const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
          const far = {
            minLat: clamp(Math.max(whole.minLat, near.minLat - dLat), -85, 85), maxLat: clamp(Math.min(whole.maxLat, near.maxLat + dLat), -85, 85),
            minLng: clamp(Math.max(whole.minLng, near.minLng - dLng), -180, 180), maxLng: clamp(Math.min(whole.maxLng, near.maxLng + dLng), -180, 180),
          };
          if (!(far.maxLat > far.minLat) || !(far.maxLng > far.minLng)) return;
          onViewRef.current({ near, far });
        };
        map.on("moveend", report);
        // The area map opens on the box the flat map showed; the route map on everything it draws.
        const b = view ? new ml.LngLatBounds([view.minLng, view.minLat], [view.maxLng, view.maxLat]) : all.reduce((bb, c) => bb.extend(c), new ml.LngLatBounds(all[0], all[0]));
        map.fitBounds(b, { padding: view ? 20 : 60, pitch: 62, bearing: -20, maxZoom, duration: 0 });
        setState("ready");
        // Once the first terrain is in, the same camera sees different ground than it did over a flat plane: report again.
        map.once("idle", report);
      });
    }, () => { clearTimeout(slow); if (!cancelled) setState("fail"); });
    return () => { cancelled = true; syncRef.current = null; clearTimeout(slow); try { if (mapRef.current) mapRef.current.remove(); } catch { /* the map is already gone */ } mapRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- built once per opening; the view is closed and reopened to show a different selection
  }, []);
  const msg = state === "loading" ? "Loading 3D map…" : state === "fail" ? "The 3D map couldn’t load. Check your connection, or use the flat map." : state === "nogl" ? "This device can’t draw 3D maps. The flat map still works." : state === "empty" ? "This route has nothing to draw in 3D yet." : null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={"3D " + kind} style={{ position: "fixed", inset: 0, zIndex: 9700, background: C.bg, padding: FULL_PAD, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: C.text, minWidth: 0, overflowWrap: "anywhere", ...knotHead(C.brand) }}>{title ? title + " · 3D" : "3D " + kind}</span>
        <button onClick={onClose} aria-label="Close 3D map" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
        <div ref={div} style={{ position: "absolute", inset: 0, borderRadius: 8, border: "1px solid " + C.border, overflow: "hidden", background: "#0e0d0b" }} />
        {/* The credit, in the map's corner and always shown, as on the flat maps (index.html styles theirs the same). MapLibre's own
            control opened as a white box three lines deep on a phone, over the map. It says what TERRAIN_CREDIT and
            TILE_CREDIT.sat say; keep the three in step. */}
        <div style={{ position: "absolute", right: 1, bottom: 1, maxWidth: "calc(100% - 2px)", boxSizing: "border-box", borderRadius: "0 0 8px 0", fontSize: 9, lineHeight: 1.35, padding: "1px 4px", background: "rgba(0,0,0,0.55)", color: "#d6d6d6", textAlign: "right" }}>Terrain: <a href="https://github.com/tilezen/joerd" target="_blank" rel="noopener noreferrer" style={{ color: "#fff" }}>Mapzen / Tilezen</a> · Powered by <a href="https://www.esri.com" target="_blank" rel="noopener noreferrer" style={{ color: "#fff" }}>Esri</a> · Esri, Maxar, Earthstar Geographics, and the GIS User Community</div>
        {msg ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: C.textMuted, fontSize: 13, textAlign: "center", padding: 16, pointerEvents: "none" }}>{msg}</div> : null}
      </div>
      <div style={{ paddingTop: 8, display: "flex", flexWrap: "wrap", gap: "4px 12px", fontSize: 12, color: C.textSub }}>
        {line && line.length >= 2 ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span aria-hidden="true" style={{ width: 16, height: 0, borderTop: "3px solid " + C.blue }} />Route line</span> : null}
        {(tracks || []).map((t) => <span key={t.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span aria-hidden="true" style={{ width: 16, height: 0, borderTop: "3px solid " + t.color }} />{t.label}</span>)}
      </div>
      {note ? <div role="status" style={{ fontSize: 12, color: C.textSub, paddingTop: 4 }}>{note}</div> : null}
      <div style={{ fontSize: 12, color: C.textMuted, paddingTop: 4 }}>Drag with two fingers to tilt, twist to turn. On a computer, right-drag.{exaggeration !== 1 ? " The ground is raised " + exaggeration + "× so slopes read clearly." : ""}</div>
    </div>,
    document.body
  );
}
