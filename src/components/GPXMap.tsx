import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, WP_COLORS, WP_STYLE, WpIcon, uDistMi, uElev, wpDivIcon, wpIconHtml, wpPlaced, wpType } from "../../ClimbMatchCore.jsx";
import { BaseLayerToggle, LocateButton, addTileCredit, useCreditLift, applyBaseLayer, baseTileLayer, fitZoomToLayer, layerSharpZoom, loadLeaflet, useFollowMe, useOverlays } from "../../lib/mapKit";
import { FULL_PAD, POP_CLOSE, POP_CLOSE_MEDIA } from "../../lib/popupChrome.js";
import { splitAtSummit, trackIsJustTheWaypoints } from "../../lib/track.js";
import { mapAnchor } from "../../lib/mapAnchor.js";
import { metresBetween } from "../../lib/geo.js";
import { knotHead } from "../../lib/accents.js";

const Route3DView = lazy(() => import("../../lib/Route3DView.jsx"));

/** A route waypoint as the route row stores it; placement is decided ONLY by core's `wpPlaced()`. */
export interface Waypoint {
  lat?: number | null;
  lng?: number | null;
  type?: string | null;
  name?: string | null;
  elevFt?: number | null;
  elev?: number | null;
  distMi?: number | null;
  anchorType?: string | null;
  note?: string | null;
}
/** A waypoint `wpPlaced()` accepted: it has a coordinate. */
export interface PlacedWaypoint extends Waypoint { lat: number; lng: number }
export interface Coord { lat?: number | null; lng?: number | null; name?: string | null; parking?: boolean }
export interface BaseSpot { lat: number; lng: number; n: number; mine?: boolean; confirmed?: boolean }
export interface GPXMapProps {
  /** The recorded track as [lat, lng, ...] samples; fewer than two draws no line. */
  pts?: ReadonlyArray<readonly number[]> | null;
  waypoints?: ReadonlyArray<Waypoint> | null;
  /** The peak or crag coordinate: the empty-state pin when there is no track and no waypoint. */
  peakCoord?: Coord | null;
  /** What that empty-state pin IS, as a WP_STYLE type: "Summit" on a peak, "Crag" anywhere else.
   *  A crag climb used to get the Summit glyph and an alpine climb looked like a bare crag dot. */
  emptyPinType?: string | null;
  /** What the two ends of the track are, as WP_STYLE types: "Trailhead" and the place the climb ends ("Summit" on a peak, "Crag" at a crag). */
  endpointLabels?: { startLabel: string; finishLabel: string } | null;
  /** The climb's discipline (catOf): the Crag pin draws its icon (sport, trad, bouldering, ice, mixed, aid; else the carabiner). */
  disc?: string | null;
  /** Tapping a waypoint row below the map: its index plus a nonce so the same row re-fires. */
  focusWp?: { i?: number | null; n?: number } | null;
  /** The trailhead the Directions button uses when it lives only in approach_logistics. */
  derivedTrailhead?: Coord | null;
  /** Where climbers checked in at the base (0188), clustered by the database (0363 route_base_spots). */
  baseSpots?: ReadonlyArray<BaseSpot> | null;
  /** Climbers' recorded tracks the reader picked from the CLIMBERS' TRACKS list, each in its own colour. */
  extraTracks?: ReadonlyArray<ExtraTrack> | null;
  /** The route's name, for the 3D view's header. */
  title?: string | null;
  /** The point the elevation profile is on, [lat, lng]: a dot that moves along the track as the climber scrubs it. */
  cursor?: readonly [number, number] | null;
}
/** One climber's recording drawn over the route: [lat, lng, ...] samples, its colour and its legend line. */
export interface ExtraTrack { id: string; color: string; label: string; pts: ReadonlyArray<ReadonlyArray<number | null>> }
interface WpStyle { color: string }
/** One pin handed to the 3D view: a typed waypoint, and the discipline its Crag icon draws. */
interface Pin3D { lat: number; lng: number; name?: string | null; type?: string | null; disc?: string | null }
/** One drawn pin: its position and the card every layer that draws it opens. */
interface Pin { ll: LeafletAny; html: string; chip: string }
// Named so it cannot collide with core's own `escHtml` when the guard stitch pastes this body into
// core; this one deliberately keeps GPXMap's original four-character set (no apostrophe).
const ESC_PIN: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escPinHtml = (t: unknown) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ESC_PIN[c]);

/**
 * The route page map: the recorded track (never a line through the waypoints), one pin per placed
 * waypoint with ONE shared popup card, the derived trailhead, the peak as empty state, and the base
 * check-ins drawn in their own layer. Leaflet arrives through `loadLeaflet` as `window.L`, untyped —
 * there are no Leaflet typings in this repo because it is CDN-loaded — so `L`, the map and its layers
 * are `any` here, declared once in `src/types/leaflet-global.d.ts`. The body is core's, moved by
 * script; only types and narrowing (`track`, `pk`, `placed`) were added.
 */
