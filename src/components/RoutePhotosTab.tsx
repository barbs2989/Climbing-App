import { RSL as SL, C, photoAlt, onImgErr, FALLBACK_COVER } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable";
import MediaImg from "./MediaImg.tsx";
import ActionIcon from "./ActionIcon.tsx";
import PhotoSwiper from "./PhotoSwiper.tsx";
import { useState } from "react";
import type { PhotoLightboxPhoto, PhotoLightboxState } from "./RoutePhotoLightbox.tsx";

export interface RoutePhotosTabProps {
  /** Photos contributed to the route on their own (kind 'photo' rows); null while unread or failed. */
  dbPhotos?: ReadonlyArray<PhotoLightboxPhoto> | null;
  /** Present when the climber can draw topo lines; with `topoConsensus` it marks photos that carry one. */
  onAddTopo?: unknown;
  /** The contributions read failed. */
  photosUnavailable?: boolean;
  /** Photos added locally this session when signed out. */
  quickPhotos: ReadonlyArray<PhotoLightboxPhoto>;
  /** The trip reports read failed. */
  reportsUnavailable?: boolean;
  route: { id: string | number; name?: string | null; /** bouldering calls its line a PROBLEM (lib/discLabels climbNoun) */ discipline?: string | null; };
  /** Photos carried by trip reports. */
  routePhotos: ReadonlyArray<PhotoLightboxPhoto>;
  setPhotoLightbox: (v: PhotoLightboxState | null) => void;
  setQuickPhotoOpen: (v: boolean) => void;
  /** The topo line the climbers agree on for one photo key, if any. */
  topoConsensus?: ((photoKey: string) => { canonical?: unknown } | null | undefined) | null;
}

/* tab==="photos"? — the body of that branch of RouteDetail, lifted verbatim by extract-from-parent.mjs (branch mode) in PR60;
   every binding it read from RouteDetail is a prop of the same name.
   SWIPE is the default view since 2026-12-16 (owner, after the gallery mockup: "photos posted on routes or area pages need
   to show well enough and have a scrolling feature"): one photo the full width of the page, swiped through, with its
   caption and a rail of thumbnails under it. GRID is the old 3-across view, one tap away. Either way a tap opens the
   viewer with the WHOLE list, so the viewer swipes on through the rest. */
