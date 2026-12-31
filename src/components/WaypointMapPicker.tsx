import { tx } from "../../lib/tapWords.js";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, wpDivIcon, wpPlaced, wpType } from "../../ClimbMatchCore.jsx";
import { BaseLayerToggle, LocateButton, applyBaseLayer, layerSharpZoom, loadLeaflet, tipText, useFollowMe } from "../../lib/mapKit";
import { FULL_PAD, POP_CLOSE, POP_CLOSE_MEDIA } from "../../lib/popupChrome.js";
import type { Coord, Waypoint } from "./GPXMap.tsx";
import { knotHead } from "../../lib/accents.js";

export interface WaypointMapPickerProps {
  waypoints?: ReadonlyArray<Waypoint> | null;
  /** Which waypoint a tap places; its pin draws larger and blue. */
  activeIdx?: number | null;
  onPick?: (lat: number, lng: number) => void;
  /** The place's own coordinate: a pin of `peakType`, and the view when no waypoint has one yet. */
  peakCoord?: Coord | null;
  /** What that coordinate is, as a waypoint type: "Summit" (the default) or "Crag". */
  peakType?: "Summit" | "Crag";
  /** The caption over the map; the waypoint editor's "Tap the map to place Waypoint N" when absent. */
  tapHint?: string;
}

/** The waypoint editor's map: tap to place the active waypoint; existing pins, the peak ring, and the map kit's
 *  controls (owner, 2026-12-02: "one map kit everywhere"): the shared Street / Satellite / Topo row, the "Me" button,
 *  and a ⤢ that opens the same picker full screen, where a pin can be put down at the zoom it deserves. Leaflet is
 *  CDN-loaded (`loadLeaflet`), so the map may fail and say so. */
