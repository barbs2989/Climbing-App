// SHADE MAP — the crag on a map, with the shadow the TERRAIN casts at any time of the chosen day.
// A slider runs the WHOLE day, midnight to midnight at the crag (owner, 2026-12-25: it stopped at sunset, 4:39 PM in
// December, and read as cut short), with sunrise and sunset marked on it; the shadow is redrawn from the terrain heights for the sun at
// that minute (lib/terrainShade.js). It answers the question the score cannot for the 99% of crags
// with no wall direction on file: is this canyon, this side of the ridge, in sun or shade, and when.
// It is geometry under a clear sky, and the card says so; it is not scored.
//
// The terrain loads only when the map scrolls near the screen: sixteen height tiles (~1.5 MB) are
// not worth fetching for a climber who never scrolls down to it.
import { useEffect, useMemo, useRef, useState } from "react";
import { loadLeaflet, applyBaseLayer, tipText, BaseLayerToggle } from "./mapKit";
import { sunPosition, localDayStart } from "./conditionsScore.js";
import { shadeGrid, decodeTerrarium, shadeMask, pointShaded, pinSunSpans, terrainCredits, gridPx, steepMask, STEEP_DEG, highestNear, SUMMIT_SNAP_M, TERRAIN_TILE_URL } from "./terrainShade.js";

const STEP = 10 * 60e3;
const SHADE_RGBA = ((150 << 24) | (40 << 16) | (18 << 8) | 12) >>> 0; // little-endian ABGR: rgb(12,18,40) at 59%
const STEEP_RGBA = ((140 << 24) | (62 << 16) | (136 << 8) | 240) >>> 0; // rgb(240,136,62) at 55%: steep ground in sun
const DIR8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

// One grid's heights per session, at most three grids (each is 4 MB of floats).
const _terrain = {};
const _order = [];
function decodeBlob(b) {
  const draw = function (img) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 256;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0);
    return cx.getImageData(0, 0, 256, 256).data;
  };
  // colorSpaceConversion "none": the PNG's bytes ARE the heights, and a colour-managed decode would
  // shift them.
  if (typeof window.createImageBitmap === "function") return window.createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).then(function (bm) { const d = draw(bm); if (bm.close) bm.close(); return d; });
  return new Promise(function (res, rej) {
    const u = URL.createObjectURL(b), im = new Image();
    im.onload = function () { try { res(draw(im)); } catch (e) { rej(e); } URL.revokeObjectURL(u); };
    im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("decode")); };
    im.src = u;
  });
}
// Shared with the alpine card's start, so the map and the start read one download.
export function loadTerrain(grid) {
  if (_terrain[grid.key]) return _terrain[grid.key];
  const E = new Float32Array(grid.W * grid.H).fill(NaN), heads = [];
  let got = 0;
  const p = Promise.all(grid.tiles.map(function (t) {
    return fetch(TERRAIN_TILE_URL + grid.z + "/" + t.x + "/" + t.y + ".png")
      .then(function (r) { if (!r.ok) throw new Error("tile " + r.status); heads.push(r.headers.get("x-amz-meta-x-imagery-sources")); return r.blob(); })
      .then(decodeBlob)
      .then(function (px) { decodeTerrarium(px, E, grid.W, t.ox, t.oy); got++; })
      .catch(function () { /* that tile stays NaN: drawn without shade, and said */ });
  })).then(function () {
    if (!got) throw new Error("no terrain");
    let emax = -Infinity;
    for (let i = 0; i < E.length; i++) if (E[i] > emax) emax = E[i];
    return { E: E, emax: emax, credits: terrainCredits(heads), partial: got < grid.tiles.length };
  });
  _terrain[grid.key] = p; _order.push(grid.key);
  while (_order.length > 3) delete _terrain[_order.shift()];
  p.catch(function () { delete _terrain[grid.key]; const i = _order.indexOf(grid.key); if (i >= 0) _order.splice(i, 1); });
  return p;
}

/* `pins` — [{key, label, lat, lng}] — are the points whose sun is read out. A crag passes none and
   gets its one unlabelled pin ("the pin"); an alpine route passes its own summit, base and camp, and
   the block of terrain is centred on (lat, lng), the climb. `steep` offers the STEEP SLOPES IN SUN
   overlay (routes with snow or ice); `place` names what the terrain surrounds, for the failure line. */