export default function RoutePhotosTab({dbPhotos,onAddTopo,photosUnavailable,quickPhotos,reportsUnavailable,route,routePhotos,setPhotoLightbox,setQuickPhotoOpen,topoConsensus}: RoutePhotosTabProps){
  const [mode,setMode]=useState<"swipe" | "grid">("swipe");
  const [at,setAt]=useState(0);
  /* Three sources, and the order is oldest-provenance first: photos carried by a trip report, then photos contributed to the route on their own (kind:'photo' rows, which arrive already saved), then anything added locally this session when signed out. */const shown=routePhotos.concat(dbPhotos||[]).concat(quickPhotos);
  const keyOf=function(ph: PhotoLightboxPhoto,pi: number){return route.id+"__photo__"+(ph.url||pi);};
  const open=function(pi: number){const list=shown.map(function(p,i){return {ph:p,key:keyOf(p,i)};});setPhotoLightbox({ph:shown[pi],key:keyOf(shown[pi],pi),list:list});};
  const idx=Math.min(at,Math.max(0,shown.length-1));const cur=shown[idx];
  const seg=function(on: boolean){return {minHeight:36,padding:"0 12px",borderRadius:8,border:"none",background:on?C.rowAlt:"transparent",color:on?C.text:C.textMuted,fontSize:12.5,fontWeight:700,cursor:"pointer"};};
  return <div style={{padding:"0 0 4px"}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><SL first>{"Photos"+(shown.length?" · "+shown.length:"")}</SL>{shown.length>1?<div role="group" aria-label="Photo layout" style={{display:"flex",background:C.surface,border:"1px solid "+C.border,borderRadius:10,padding:2,flexShrink:0}}><button onClick={function(){setMode("swipe");}} aria-pressed={mode==="swipe"} style={seg(mode==="swipe")}>{"Swipe"}</button><button onClick={function(){setMode("grid");}} aria-pressed={mode==="grid"} style={seg(mode==="grid")}>{"Grid"}</button></div>:null}</div><button onClick={function(){setQuickPhotoOpen(true);}} style={{width:"100%",padding:"9px",borderRadius:8,border:"1px dashed "+C.border,background:C.surface,color:C.blue,fontSize:12.5,fontWeight:700,cursor:"pointer",marginBottom:9}}>{"+ Add photo"}</button>{photosUnavailable&&(dbPhotos||[]).some(function(p){return p._saved;})?<div style={{fontSize:11.5,color:C.amber,lineHeight:1.45,marginBottom:8}}>{"No signal. Showing the photos you saved on this device. Any others need a connection."}</div>:null}{shown.length&&mode==="swipe"&&cur?<div>
    <PhotoSwiper items={shown} index={idx} onIndex={setAt} label={"Photos of "+(route.name||"this climb")} height={292} counter style={{borderRadius:12,overflow:"hidden",background:C.card}} render={function(ph,pi){const pTc=(onAddTopo&&topoConsensus)?topoConsensus(keyOf(ph,pi)):null;return <button onClick={function(){open(pi);}} aria-label={"Open photo "+(pi+1)+" of "+shown.length+": "+photoAlt(ph&&ph.alt,(ph&&ph.caption)||("Photo of "+route.name))} style={{display:"block",width:"100%",height:"100%",padding:0,border:"none",background:"#000",cursor:"zoom-in"}}><MediaImg loading={Math.abs(pi-idx)<=1?"eager":"lazy"} decoding="async" thumb={520} src={ph.url} alt="" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} onError={onImgErr(FALLBACK_COVER)}/>{pTc?<span aria-hidden="true" style={{position:"absolute",left:10,top:10,width:26,height:26,borderRadius:"50%",background:pTc.canonical?C.actionSolid:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center"}}><ActionIcon name="target" size={15} color="#fff"/></span>:null}</button>;}}/>
    {shown.length>1&&shown.length<=12?<div aria-hidden="true" style={{display:"flex",justifyContent:"center",gap:5,padding:"10px 0 2px"}}>{shown.map(function(_p,i){return <span key={i} style={{height:6,width:i===idx?18:6,borderRadius:3,background:i===idx?C.brand:C.borderHi}}/>;})}</div>:null}
    {cur.caption||cur.by?<div style={{padding:"8px 2px 10px"}}>{cur.caption?<div style={{fontSize:14,lineHeight:1.45,color:C.text,whiteSpace:"pre-wrap",overflowWrap:"anywhere",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{cur.caption}</div>:null}{cur.by?<div style={{fontSize:12.5,color:C.textMuted,marginTop:cur.caption?3:0}}>{"Photo by "+cur.by}</div>:null}</div>:<div style={{height:8}}/>}
    {shown.length>1?<div className="cm-hscroll" style={{display:"flex",gap:8,overflowX:"auto",overscrollBehaviorX:"contain",scrollbarWidth:"none",paddingBottom:4}}>{shown.map(function(ph,pi){const on=pi===idx;return <button key={pi} onClick={function(){setAt(pi);}} aria-label={"Show photo "+(pi+1)} aria-current={on?"true":undefined} style={{flex:"0 0 64px",width:64,height:64,padding:0,borderRadius:10,overflow:"hidden",border:"2px solid "+(on?C.brand:"transparent"),opacity:on?1:0.62,background:C.card,cursor:"pointer"}}><MediaImg loading="lazy" decoding="async" thumb={64} src={ph.url} alt="" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} onError={onImgErr(FALLBACK_COVER)}/></button>;})}</div>:null}
  </div>:shown.length?<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>{shown.map(function(ph,pi){const pKey=route.id+"__photo__"+(ph.url||pi);const pTc=(onAddTopo&&topoConsensus)?topoConsensus(pKey):null;return <div key={pi} {...clickable(function(){open(pi);})} style={{position:"relative",paddingBottom:"100%",borderRadius:9,overflow:"hidden",background:C.card,cursor:"pointer"}}><MediaImg loading="lazy" decoding="async" thumb={180} src={ph.url} alt={photoAlt(ph&&ph.alt,(ph&&ph.caption)||("Photo "+(pi+1)+" of "+route.name))} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}} onError={onImgErr(FALLBACK_COVER)}/>{pTc?<span title={pTc.canonical?"Has a topo line — draw and edit lines in the Overview tab's topo section":"No topo line yet. Lines are drawn in the Overview tab's topo section"} style={{position:"absolute",right:4,top:4,width:22,height:22,borderRadius:"50%",background:pTc.canonical?C.actionSolid:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center"}}><ActionIcon name="target" size={13} color="#fff"/></span>:null}{ph.by?<div style={{position:"absolute",left:0,right:0,bottom:0,padding:"12px 8px 4px",background:"linear-gradient(transparent,rgba(0,0,0,0.72))",fontSize:12,color:C.onSolid,fontWeight:600,overflowWrap:"anywhere"}}>{ph.by.split(" ")[0]}</div>:null}</div>;})}</div>:<div style={{textAlign:"center",padding:"24px 16px",color:C.textMuted,fontSize:13}}>{/* TWO queries feed `shown` and either failing makes it incomplete, so both gate this one sentence -- `routePhotos` comes from the merged `activity`, whose DB half is useRouteTripReports, and `dbPhotos` from the contributions read. Combining them is right HERE for that reason and nowhere else; every other flag in this app keys on ONE query. Found by the guard rather than by reading: check:outage measured this screen as CHANGED / says-empty=YES / says-broken=no on the first run that walked it. */}{(photosUnavailable||reportsUnavailable)?"Couldn’t load this route’s photos — try again in a moment.":"No photos yet — be the first to add one."}</div>}</div>;
}