export default function WaypointMapPicker({waypoints,activeIdx,onPick,peakCoord,peakType="Summit",tapHint}: WaypointMapPickerProps){
  const mapDiv=useRef<HTMLDivElement | null>(null),mapRef=useRef<LeafletAny>(null),markersRef=useRef<LeafletAny[]>([]),tileRef=useRef<LeafletAny>(null);
  const dialogRef=useRef<HTMLDivElement | null>(null),expandBtn=useRef<HTMLButtonElement | null>(null);
  const [mapObj,setMapObj]=useState<LeafletAny>(null),[mapFail,setMapFail]=useState(false);
  const ready=!!mapObj;
  const [baseLayer,setBaseLayer]=useState("sat");
  const [fullscreen,setFullscreen]=useState(false);
  /* The view the climber had, carried across the rebuild into and out of full screen: a precise zoom on one ledge
     must not snap back to the whole route. */
  const viewRef=useRef<{lat:number,lng:number,zoom:number}|null>(null);
  const coop=typeof window!=="undefined"&&typeof window.matchMedia==="function"&&window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  const pickRef=useRef(onPick);pickRef.current=onPick;
  const me=useFollowMe(mapRef,{C,zoom:17});
  useEffect(function(){
    let cancelled=false;
    const init=function(){
      if(cancelled||!mapDiv.current||mapRef.current||!window.L)return;
      const L=window.L;
      /* ONE FINGER SCROLLS THE SHEET, TWO MOVE THE MAP, on a touch screen (owner note 2026-11-26: "Edit in a
         climb, sometimes get stuck when you were trying to scroll"). The map is a 190px band across the edit
         sheet, and a one-finger drag that landed on it panned the map instead of the form. Google Maps calls
         this "cooperative" gesture handling and uses it for every map inside a scrolling page; Mapbox has
         cooperativeGestures. A TAP still places the pin, and a mouse still drags. In FULL SCREEN there is no
         sheet under the finger to scroll, so one finger moves the map there. */
      const map=L.map(mapDiv.current,{attributionControl:false,dragging:!coop||fullscreen});
      applyBaseLayer(map,tileRef,baseLayer);
      const v=viewRef.current;
      const withCoords=(waypoints||[]).filter(function(w){return wpPlaced(w)&&w.lng!=null&&!isNaN(Number(w.lat))&&!isNaN(w.lng);});
      if(v){map.setView([v.lat,v.lng],v.zoom,{animate:false});}
      else if(withCoords.length){map.fitBounds(L.latLngBounds(withCoords.map(function(w){return [w.lat,w.lng];})).pad(0.35),{maxZoom:layerSharpZoom(baseLayer)});}
      else if(peakCoord&&peakCoord.lat!=null){map.setView([peakCoord.lat,peakCoord.lng],15);}
      else{map.setView([39.5,-98.5],4);}
      map.on("click",function(e: LeafletAny){pickRef.current?.(e.latlng.lat,e.latlng.lng);});
      /* A map that did build clears a failure an earlier, slower build (or its 9 s timer) recorded. */
      mapRef.current=map;setMapObj(map);setMapFail(false);
      setTimeout(function(){try{map.invalidateSize();}catch{/* the map is already gone */}},150);
    };
    loadLeaflet(init,function(){setMapFail(true);});
    const ft=setTimeout(function(){if(!cancelled&&!mapRef.current)setMapFail(true);},9000);
    return function(){cancelled=true;clearTimeout(ft);const m=mapRef.current;if(m){try{const c=m.getCenter();viewRef.current={lat:c.lat,lng:c.lng,zoom:m.getZoom()};}catch{/* never laid out */}try{m.remove();}catch{/* the map is already gone */}mapRef.current=null;tileRef.current=null;markersRef.current=[];}setMapObj(null);};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is built once per mode (inline, full screen), by design: the base layer, waypoints and peak are read at build time here and then kept current by the two effects below, which redraw the layer and the pins without rebuilding the map
  },[fullscreen]);
  useEffect(function(){if(!mapRef.current)return;applyBaseLayer(mapRef.current,tileRef,baseLayer);},[baseLayer]);
  useEffect(function(){
    if(!mapObj||!window.L)return;
    const L=window.L,map=mapObj;
    markersRef.current.forEach(function(m){try{map.removeLayer(m);}catch{/* the map is already gone */}});markersRef.current=[];
    if(peakCoord&&peakCoord.lat!=null){
      /* The place itself is the route map's own pin of that type (one look per type, wpDivIcon), not a bare dashed ring:
         a colour-only mark is what the legend cannot explain. Not interactive, so a tap on it still places the pin. */
      const pk=L.marker([peakCoord.lat,peakCoord.lng],{icon:wpDivIcon(L,peakType),keyboard:false,interactive:false});pk.addTo(map);markersRef.current.push(pk);
    }
    (waypoints||[]).forEach(function(w,i){
      if(!w||w.lat==null||w.lng==null||isNaN(w.lat)||isNaN(w.lng))return;
      const isActive=i===activeIdx;
      const mk=L.marker([w.lat,w.lng],{icon:wpDivIcon(L,wpType(w),isActive?28:20,isActive?C.blue:null),keyboard:false});
      mk.bindTooltip(tipText((w.type||"")+(w.name?": "+w.name:"")),{direction:"top"});mk.addTo(map);markersRef.current.push(mk);
    });
  },[mapObj,waypoints,activeIdx,peakCoord,peakType]);
  /* Full screen takes focus, so Escape and a screen reader start inside it; leaving hands it back to the ⤢. */
  useEffect(function(){if(fullscreen){try{dialogRef.current?.focus({preventScroll:true});}catch{/* not focusable yet */}}},[fullscreen]);
  const exitFullscreen=function(){setFullscreen(false);setTimeout(function(){try{expandBtn.current?.focus({preventScroll:true});}catch{/* the sheet moved on */}},0);};
  const hint=(tapHint||(tx("Tap the map to place Waypoint ")+((activeIdx!=null?activeIdx:0)+1)))+(coop&&!fullscreen?" · two fingers move the map":"");
  const box=<div style={fullscreen?{position:"relative",flex:"1 1 auto",display:"flex",flexDirection:"column",minHeight:0}:{position:"relative",isolation:"isolate"}}>
    <div ref={mapDiv} style={fullscreen?{flex:"1 1 auto",minHeight:160,borderRadius:8,border:"1px solid "+C.border,overflow:"hidden",background:"#0e0d0b",cursor:"crosshair"}:{height:190,borderRadius:8,border:"1px solid "+C.border,overflow:"hidden",background:"#0e0d0b",cursor:"crosshair"}}/>
    {!ready?<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",color:C.textMuted,fontSize:12,pointerEvents:"none",textAlign:"center",padding:16}}>{mapFail?"Map couldn't load — enter coordinates manually below.":"Loading map…"}</div>:null}
    {ready?<BaseLayerToggle baseLayer={baseLayer} setBaseLayer={setBaseLayer} C={C}/>:null}
    {ready&&!fullscreen?<button type="button" ref={expandBtn} onClick={function(){setFullscreen(true);}} aria-label="Full screen" title="Full screen" style={{...POP_CLOSE_MEDIA,position:"absolute",top:10,right:10,zIndex:1000}}>⤢</button>:null}
    {ready?<LocateButton me={me} C={C}/>:null}
  </div>;
  /* The caption is a line UNDER the map. Drawn over its foot it had no zIndex, so Leaflet's tile panes covered it and
     it was never seen; lifted above them, it would cover the satellite credit, which wraps to two lines on a phone. */
  const caption=ready?<div style={{fontSize:12,color:C.textSub,textAlign:"center",marginTop:4,lineHeight:1.4}}>{hint}</div>:null;
  const geoErr=me.err?<div style={{fontSize:12,color:me.asking?C.textSub:C.amber,marginTop:8}}>{me.err}</div>:null;
  if(fullscreen){
    /* Over the edit sheet it opens from (those sit at 100000), under the toast (Z_TOAST). */
    return createPortal(<div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Place the pin" onKeyDown={function(e){if(e.key==="Escape"){e.stopPropagation();exitFullscreen();}}} style={{position:"fixed",inset:0,zIndex:100001,background:C.bg,padding:FULL_PAD,display:"flex",flexDirection:"column",boxSizing:"border-box",overscrollBehavior:"contain",outline:"none"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:8}}>
        <span style={{fontSize:14,fontWeight:700,color:C.text,...knotHead(C.brand)}}>Place the pin</span>
        <button type="button" onClick={exitFullscreen} aria-label="Close full-screen map" style={POP_CLOSE}>✕</button>
      </div>
      {box}
      {caption}
      {geoErr}
    </div>,document.body);
  }
  return <div style={{marginBottom:12}}>{box}{caption}{geoErr}</div>;
}