/* `local` (utc ms -> {date, hr, min} at the crag) is what finds the day's two midnights; without it the slider
   falls back to sunrise..sunset. */
/** @param {{lat: number, lng: number, rise: number, set: number, at0: number, dayKey: string, clock: (utc: number) => string, local?: (utc: number) => {date: string, hr: number, min: number}, C: Record<string, string>, pins?: {key: string, label: string|null, lat: number, lng: number}[]|null, steep?: boolean, place?: string}} props */
export default function ShadeMap({ lat, lng, rise, set, at0, dayKey, clock, local, C, pins, steep, place }) {
  // The slider's ends: this day's midnight and the next one's (23, 24 or 25 hours apart).
  const span = useMemo(function () {
    if (!local || !/^\d{4}-\d{2}-\d{2}$/.test(dayKey || "")) return [rise, set];
    const a = localDayStart(local, dayKey, rise), b = localDayStart(local, new Date(Date.parse(dayKey + "T00:00:00Z") + 864e5).toISOString().slice(0, 10), a + 864e5);
    return a <= rise && b >= set && b - a <= 26 * 3600e3 ? [a, b] : [rise, set];
  }, [dayKey, rise, set]); // eslint-disable-line react-hooks/exhaustive-deps -- local is a per-render closure over the forecast's zone; the day and its sunrise identify the window
  const from = span[0], to = span[1];
  const grid = useMemo(function () { return shadeGrid(lat, lng); }, [lat, lng]);
  const named = !!(pins && pins.length);
  const pts = named ? pins : [{ key: "pin", label: null, lat: lat, lng: lng }];
  const ptsKey = pts.map(function (p) { return p.key + ":" + p.lat + "," + p.lng; }).join("|");
  const snap = function (u) { return Math.max(from, Math.min(to, from + Math.round((u - from) / STEP) * STEP)); };
  const [t, setT] = useState(function () { return snap(at0); });
  const [seen, setSeen] = useState(false);
  const [terr, setTerr] = useState(null);
  const [tries, setTries] = useState(0);
  const [ready, setReady] = useState(false);
  const [mapFail, setMapFail] = useState(false);
  const [baseLayer, setBaseLayer] = useState("sat");
  const [steepOn, setSteepOn] = useState(!!steep);
  const boxRef = useRef(null), mapDiv = useRef(null), mapRef = useRef(null), tileRef = useRef(null), cvRef = useRef(null), imgRef = useRef(null), maskRef = useRef(null), rafRef = useRef(0), creditRef = useRef([]);

  useEffect(function () { setT(snap(at0)); }, [dayKey, from, to]); // eslint-disable-line react-hooks/exhaustive-deps -- snap is a per-render closure over from/to; reset the time only when the day or window changes, not when at0 drifts
  useEffect(function () {
    if (seen || !boxRef.current) return;
    if (typeof IntersectionObserver !== "function") { setSeen(true); return; }
    const io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { setSeen(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(boxRef.current);
    return function () { io.disconnect(); };
  }, [seen]);
  useEffect(function () {
    if (!seen) return;
    let live = true; setTerr(null);
    loadTerrain(grid).then(function (d) { if (live) setTerr({ data: d }); }, function () { if (live) setTerr({ error: true }); });
    return function () { live = false; };
  }, [seen, grid.key, tries]); // eslint-disable-line react-hooks/exhaustive-deps -- grid is memoized on lat/lng and identified by grid.key

  useEffect(function () {
    if (!seen) return;
    let cancelled = false;
    const init = function () {
      if (cancelled || !mapDiv.current || mapRef.current || !window.L) return;
      const L = window.L;
      const b = L.latLngBounds([grid.se.lat, grid.nw.lng], [grid.nw.lat, grid.se.lng]);
      const map = L.map(mapDiv.current, { attributionControl: false, zoomControl: false, minZoom: 13, maxBounds: b.pad(0.05), maxBoundsViscosity: 0.8 }).setView([lat, lng], named ? 14 : 15);
      L.control.zoom({ position: "topright" }).addTo(map);
      applyBaseLayer(map, tileRef, baseLayer);
      const cv = document.createElement("canvas"); cv.width = grid.W; cv.height = grid.H; cvRef.current = cv; imgRef.current = null;
      // An ImageOverlay whose "image" is our canvas, so Leaflet places, scales and animates it like
      // any picture laid over the map, and redrawing it costs no PNG encode.
      const Ov = L.ImageOverlay.extend({ _initImage: function () { this._image = cv; L.DomUtil.addClass(cv, "leaflet-image-layer"); if (this._zoomAnimated) L.DomUtil.addClass(cv, "leaflet-zoom-animated"); cv.style.pointerEvents = "none"; } });
      new Ov("", b, { interactive: false }).addTo(map);
      pts.forEach(function (p) {
        const mk = L.circleMarker([p.lat, p.lng], { radius: named ? 6 : 7, color: "#ffffff", weight: 3, fillColor: C.blue, fillOpacity: 1, interactive: false }).addTo(map);
        if (p.label) mk.bindTooltip(tipText(p.label), { permanent: true, direction: "top", offset: [0, -7] });
      });
      if (named && pts.length > 1) { try { map.fitBounds(L.latLngBounds(pts.map(function (p) { return [p.lat, p.lng]; })).pad(0.35), { maxZoom: 15 }); } catch (e) {} }
      mapRef.current = map; creditRef.current = [];
      setReady(true);
      setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 150);
    };
    loadLeaflet(init, function () { setMapFail(true); });
    const ft = setTimeout(function () { if (!cancelled && !mapRef.current) setMapFail(true); }, 9000);
    return function () {
      cancelled = true; clearTimeout(ft); cancelAnimationFrame(rafRef.current);
      if (mapRef.current) { try { mapRef.current.remove(); } catch (e) {} }
      mapRef.current = null; tileRef.current = null; cvRef.current = null; setReady(false);
    };
  }, [seen, grid.key, ptsKey]); // eslint-disable-line react-hooks/exhaustive-deps -- build the map once per terrain block and pin set (grid.key, ptsKey); baseLayer has its own effect and a rebuild would reset zoom
  useEffect(function () { if (mapRef.current) applyBaseLayer(mapRef.current, tileRef, baseLayer); }, [baseLayer]);

  // The credit a terrain licence requires, beside the map layer's own (lib/terrainShade.js).
  useEffect(function () {
    const map = mapRef.current, ctl = map && map.__cmCredit;
    if (!ctl) return;
    creditRef.current.forEach(function (c) { ctl.removeAttribution(c); });
    creditRef.current = terr && terr.data ? terr.data.credits.map(function (c) { return "Terrain: " + c; }) : [];
    creditRef.current.forEach(function (c) { ctl.addAttribution(c); });
  }, [ready, terr]);

  const steepPx = useMemo(function () { return steep && terr && terr.data ? steepMask(terr.data.E, grid.W, grid.H, grid.pxM) : null; }, [steep, terr, grid.key]); // eslint-disable-line react-hooks/exhaustive-deps -- grid is memoized on lat/lng and identified by grid.key
  useEffect(function () {
    if (!ready || !terr || !terr.data || !cvRef.current) return;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(function () {
      const cv = cvRef.current; if (!cv) return;
      const sp = sunPosition(lat, lng, t), d = terr.data;
      maskRef.current = shadeMask(d.E, grid.W, grid.H, grid.pxM, sp.az, sp.alt, maskRef.current && maskRef.current.length === grid.W * grid.H ? maskRef.current : null);
      const ctx = cv.getContext("2d");
      const img = imgRef.current || (imgRef.current = ctx.createImageData(grid.W, grid.H));
      const u32 = new Uint32Array(img.data.buffer), m = maskRef.current, st = steepOn ? steepPx : null;
      for (let i = 0; i < m.length; i++) u32[i] = m[i] === 1 ? SHADE_RGBA : st && m[i] === 0 && st[i] ? STEEP_RGBA : 0;
      ctx.putImageData(img, 0, 0);
    });
  }, [ready, terr, t, grid.key, steepOn, steepPx]); // eslint-disable-line react-hooks/exhaustive-deps -- grid is memoized on lat/lng and identified by grid.key; lat/lng are the inputs of grid

  const d = terr && terr.data;
  const pxs = useMemo(function () { return pts.map(function (p) { const px = gridPx(grid, p.lat, p.lng); return px && p.top && d ? highestNear(d.E, grid.W, grid.H, px, Math.round(SUMMIT_SNAP_M / grid.pxM)) : px; }); }, [terr, grid.key, ptsKey]); // eslint-disable-line react-hooks/exhaustive-deps -- grid is memoized on lat/lng and identified by grid.key; pts is identified by ptsKey
  const spans = useMemo(function () { return d ? pts.map(function (p, k) { return pxs[k] ? pinSunSpans(d, grid, lat, lng, rise, set, 10, pxs[k]) : undefined; }) : null; }, [terr, grid.key, ptsKey, rise, set]); // eslint-disable-line react-hooks/exhaustive-deps -- grid is memoized on lat/lng and identified by grid.key; pts is identified by ptsKey
  const sun = sunPosition(lat, lng, t);
  const shAt = function (k) { return d && pxs[k] ? pointShaded(d.E, grid.W, grid.H, grid.pxM, pxs[k].c, pxs[k].r, sun.az, sun.alt, d.emax) : undefined; };
  const sunLine = sun.alt <= 0 ? "Sun below the horizon" : "Sun " + Math.round(sun.alt) + "° up in the " + DIR8[Math.round(sun.az / 45) % 8];
  const spanText = function (sp) {
    const hrs = sp.reduce(function (a, s) { return a + (s[1] - s[0]); }, 0) / 3600e3;
    return sp.map(function (s) { return clock(s[0]) + " – " + clock(s[1]); }).join(", ") + " (about " + (Math.round(hrs * 2) / 2) + " h)";
  };
  /* The line under the clock adds only what the badges beside the clock do not say: a pin with no height, or off
     the map. It used to repeat each pin's "in sun" / "in shade" (and "Sun below the horizon") right under the
     badge that already said it (#2334). */
  let pinLine = "", spanEl = null;
  if (!named) {
    const pinSh = shAt(0), sp0 = spans ? spans[0] : null;
    pinLine = pinSh === null ? " · no height on file at the pin" : "";
    if (sp0) spanEl = <div style={{ fontSize: 13, color: sp0.length ? C.yellow : C.textSub, lineHeight: 1.5, marginTop: 4 }}>{sp0.length ? "Sun reaches the pin " + spanText(sp0) : "The terrain keeps the pin in shade from sunrise to sunset"}</div>;
  } else {
    if (d && sun.alt > 0) pinLine = pts.map(function (p, k) { const s = shAt(k); return s === undefined ? " · " + p.label + " off the map" : s === null ? " · " + p.label + " unknown" : ""; }).join("");
    if (spans) spanEl = <div style={{ marginTop: 8 }}>{pts.map(function (p, k) {
      const sp = spans[k];
      const txt = sp === undefined ? "Too far from the climb for the terrain here" : sp === null ? "No height on file at this pin" : sp.length ? "Sun " + spanText(sp) : "In the terrain’s shade from sunrise to sunset";
      return <div key={p.key} style={{ display: "grid", gridTemplateColumns: "104px minmax(0,1fr)", gap: 12, padding: "8px 0", borderTop: "1px solid " + C.borderLight, fontSize: 13, lineHeight: 1.45 }}><span style={{ color: C.textMuted, fontSize: 12 }}>{p.label}</span><span style={{ color: sp && sp.length ? C.yellow : C.textSub }}>{txt}</span></div>;
    })}</div>;
  }
  /* The badges beside the clock. The slider's aria-valuetext says the time AND these, so a screen reader hears one
     short summary as it moves; an aria-live region around the clock and badges read them all again on every step. */
  const readouts = sun.alt <= 0 ? [{ key: "night", text: "Sun below the horizon", col: C.textSub, bg: C.surface }] : !d ? [] : (named ? pts : pts.slice(0, 1)).map(function (p, k) { const sh = shAt(k); if (sh === undefined || sh === null) return null; return { key: p.key || k, text: (named ? p.label + ": " : "") + (sh ? "In shade" : "In sun"), col: sh ? C.blue : C.yellow, bg: sh ? C.blueBg : C.amberBg }; }).filter(Boolean);
  const btn = { background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" };
  const sw = function (col) { return <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: col, marginRight: 4, verticalAlign: "-1px" }} />; };
  return <div ref={boxRef} data-shade-map="1">
    <div style={{ position: "relative", height: 260, borderRadius: 12, overflow: "hidden", border: "1px solid " + C.border, background: "#0e0d0b", isolation: "isolate" }}>
      {mapFail ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontSize: 13, color: C.amber, textAlign: "center", lineHeight: 1.5 }}>The map couldn’t load. The sun times below still come from the terrain.</div> : <div ref={mapDiv} style={{ position: "absolute", inset: 0 }} />}
      {ready ? <BaseLayerToggle baseLayer={baseLayer} setBaseLayer={setBaseLayer} C={C} /> : null}
      {seen && !terr ? <div aria-live="polite" style={{ position: "absolute", left: 10, bottom: 10, zIndex: 1000, background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "4px 8px", fontSize: 12, color: C.textSub }}>Loading the terrain…</div> : null}
    </div>
    {terr && terr.error ? <div style={{ marginTop: 12 }}><div style={{ fontSize: 13, color: C.amber, lineHeight: 1.5, marginBottom: 8 }}>{"Couldn’t load the terrain around this " + (place || "crag") + ", so no shade is drawn. This says nothing about sun or shade."}</div><button onClick={function () { setTries(tries + 1); }} style={btn}>Try again</button></div> : null}
    {steep ? <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 12px", marginTop: 8, fontSize: 12, color: C.textSub }}>
      <span>{sw("rgba(12,18,40,0.75)")}Shade</span>
      <button onClick={function () { setSteepOn(!steepOn); }} aria-pressed={steepOn} style={{ padding: "4px 8px", borderRadius: 8, border: "1px solid " + (steepOn ? C.orange : C.border), background: steepOn ? C.orangeBg : "transparent", color: steepOn ? C.orange : C.textSub, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{sw("rgba(240,136,62,0.85)")}{"Steep (" + STEEP_DEG + "°+) and in sun"}</button>
    </div> : null}
    <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px" }}>
      <span style={{ fontSize: 26, fontWeight: 800, color: C.text, letterSpacing: -0.3, lineHeight: 1.1 }}>{clock(t)}</span>
      {readouts.map(function (r) { return <span key={r.key} style={{ fontSize: 14, fontWeight: 800, color: r.col, background: r.bg, border: "1px solid " + r.col + "55", borderRadius: 8, padding: "3px 12px" }}>{r.text}</span>; })}
    </div>
    {sun.alt > 0 || pinLine ? <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5, marginTop: 3 }}>{(sun.alt > 0 ? sunLine : "") + (sun.alt > 0 ? pinLine : pinLine.replace(/^ · /, ""))}</div> : null}
    <div style={{ marginTop: 8 }}>
      <input type="range" min={from} max={to} step={STEP} value={t} onChange={function (e) { setT(+e.target.value); }} aria-label="Time of day for the shade" aria-valuetext={clock(t) + (readouts.length ? ", " + readouts.map(function (r) { return r.text; }).join(", ") : "")} style={{ width: "100%", accentColor: C.yellow, margin: 0 }} />
      {to > set || from < rise ? <div aria-hidden="true" data-shade-daybar="1" style={{ position: "relative", height: 6, margin: "4px 8px 0", borderRadius: 3, background: C.surface, border: "1px solid " + C.border, overflow: "hidden" }}><div style={{ position: "absolute", top: 0, bottom: 0, left: ((rise - from) / (to - from) * 100) + "%", width: ((set - rise) / (to - from) * 100) + "%", background: C.yellow }} /></div> : null}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 8px", fontSize: 11, color: C.textMuted, marginTop: 4 }}>{to > set || from < rise ? <span>{clock(from)}</span> : null}<span>{"Sunrise " + clock(rise)}</span><span>{"Sunset " + clock(set)}</span>{to > set || from < rise ? <span>{clock(to)}</span> : null}</div>
    </div>
    {spanEl}
  </div>;
}