export default function GPXMap({pts,waypoints,peakCoord,emptyPinType,endpointLabels,disc,focusWp,derivedTrailhead,baseSpots,extraTracks,title,cursor}: GPXMapProps) {
  /* The ONE placement test, as a type predicate over core's wpPlaced() — every other test below goes
     through it (check:waypoint-placement scopes to this body and requires exactly that). */
  const placed = (w: Waypoint | null | undefined): w is PlacedWaypoint => wpPlaced(w);
  const styles: Record<string, WpStyle> = WP_STYLE;
  const colors: Record<string, string> = WP_COLORS;
  /* THE LINE IS A RECORDED TRACK OR NOTHING (owner, 2026-10-25): never a line built from, or
     reshaped by, the waypoints, which are often off. A stored "track" that is only the route's own
     pins joined up is not drawn (dbRouteToCamel already drops it; this covers every other caller),
     and with no track the map shows the pins alone. */
  const track = pts && pts.length >= 2 && !trackIsJustTheWaypoints(pts, waypoints) ? pts : null;
  /* ASCENT AND DESCENT (owner, 2026-10-25): split at the summit pin, the way up a wide blue line and
     the way down a thin orange one drawn over it, so the two differ in width as well as colour. Where
     the descent is the ascent reversed the orange runs down the middle of the blue, which is what
     "down the same way" looks like. Not dashed: a dashed line on this map meant a line built from the
     pins, and check:track-caveat keeps it out. A recording that ends at the summit has no way down,
     and the legend says so. */
  const legs: { ascent: number[][]; descent: number[][] | null } | null = track ? splitAtSummit(track, waypoints) : null;
  const pk = peakCoord && peakCoord.lat != null && peakCoord.lng != null ? peakCoord : null;
  const mapDiv=useRef<HTMLDivElement | null>(null),mapRef=useRef<LeafletAny>(null),tileRef=useRef<LeafletAny>(null);
  /* Keyed by the waypoint's index in the ORIGINAL `waypoints` array — the same index the
     list below the map renders — so tapping a row can open that row's own pin. Pins with no
     coordinate are never added here, and the list is what tells the climber so; a row that
     silently did nothing was indistinguishable from a broken map. */
  const markersRef=useRef<Record<number, Pin>>({}),openPinsRef=useRef<((p: Pin, z?: number) => void) | null>(null);
  const [ready,setReady]=useState(false),[mapFail,setMapFail]=useState(false),[locatedOnce,setLocatedOnce]=useState(false),[fullscreen,setFullscreen]=useState(false);const boundsRef=useRef<LeafletAny>(null);
  /* Counts map builds. `ready` turns true once and stays true, so a layer drawn AFTER the build (the
     base check-ins below) needs this to know a rebuild — fullscreen, a new route — wiped it. */
  const [mapGen,setMapGen]=useState(0);
  const [baseLayer,setBaseLayer]=useState<string>("sat");const [view3d,setView3d]=useState(false);
  const wc=colors;
  /* BOTH ENDS OF A TRACK ARE WAYPOINT TYPES (owner, 2026-12-16). Every non-alpine route used to label them "Start" and
     "Finish": plain dots with no icon, the Finish in Hazard red, so a crag climb's own crag read as a danger. Now the
     start is the Trailhead (at a crag, its parking) and the finish is where the climb is: the Summit on a peak, the Crag
     otherwise, the same type the empty map draws. */
  const ep=endpointLabels||{startLabel:"Trailhead",finishLabel:emptyPinType&&styles[emptyPinType]?emptyPinType:"Summit"};
  const hasPts=!!track;
  const wpPts=(waypoints||[]).filter(placed);
  /* Counted by PLACED pins: a route whose every waypoint lacks a coordinate drew nothing at all. */
  const hasPeak=!hasPts&&!wpPts.length&&!!pk;
  /* THE EMPTY MAP FOLLOWS THE DISCIPLINE (owner, 2026-11-18: Golden Horn's Northeast Arete "looks
     like a sport or bouldering route"). With no track and no pin of its own a route drew ONE dot,
     the same on a 5.8 alpine arete as on a boulder. Now that pin is the place it is -- a Summit on a
     peak, the Crag otherwise -- with a legend, and on a peak the trailhead the route records in its
     approach logistics is drawn beside it, so the map reads trailhead-to-summit like every other
     alpine map. A crag draws its PARKING beside it the same way (owner, 2026-12-16: "for all types the
     parking lot, trailhead, crag location or summit"). */
  const emptyType=emptyPinType&&styles[emptyPinType]?emptyPinType:"Summit";
  /* Whether each end of the track gets its own pin: only when no placed waypoint sits on it and no NAMED waypoint
     already says what that end is (see the note where they are drawn). Worked out here so the legend lists exactly the
     pins the map draws. */
  const nearWp=(pt: readonly number[])=>(waypoints||[]).some(w=>placed(w)&&Math.hypot(pt[0]-w.lat,pt[1]-w.lng)<0.0015);
  const hasWpType=(...ts: string[])=>(waypoints||[]).some(w=>placed(w)&&ts.indexOf(wpType(w))>=0);
  const emptyTh=hasPeak&&derivedTrailhead&&derivedTrailhead.lat!=null&&derivedTrailhead.lng!=null?derivedTrailhead as {lat:number;lng:number;name?:string|null;parking?:boolean}:null;
  /* EVERY MAP SHOWS WHERE THE CLIMB IS (owner, 2026-12-16): the summit on a peak, the crag otherwise.
     With a track or pins of its own a route drew the peak's coordinate nowhere, so a map of a
     trailhead and a junction or two had no summit on it, and a crag map with one Water pin had no
     crag. When no placed pin is already that place, the area's own coordinate is drawn, as the same
     pin its type always is (one look per type, wpDivIcon); its popup says where the point came from. */
  /* WHETHER it is drawn is lib/mapAnchor.js: never on top of a pin already drawn, never a Crag beside the
     route's own Summit, and only when near enough to be this route's (measured; see there). Memoised: the
     map re-renders on every scrub of the profile, and the test walks the whole track. */
  const anchorPt=useMemo(()=>{if(hasPeak||!pk||!(hasPts||wpPts.length>0))return null;const th=derivedTrailhead&&derivedTrailhead.lat!=null&&derivedTrailhead.lng!=null?{lat:Number(derivedTrailhead.lat),lng:Number(derivedTrailhead.lng)}:null;
    return mapAnchor({type:emptyType==="Summit"?"Summit":"Crag",area:{lat:Number(pk.lat),lng:Number(pk.lng)},pins:wpPts.map(w=>({lat:w.lat,lng:w.lng,type:wpType(w)})),track,trailhead:th}).draw?pk as {lat:number;lng:number;name?:string|null}:null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the inputs by value: wpPts is a fresh filter of `waypoints` each render, and pk/derivedTrailhead are rebuilt by the parent each render
  },[hasPeak,pk&&pk.lat,pk&&pk.lng,emptyType,track,waypoints,derivedTrailhead&&derivedTrailhead.lat,derivedTrailhead&&derivedTrailhead.lng]);
  const startPin=!!track&&!nearWp(track[0])&&!hasWpType(ep.startLabel);
  /* Where the area's own point is drawn (anchorPt) it IS the summit or crag, so the track's end gets no second pin of
     the same type. And the end wears the Summit icon only where it IS the summit: a recording that ends within 300 m
     of the peak. The Ptarmigan Traverse ends at a road and drew a summit there (2026-12-16 walk); anywhere else the
     end is where the recording stops, and the line shows that without a pin. */
  const trackEnd=track?track[track.length-1]:null;
  const endAtSummit=!!trackEnd&&!!pk&&metresBetween([Number(trackEnd[0]),Number(trackEnd[1])],[Number(pk.lat),Number(pk.lng)])<=300;
  const finishPin=!!trackEnd&&!anchorPt&&(ep.finishLabel!=="Summit"||endAtSummit)&&!nearWp(trackEnd)&&!hasWpType("Summit","Topout",ep.finishLabel);
  /* The point the Snow layer lists satellite passes for: the peak, else the track's start, else the first placed pin. */
  const snowAt=(()=>{if(pk)return {lat:pk.lat,lng:pk.lng};if(track)return {lat:track[0][0],lng:track[0][1]};const w=(waypoints||[]).find(placed);return w?{lat:w.lat,lng:w.lng}:null;})();
  /* The derived trailhead is part of the signature: the effect is what draws it, and without it in
     here a route whose only change is that coordinate would keep the previous route's map. */
  const dtSig=derivedTrailhead&&derivedTrailhead.lat!=null?("t"+derivedTrailhead.lat+","+derivedTrailhead.lng):"";
  const sig=(track?(track.length+":"+track[0][0]+","+track[0][1]):((waypoints&&waypoints.length)?("w"+waypoints.length):(hasPeak&&pk?("p"+emptyType+pk.lat+","+pk.lng):"none")))+dtSig+"|"+(disc||"")+(anchorPt?("a"+emptyType+anchorPt.lat+","+anchorPt.lng):"")+"|"+wpPts.map(w=>w.lat+","+w.lng+wpType(w)).join(";");
  /* The view the climber had, carried through full screen (which rebuilds the map): zoomed in on a junction, ⤢ threw them back out to the whole route. Kept only when they had moved it, and only for the same route. */
  const keepRef=useRef<{sig:string,lat:number,lng:number,zoom:number}|null>(null),fitRef=useRef<{lat:number,lng:number,zoom:number}|null>(null),keptRef=useRef(false);
  useEffect(()=>{let cancelled=false;const init=()=>{if(cancelled||!mapDiv.current||mapRef.current||!window.L)return;const L: LeafletAny=window.L;const map=L.map(mapDiv.current,{attributionControl:false});if(map.zoomControl)map.zoomControl.getContainer().style.marginTop="46px";addTileCredit(map,L);tileRef.current=baseTileLayer(L,baseLayer).addTo(map);let b: LeafletAny=null;
    /* ONE POPUP FOR EVERY PIN, and it lists every pin within a fingertip of the one tapped.
       Each pin used to carry its own popup AND a tooltip — on two layers, the icon and a hit
       circle under it — and Leaflet opens a bound tooltip on CLICK as well as hover, so a tap
       put two boxes on screen saying the same thing. Worse, pins are 20px icons and the map
       opens fitted to the whole route, so two real places close together were drawn on top of
       each other: Forbidden Peak's West Ridge opens with its notch 6px from the summit, the
       notch covered it, and tapping the summit opened the notch. The summit could not be
       reached at all. Measured 2026-10-01 (`scripts/oneoff/audit-overlapping-map-pins.mjs`):
       458 of 1,069 routes with pins open with two of them overlapping, 358 with one more than
       half covered. So a tap gathers every pin drawn within PIN_TAP_PX of the tapped one AT THE
       CURRENT ZOOM and shows them in one card, tapped pin first: every pin is reachable at every
       zoom, and nothing moves a coordinate that is correct. The autopan padding keeps the card
       clear of the layer buttons along the top and the Me button along the bottom, which it
       used to open underneath.
       ONE WAYPOINT PER CARD (owner, 2026-10-23: "2 boxes pull up and are overlapping"). The card
       for a crowded tap used to STACK every nearby pin's full card under a "N waypoints here"
       line, which read as two boxes on top of each other, and in the 300px inline map it ran
       past the bottom edge under the Me button. Now the card shows the tapped pin only, and the
       other pins under the finger are an "Also here" row of buttons that swap the SAME card to
       that pin (and move its tip there) — Gaia GPS's pick-from-what-you-tapped list and
       Mapbox/Google's one-place card, in one box. The height cap is fitted to the map so the
       card never outgrows it. */
    const PIN_TAP_PX=22,pins: Pin[]=[];
    const pinPopup=L.popup({minWidth:150,maxWidth:260,maxHeight:280,autoPanPaddingTopLeft:[12,58],autoPanPaddingBottomRight:[12,52]});
    const pinCard=(p: Pin,near: Pin[]): HTMLElement=>{const el: HTMLElement=L.DomUtil.create("div");L.DomEvent.disableClickPropagation(el);el.innerHTML=p.html;const others=near.filter(q=>q!==p);
      if(others.length){const box: HTMLElement=L.DomUtil.create("div","",el);box.style.cssText="border-top:1px solid rgba(127,127,127,0.35);margin-top:8px;padding-top:7px";box.innerHTML='<div style="font-size:12px;opacity:0.75;margin-bottom:5px">Also here</div>';
        others.forEach(q=>{const bt: HTMLButtonElement=L.DomUtil.create("button","",box);bt.type="button";bt.innerHTML=q.chip;bt.style.cssText="display:inline-flex;align-items:center;gap:5px;min-height:32px;margin:0 6px 6px 0;padding:5px 10px;border-radius:999px;border:1px solid rgba(127,127,127,0.45);background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer";
          L.DomEvent.on(bt,"click",(e: Event)=>{L.DomEvent.stop(e);pinPopup.setLatLng(q.ll).setContent(pinCard(q,near));});});}
      return el;};
    const openPins=(p: Pin,z?: number)=>{const zz=z!=null?z:map.getZoom();const at=map.project(p.ll,zz);const near=[p,...pins.filter(q=>q!==p&&map.project(q.ll,zz).distanceTo(at)<PIN_TAP_PX)];
      pinPopup.options.maxHeight=Math.max(140,Math.min(280,map.getSize().y-120));
      pinPopup.setLatLng(p.ll).setContent(pinCard(p,near)).openOn(map);};
    /* `layers` are every Leaflet layer that draws this one pin; they all open the same card. */
    /* `chip` is the pin's button in a neighbour's "Also here" row: its legend glyph and its name. */
    const addPin=(layers: LeafletAny[],ll: LeafletAny,html: string,name: string,type: string): Pin=>{const st=styles[type];const chip=(st?wpIconHtml(type,13,wc[type]||st.color,disc):"")+'<span>'+escPinHtml(name)+'</span>';const p: Pin={ll:L.latLng(ll),html,chip};pins.push(p);layers.forEach(m=>m.on("click",()=>openPins(p)).addTo(map));return p;};
    /* What the trailhead card says about where its point comes from: the crag's own parking (areas.parking_*), or the route's approach logistics. */
    const thNote=(t: Coord)=>t.parking?"Where to park for this crag. It is the crag&#8217;s parking, shared by every climb here, rather than a waypoint of this climb":"Where the Directions button sends you. Recorded in this route&#8217;s approach logistics rather than as a waypoint";
    const pinHead=(name: string,type?: string)=>'<div style="font-weight:700;margin-bottom:2px">'+name+'</div>'+(type?'<div style="font-size:12px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;opacity:0.7">'+type+'</div>':"");
    openPinsRef.current=openPins;
    if(track){const ll=track.map(p=>[p[0],p[1]]);const line=L.polyline(legs?legs.ascent.map(p=>[p[0],p[1]]):ll,{color:C.blue,weight:legs?6:4,opacity:0.9}).addTo(map);b=line.getBounds();if(legs&&legs.descent)b=b.extend(L.polyline(legs.descent.map(p=>[p[0],p[1]]),{color:C.orange,weight:2.5,opacity:1}).addTo(map).getBounds());
    // An end-of-track pin is only worth drawing when no NAMED waypoint already says
    // what that end of the track is. The proximity test alone was not enough: Mount Olympus'
    // Blue Glacier standard route has a recorded track that stops ~0.9 km short of the
    // summit — well outside the 0.0015° window — so the map drew a "Finish" pin beside the
    // "Summit" pin and the mountain appeared to have two summits. A named waypoint is
    // strictly more informative than "Finish", and the gap between the line's end and the
    // pin shows that the track runs out before it.
    /* The track's two ends are drawn as the waypoint types they are (`ep`, above), through the same builder as every
       other pin, so they carry the legend's icon. startPin/finishPin are worked out with the render, so the legend
       below lists them only when they are drawn. */
    if(startPin)addPin([L.marker(ll[0],{icon:wpDivIcon(L,ep.startLabel,undefined,undefined,disc),keyboard:false})],ll[0],'<div style="font-size:13px;line-height:1.45">'+pinHead(ep.startLabel)+'<div style="font-size:12px;opacity:0.8;margin-top:3px">Where the recorded GPS track starts</div></div>',ep.startLabel,ep.startLabel);
    if(finishPin)addPin([L.marker(ll[ll.length-1],{icon:wpDivIcon(L,ep.finishLabel,undefined,undefined,disc),keyboard:false})],ll[ll.length-1],'<div style="font-size:13px;line-height:1.45">'+pinHead(ep.finishLabel)+'<div style="font-size:12px;opacity:0.8;margin-top:3px">Where the recorded GPS track ends</div></div>',ep.finishLabel,ep.finishLabel);
    // NO CONNECTOR from the track's end out to a Trailhead/Summit pin (owner, 2026-10-25): the line
    // is the recorded track and stops where the recording stops; a pin past its end stays a pin.
    }markersRef.current={};(waypoints||[]).forEach((wp,wi)=>{if(!placed(wp))return;
    // Waypoints carried a hover tooltip and nothing else, so on a phone — which is what this
    // app is built for — tapping one did nothing at all, on every route. A tooltip is a
    // pointer affordance; a popup is what opens on tap. The icon is also under a comfortable
    // touch target, so a transparent 14px circle sits underneath it purely to catch the tap.
    // Both open the ONE shared card (see openPins above) — no tooltip, which a tap opened too.
    const esc=escPinHtml;
    const bits=[];
    if(wp.elevFt!=null||wp.elev!=null)bits.push(uElev(wp.elevFt!=null?wp.elevFt:wp.elev));
    if(wp.distMi!=null)bits.push(uDistMi(wp.distMi)+" from start");
    const html='<div style="font-size:13px;line-height:1.45">'
      +pinHead(esc(wp.name||wp.type||"Waypoint"),wp.type?esc(wp.type):"")
      +(bits.length?'<div style="font-size:12px;opacity:0.8;margin-top:3px">'+esc(bits.join(" · "))+'</div>':"")
      +(wp.anchorType?'<div style="font-size:12px;margin-top:4px">'+esc(wp.anchorType)+'</div>':"")
      +(wp.note?'<div style="font-size:12px;margin-top:4px">'+esc(wp.note)+'</div>':"")
      +'</div>';
    const hit=L.circleMarker([wp.lat,wp.lng],{radius:14,stroke:false,fillOpacity:0,interactive:true,bubblingMouseEvents:false});
    const mk=L.marker([wp.lat,wp.lng],{icon:wpDivIcon(L,wpType(wp),undefined,undefined,disc),keyboard:false});
    markersRef.current[wi]=addPin([hit,mk],[wp.lat,wp.lng],html,String(wp.name||wp.type||"Waypoint"),wpType(wp));
    if(!b){b=L.latLngBounds([[wp.lat,wp.lng]]);}else{b.extend([wp.lat,wp.lng]);}});
    /* THE START POINT THE DIRECTIONS BUTTON USES, when it lives only in approach_logistics and so
       has no waypoint marker of its own. Drawn through `wpDivIcon` as the SAME Trailhead pin every
       other trailhead is (owner, 2026-12-16: it was hollow and dashed and "looks different than the
       other trailhead waypoints"; one look per type, check:wp-styles section 5). It is a stored
       coordinate, not a guess; that it is not one of the WAYPOINTS rows below is said in its popup.
       Gated on the map already having real content, so the 10 routes that draw NO map keep drawing
       none — there the button and the map do not contradict each other and there is nothing to fix.
       Extending `b` is safe for the same reason: where `b` is empty this never runs, so the
       `hasPeak` empty-state fallback below is untouched. */
    if((hasPts||wpPts.length>0)&&derivedTrailhead&&derivedTrailhead.lat!=null&&derivedTrailhead.lng!=null){
      const dt=derivedTrailhead,dll=[dt.lat,dt.lng];
      const dEsc=escPinHtml;
      const dHtml='<div style="font-size:13px;line-height:1.45">'
        +pinHead(dEsc(dt.name||"Trailhead"),"Trailhead")
        +'<div style="font-size:12px;opacity:0.8;margin-top:4px">'+thNote(dt)+', so it is not in the list below.</div></div>';
      addPin([L.marker(dll,{icon:wpDivIcon(L,"Trailhead",undefined,undefined,disc),keyboard:false})],dll,dHtml,String(dt.name||"Trailhead"),"Trailhead");
      if(!b){b=L.latLngBounds([dll]);}else{b.extend(dll);}
    }
    if(anchorPt){const all=[anchorPt.lat,anchorPt.lng];const aNote=emptyType==="Summit"?"The summit. This climb has no summit pin of its own, so the peak&#8217;s own point is shown.":"Where the crag is. This climb has no crag pin of its own, so the crag&#8217;s own point is shown.";
      addPin([L.marker(all,{icon:wpDivIcon(L,emptyType,undefined,undefined,disc),keyboard:false})],all,'<div style="font-size:13px;line-height:1.45">'+pinHead(escPinHtml(anchorPt.name||emptyType),emptyType)+'<div style="font-size:12px;opacity:0.8;margin-top:3px">'+aNote+'</div></div>',String(anchorPt.name||emptyType),emptyType);
      /* Always framed: mapAnchor() only lets through a point near enough to be this route's. */
      if(!b){b=L.latLngBounds([all]);}else{b.extend(all);}
    }
    if(b&&b.isValid()){map.fitBounds(b.pad(0.25),{maxZoom:layerSharpZoom(baseLayer)});}else if(hasPeak&&pk){const pll=[pk.lat,pk.lng];const pNote=emptyType==="Summit"?(emptyTh?"The summit. No approach waypoints are recorded for this climb yet.":"The summit. No trailhead or approach waypoints are recorded for this climb yet."):"Where the crag is. This climb's own start is not pinned yet.";
      addPin([L.marker(pll,{icon:wpDivIcon(L,emptyType,undefined,undefined,disc),keyboard:false})],pll,'<div style="font-size:13px;line-height:1.45">'+pinHead(escPinHtml(pk.name||emptyType),emptyType)+'<div style="font-size:12px;opacity:0.8;margin-top:3px">'+pNote+'</div></div>',String(pk.name||emptyType),emptyType);
      if(emptyTh){const tll=[emptyTh.lat,emptyTh.lng];addPin([L.marker(tll,{icon:wpDivIcon(L,"Trailhead",undefined,undefined,disc),keyboard:false})],tll,'<div style="font-size:13px;line-height:1.45">'+pinHead(escPinHtml(emptyTh.name||"Trailhead"),"Trailhead")+'<div style="font-size:12px;opacity:0.8;margin-top:4px">'+thNote(emptyTh)+'.</div></div>',String(emptyTh.name||"Trailhead"),"Trailhead");b=L.latLngBounds([pll,tll]);map.fitBounds(b.pad(0.25),{maxZoom:layerSharpZoom(baseLayer)});}
      else map.setView(pll,12);}else{map.setView([39.5,-98.5],4);}fitZoomToLayer(map,baseLayer);{const c=map.getCenter();fitRef.current={lat:c.lat,lng:c.lng,zoom:map.getZoom()};}
    const kept=keepRef.current;keptRef.current=!!kept&&kept.sig===sig;if(kept&&kept.sig===sig)map.setView([kept.lat,kept.lng],kept.zoom,{animate:false});boundsRef.current=b;mapRef.current=map;setReady(true);setMapGen(g=>g+1);setTimeout(()=>{try{map.invalidateSize();}catch{/* the map is already gone */}},150);};loadLeaflet(init,()=>setMapFail(true));const ft=setTimeout(()=>{if(!cancelled&&!mapRef.current)setMapFail(true);},9000);return ()=>{cancelled=true;clearTimeout(ft);if(mapRef.current){const m=mapRef.current,f=fitRef.current;try{const c=m.getCenter(),z=m.getZoom();const moved=!!f&&(z!==f.zoom||m.latLngToContainerPoint([f.lat,f.lng]).distanceTo(m.latLngToContainerPoint(c))>24);keepRef.current=moved?{sig,lat:c.lat,lng:c.lng,zoom:z}:null;}catch{/* never laid out */}try{m.remove();}catch{/* the map is already gone */}mapRef.current=null;tileRef.current=null;openPinsRef.current=null;}};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is rebuilt on `sig` (route identity incl. the derived trailhead) and `fullscreen` ONLY, by design: every other value is read at build time, and re-running on them would re-fit the view (see the comments above)
  },[sig,fullscreen]);
  /* The base layer is swapped IN PLACE rather than rebuilding the map (it used to sit in the deps above).
     The Snow layer's day stepper changes it once per tap, and a rebuild re-fitted the route every time. */
  useEffect(()=>{if(!mapRef.current)return;applyBaseLayer(mapRef.current,tileRef,baseLayer);},[baseLayer]);
  /* SLOPE (item 23) and RELIEF, off until asked for. The map itself is handed over, so the one full screen rebuilds gets them again. */
  const overlays=useOverlays(ready?mapRef.current:null);const keyOnRef=useRef(false);keyOnRef.current=overlays.slopeOn||overlays.reliefOn;
  /* The elevation profile's marker: its own effect, so a scrub moves one dot and never rebuilds the map.
     THE DOT STAYS IN SIGHT (owner, 2026-11-24: dragging the profile "works on some routes but not
     all"). It used to be added once where the track point was and nothing more, so it vanished
     wherever that point was not on screen: under the layer row or the Slope button (Denali's West
     Buttress opens with its summit there), under the Me button, under a pin (pins sit in a pane above
     the track's), or off the map entirely once the climber had zoomed or panned. Now it is drawn in a
     pane of its own above the pins, and the map pans just far enough to keep it inside the area the
     controls leave clear: the layer row, the Slope button and the zoom buttons along the top and left,
     the Me button and the tile credit along the bottom. A dot already in that area moves nothing. */
  /* How far a control along the foot must stand to clear the tile credit (Me does this itself): Reset view takes it
     too, and the dot's clear area below grows with it. */
  const lift=useCreditLift(()=>mapDiv.current,mapGen);const liftRef=useRef(lift);liftRef.current=lift;
  const cursorRef=useRef<LeafletAny>(null);const cLat=cursor?cursor[0]:null,cLng=cursor?cursor[1]:null;
  useEffect(()=>{const map=mapRef.current;if(!map||!window.L||cLat==null||cLng==null){if(cursorRef.current){try{cursorRef.current.remove();}catch{/* the map it sat on was rebuilt */}cursorRef.current=null;}return;}
    if(cursorRef.current&&cursorRef.current._map===map)cursorRef.current.setLatLng([cLat,cLng]);
    else{if(cursorRef.current){try{cursorRef.current.remove();}catch{/* the map it sat on was rebuilt */}}if(!map.getPane("cmCursor")){const pane=map.createPane("cmCursor");pane.style.zIndex="650";pane.style.pointerEvents="none";}cursorRef.current=window.L.circleMarker([cLat,cLng],{radius:7,color:"#ffffff",weight:2,fillColor:C.blue,fillOpacity:1,interactive:false,pane:"cmCursor"}).addTo(map);}
    /* Each figure is a control's edge plus the dot's 9px radius, measured on the 276x302 rail map: the
       layer row, the Slope button (its bottom edge 106px down) and the zoom buttons (112px) along the
       top; the Me button (its top edge 63px up over a one-line credit; 37px above `lift` when the credit wraps
       and lifts it), Reset view and the tile credit along the bottom, and the overlays' key (~56px) while one is on. */
    try{map.panInside([cLat,cLng],{paddingTopLeft:[12,122],paddingBottomRight:[12,Math.max(74,liftRef.current+48)+(keyOnRef.current?56:0)],animate:false});}catch{/* the map is mid-rebuild */}
  },[cLat,cLng,mapGen,ready]);
  const me=useFollowMe(mapRef,{C,zoom:16,onFix:(_f,first)=>{if(first)setLocatedOnce(true);}}),geoErr=me.err;
  useEffect(()=>{if(!mapRef.current)return;const t=setTimeout(()=>{try{mapRef.current.invalidateSize();}catch{/* the map is already gone */}},220);return ()=>clearTimeout(t);},[fullscreen]);
  /* Tapping a waypoint row below the map pans to that pin and opens its popup. `focusWp`
     carries a nonce as well as the index so that tapping the SAME row twice re-fires — an
     index alone is unchanged on the second tap and the effect would not run, which reads as
     the row having stopped working. `ready` is a dependency because a tap can land before
     Leaflet has finished loading, and the markers do not exist until it has. */
  useEffect(()=>{if(!focusWp||focusWp.i==null)return;const map=mapRef.current;if(!map)return;const p=markersRef.current[focusWp.i];if(!p||!openPinsRef.current)return;try{const z=Math.max(map.getZoom()||0,14);map.setView(p.ll,z,{animate:true});openPinsRef.current(p,z);}catch{/* the map is already gone */}},[focusWp,ready]);
  /* WHERE CLIMBERS CHECKED IN AT THE BASE (0188), drawn on the map they are looking at. The spots
     used to be a coordinate pair in a card elsewhere on the page, so a climber standing at the crag
     had to copy numbers into another app to see where the start was. A spot is a cluster of on-site
     GPS check-ins, so it is drawn as a Base pin with a RING — the ring says "climbers stood here",
     which a surveyed Base waypoint does not. Drawn in its own layer after the map is built, because
     check-ins arrive later than the route; it does not refit the view, except where the map had
     nothing but the peak/crag coordinate to show. Keyed on the spots' content, so a refetch that
     returns the same points redraws nothing. */
  const baseSig=(baseSpots||[]).map(function(b){return b.lat.toFixed(6)+","+b.lng.toFixed(6)+":"+b.n+(b.mine?"m":"")+(b.confirmed?"c":"");}).join("|");
  useEffect(()=>{const map=mapRef.current;if(!mapGen||!map||!window.L||!baseSig)return;const L: LeafletAny=window.L;const grp=L.layerGroup().addTo(map);
    (baseSpots||[]).forEach(function(b,i){const html='<div style="font-size:13px;line-height:1.45"><div style="font-weight:700;margin-bottom:2px">'+(b.confirmed?"Base of the climb":i===0?"Reported base":"Another reported base")+'</div><div style="font-size:12px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;opacity:0.7">'+(b.confirmed?"Confirmed by climbers":"Climber check-in · not confirmed yet")+'</div><div style="font-size:12px;opacity:0.8;margin-top:3px">Checked in on-site by '+b.n+' climber'+(b.n!==1?"s":"")+(b.mine?", including you":"")+'</div></div>';
      L.circleMarker([b.lat,b.lng],{radius:14,stroke:false,fillOpacity:0,interactive:true,bubblingMouseEvents:false}).addTo(grp).bindPopup(html);
      L.marker([b.lat,b.lng],{icon:wpDivIcon(L,"Base",i===0?24:20,true),keyboard:false,zIndexOffset:i===0?500:0}).addTo(grp).bindPopup(html);});
    if(!boundsRef.current&&hasPeak&&pk){try{const fb=L.latLngBounds([[pk.lat,pk.lng]]);(baseSpots||[]).forEach(function(b){fb.extend([b.lat,b.lng]);});map.fitBounds(fb.pad(0.4),{maxZoom:Math.min(17,layerSharpZoom(baseLayer))});}catch{/* the map is already gone */}}
    return ()=>{try{grp.remove();}catch{/* the map is already gone */}};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- redrawn when the map is rebuilt (`mapGen`) or the spots' CONTENT changes (`baseSig`), by design; a refetch returning the same points must redraw nothing
  },[mapGen,baseSig]);
  /* CLIMBERS' TRACKS the reader switched on, each in its colour over the route line, in their own layer
     so switching one off removes only it. Switching one ON fits the view to the route and every shown
     track, as Gaia GPS zooms to a track you open; switching the last one off leaves the view alone. */
  const xSig=(extraTracks||[]).map(t=>t.id+":"+t.color).join("|");
  useEffect(()=>{const map=mapRef.current;if(!mapGen||!map||!window.L||!xSig)return;const L: LeafletAny=window.L;const grp=L.layerGroup().addTo(map);let fb: LeafletAny=boundsRef.current&&boundsRef.current.isValid()?L.latLngBounds(boundsRef.current.getSouthWest(),boundsRef.current.getNorthEast()):null;
    (extraTracks||[]).forEach(t=>{const ll=t.pts.filter(p=>p[0]!=null&&p[1]!=null).map(p=>[p[0],p[1]]);if(ll.length<2)return;L.polyline(ll,{color:"#000",weight:6,opacity:0.35,interactive:false}).addTo(grp);const pl=L.polyline(ll,{color:t.color,weight:3.5,opacity:0.95}).addTo(grp);pl.bindTooltip(escPinHtml(t.label),{sticky:true});fb=fb?fb.extend(pl.getBounds()):pl.getBounds();});
    if(fb&&fb.isValid()&&!keptRef.current){try{map.fitBounds(fb.pad(0.15),{maxZoom:layerSharpZoom(baseLayer)});}catch{/* the map is already gone */}}
    keptRef.current=false;return ()=>{try{grp.remove();}catch{/* the map is already gone */}};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- redrawn when the map is rebuilt (`mapGen`) or the SET of shown tracks changes (`xSig`), by design
  },[mapGen,xSig]);
  /* Full screen takes focus, and Escape leaves it, as on every other map. */
  const dlgRef=useRef<HTMLDivElement | null>(null);useEffect(()=>{if(fullscreen){try{dlgRef.current?.focus({preventScroll:true});}catch{/* not focusable yet */}}},[fullscreen]);
  /* Counted by PLACED pins: waypoints with no coordinate, and nothing else to draw, opened a bare map of the country. */
  if(!hasPts&&!wpPts.length&&!hasPeak)return null;
  const resetView=()=>{const map=mapRef.current;if(!map)return;me.release();if(boundsRef.current&&boundsRef.current.isValid())map.fitBounds(boundsRef.current.pad(0.25),{maxZoom:layerSharpZoom(baseLayer)});else if(hasPeak&&pk)map.setView([pk.lat,pk.lng],12);else map.setView([39.5,-98.5],4);};
  const mapUI=<div ref={dlgRef} tabIndex={fullscreen?-1:undefined} onKeyDown={fullscreen?e=>{if(e.key==="Escape"&&!view3d){e.stopPropagation();setFullscreen(false);}}:undefined} style={fullscreen?{position:"fixed",inset:0,zIndex:9700,background:C.bg,padding:FULL_PAD,boxSizing:"border-box",outline:"none",display:"flex",flexDirection:"column"}:{position:"relative"}} role={fullscreen?"dialog":undefined} aria-modal={fullscreen?"true":undefined} aria-label={fullscreen?"Route map":undefined}>{fullscreen?<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><span style={{fontSize:14,fontWeight:700,color:C.text,...knotHead(C.brand)}}>Route map</span><button onClick={()=>setFullscreen(false)} aria-label="Close full-screen map" style={POP_CLOSE}>✕</button></div>:null}{/* isolation: the map's own levels (Leaflet's run to 1000) stay inside its box, so it scrolls UNDER the pinned tab row (level 6) and not over it. The other maps in a page do the same. */}<div style={{position:"relative",isolation:"isolate",flex:fullscreen?1:"none"}}><div ref={mapDiv} style={{height:fullscreen?"100%":300,borderRadius:8,border:`1px solid ${C.border}`,overflow:"hidden",background:"#0e0d0b"}}/>{!ready?<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",color:C.textMuted,fontSize:12,pointerEvents:"none",textAlign:"center",padding:16}}>{mapFail?"Map couldn’t load — see waypoints below.":"Loading map…"}</div>:null}<BaseLayerToggle baseLayer={baseLayer} setBaseLayer={setBaseLayer} C={C} snow snowAt={snowAt} overlays={overlays} keyBottom={locatedOnce?Math.max(26,lift)+42:26} on3d={()=>setView3d(true)}/>{fullscreen?null:<button onClick={()=>setFullscreen(true)} aria-label="Full screen" title="Full screen" style={{...POP_CLOSE_MEDIA,position:"absolute",top:10,right:10,zIndex:1000}}>⤢</button>}{/* 3D is the last button of the layer row (BaseLayerToggle's on3d), beside Satellite; until 2026-11-14 it sat alone bottom-centre. */}{locatedOnce?<button onClick={resetView} style={{position:"absolute",bottom:Math.max(26,lift),left:10,zIndex:1000,background:C.surface,color:C.text,border:"1px solid "+C.border,borderRadius:8,padding:"8px 12px",fontSize:12,fontWeight:700,cursor:"pointer",boxShadow:"0 2px 8px rgba(0,0,0,0.4)"}}>↺ Reset view</button>:null}{/* The map kit's one "Me" button, as every map draws it (lib/mapKit.jsx LocateButton). */}<LocateButton me={me} C={C}/></div>{geoErr?<div style={{fontSize:12,color:C.amber,marginTop:8}}>{geoErr}</div>:null}<div style={{padding:"8px 2px 0",display:"flex",gap:4,flexWrap:"wrap"}}>{legs?<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:12,padding:"3px 8px",borderRadius:999,background:C.surface,border:"1px solid "+C.border,whiteSpace:"nowrap"}}><span aria-hidden="true" style={{display:"inline-block",width:16,borderTop:"5px solid "+C.blue}}/><span style={{color:C.textSub}}>Ascent</span></span>:null}{legs?<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:12,padding:"3px 8px",borderRadius:999,background:C.surface,border:"1px solid "+C.border,whiteSpace:"nowrap"}}>{legs.descent?<span aria-hidden="true" style={{display:"inline-block",width:16,borderTop:"2px solid "+C.orange}}/>:null}<span style={{color:C.textSub}}>{legs.descent?"Descent":"Descent not recorded in this track"}</span></span>:null}{/* A legend describes THE MAP ABOVE IT, so it lists only the types this route actually uses. It used to print all of WP_STYLE unconditionally, which was already listing types the map did not draw; at 13 styled types that becomes a wall of pills that is mostly about other routes. Normalise before comparing — a raw "lake" must light the Water row. Only PLACED pins: a waypoint with no coordinate is not on the map, so its type is not either. */Object.keys(WP_STYLE).filter(function(k){return wpPts.some(function(w){return wpType(w)===k;})||(startPin&&k===ep.startLabel)||(finishPin&&k===ep.finishLabel);}).map(k=><span key={k} style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:12,padding:"3px 8px",borderRadius:999,background:C.surface,border:"1px solid "+C.border,whiteSpace:"nowrap"}}><WpIcon t={k} size={13} color={styles[k].color} disc={disc}/><span style={{color:C.textSub}}>{k}</span></span>)}{(hasPeak?(emptyTh?["Trailhead",emptyType]:[emptyType]):[...(derivedTrailhead&&derivedTrailhead.lat!=null&&derivedTrailhead.lng!=null&&(hasPts||wpPts.length>0)?["Trailhead"]:[]),...(anchorPt?[emptyType]:[])].filter(k=>!wpPts.some(w=>wpType(w)===k)&&!(startPin&&k===ep.startLabel)&&!(finishPin&&k===ep.finishLabel))).map(k=><span key={"empty-"+k} style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:12,padding:"3px 8px",borderRadius:999,background:C.surface,border:"1px solid "+C.border,whiteSpace:"nowrap"}}><WpIcon t={k} size={13} color={styles[k].color} disc={disc}/><span style={{color:C.textSub}}>{k}</span></span>)}</div></div>;
  /* The 3D view draws what this map draws: the recorded line, or the dashed sketch through the pins, the placed pins, the derived trailhead, and the climbers' tracks shown here. */
  const view3dEl=view3d?<Suspense fallback={null}><Route3DView line={track?track.map(p=>[p[0],p[1]]):null} waypoints={wpPts.map((w): Pin3D=>({lat:w.lat,lng:w.lng,name:w.name,type:w.type,disc})).concat(derivedTrailhead&&derivedTrailhead.lat!=null&&derivedTrailhead.lng!=null&&(hasPts||wpPts.length>0)?[{lat:derivedTrailhead.lat,lng:derivedTrailhead.lng,name:derivedTrailhead.name||"Trailhead",type:"Trailhead",disc}]:[]).concat(!hasPts&&!wpPts.length&&pk?[{lat:pk.lat as number,lng:pk.lng as number,name:pk.name||"Peak location",type:emptyType,disc}]:[]).concat(anchorPt?[{lat:anchorPt.lat,lng:anchorPt.lng,name:anchorPt.name||emptyType,type:emptyType,disc}]:[]).concat(emptyTh?[{lat:emptyTh.lat,lng:emptyTh.lng,name:emptyTh.name||"Trailhead",type:"Trailhead",disc}]:[])} tracks={(extraTracks||[]).map(t=>({id:t.id,color:t.color,label:t.label,pts:t.pts.map(p=>[p[0],p[1]])}))} title={title||undefined} onClose={()=>setView3d(false)}/></Suspense>:null;
  return <>{fullscreen?createPortal(mapUI,document.body):<div>{mapUI}</div>}{view3dEl}</>;
}
