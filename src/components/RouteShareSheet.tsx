import type { Climber } from "../types/app.ts";
import PopupFrame from "./PopupFrame.tsx";
import { knotHead } from "../../lib/accents.js";
import { tx } from "../../lib/tapWords.js";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { createPortal } from "react-dom";
import { C, mtnOf, realProfileId, pubName, FALLBACK_AV, gradeLabel, printSheet, escHtml, routePlace, localYmd } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import CardHead from "./CardHead.tsx";
import { USE_DB } from "../../lib/supabase";
import Av from "./Av.tsx";
import ShareVia from "./ShareVia.tsx";
import { useState } from "react";
import { routeSheetHtml } from "../../lib/routeSheet.js";
import { useRouteTopos, useAreaWarnings, topoPhotoUrl } from "../../lib/db";
import { activeAreaWarnings } from "../../lib/areaWarnings.js";
import { climbPoint, countyAt } from "../../lib/rescueCounty.js";
import { climbNoun } from "../../lib/discLabels.js";
import { useWideScreen } from "../../lib/wideLayout.js";
import { withProtection } from "../../lib/grade";

/** A climber offered in the share list: a connection, or a seed climber. */
interface ShareSheetClimber extends Pick<Climber, "id" | "name" | "username" | "showName" | "avatar"> { _profile?: boolean }

/** A stored topo photo with its lines, as useRouteTopos reads it. */
interface SheetTopo { storage_path?: string | null; alt?: string | null; caption?: string | null; moderation?: string | null; topo_lines?: unknown[] | null }
/** An area warning, as area_warnings_at returns it. */
interface SheetWarning { kind: string; text: string; ends: string; area_name?: string | null }
/** The longest the PDF waits for its topo photos, warnings and county before it prints without them. */
const PDF_WAIT_MS=8000;
const within=<T,>(p: Promise<T>): Promise<T | null>=>Promise.race([p,new Promise<null>(function(res){setTimeout(function(){res(null);},PDF_WAIT_MS);})]).catch(function(){return null;});

export interface RouteShareSheetProps {
  /** Every report that feeds the conditions, shared or not (a private one is anonymous). */
  activity?: { date?: string | null }[] | null;
  /** The Plan tab's pace, pack, party and departure, so the sheet's times are the page's. */
  calc?: unknown;
  /** The climbers' reports could not be read. */
  reportsUnavailable?: boolean;
  /** The area breadcrumb past the root (desktop only); empty otherwise. */
  _crumbs: ReadonlyArray<{ name: string }>;
  /** The trimmed search text. */
  _shareQ: string;
  blocked?: ReadonlyArray<{ id?: string | number | null }> | null;
  connections?: ReadonlyArray<ShareSheetClimber> | null;
  mtn: { name: string };
  notify: (msg: string) => void;
  onShareRoute?: (route: RouteShareSheetProps["route"], to: ShareSheetClimber) => void;
  route: { id: string | number; name: string; mountainId?: string | null; grade?: string | null; /** bouldering calls its line a PROBLEM (lib/discLabels climbNoun) */ discipline?: string | null; };
  setShareOpen: (v: boolean) => void;
  setShareSearch: (v: string) => void;
  shareLink: string;
  /** The live profile search for the typed name. */
  shareRes?: { data?: ReadonlyArray<{ id: string | number; name?: string | null; username?: string | null; show_name?: boolean | null; showName?: boolean | null; avatar?: string | null }> | null; isLoading?: boolean; error?: unknown } | null;
  shareSearch: string;
  who?: string | number | null;
}

/* shareOpen?createPortal( — the body of that branch of RouteDetail, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from RouteDetail is a prop of the same name. Lifted verbatim from RouteDetail.jsx (PR60); only the types were added. */
export default function RouteShareSheet({activity,calc,reportsUnavailable,_crumbs,_shareQ,blocked,connections,mtn,notify,onShareRoute,route,setShareOpen,setShareSearch,shareLink,shareRes,shareSearch,who}: RouteShareSheetProps){
  /* Desktop website: no Save as PDF (owner, 2026-11-12: no route printing on desktop). Phones keep it. */
  const wide=useWideScreen();
  /* SAVE AS PDF PRINTS THE WHOLE PAGE (owner's note, 2026-12-24). The topo photos, the area's running warnings and the
     rescue county are read here, because the sheet is a plain function. The window opens INSIDE the tap and the reads
     are waited on after: a window opened after an await is a blocked pop-up. A read that fails is said on the page. */
  const topoQ=useRouteTopos(USE_DB&&!wide?route.id:null,route.mountainId||null);
  const warnQ=useAreaWarnings(USE_DB&&!wide&&route.mountainId?String(route.mountainId):null);
  const [pdfBusy,setPdfBusy]=useState(false);
  const savePdf=async function(){
    if(pdfBusy)return;
    let w: Window | null=null;
    try{w=window.open("","_blank");}catch{w=null;}
    if(!w){notify("Your browser blocked the print page — allow pop-ups for this site and try again");return;}
    try{w.document.write("<!doctype html><title>"+escHtml(route.name)+"</title><p style=\"font:15px sans-serif;padding:24px\">Putting "+escHtml(route.name)+" on a page…</p>");}catch{/* the sheet below rewrites the page either way */}
    setPdfBusy(true);
    try{
      const pt=climbPoint(route,mtn);
      const [topos,warns,county]=await Promise.all([
        !USE_DB?[]:topoQ.data?topoQ.data as SheetTopo[]:within(topoQ.refetch().then(function(r){return (r.data as SheetTopo[] | undefined)||null;})),
        !USE_DB||!route.mountainId?[]:warnQ.data?warnQ.data as SheetWarning[]:within(warnQ.refetch().then(function(r){return (r.data as SheetWarning[] | undefined)||null;})),
        pt[0]==null||pt[1]==null?null:within(countyAt(pt[0],pt[1])),
      ]);
      printSheet(route.name,routeSheetHtml(route,{place:routePlace(route)||mtn.name,crumbs:_crumbs.map(function(c){return c.name;}),area:mtn,calc,activity:activity as object[] | undefined,reportsFailed:!!reportsUnavailable,
        topos:(topos||[]).filter(function(t){return !t.moderation||t.moderation==="visible";}).map(function(t){return {url:topoPhotoUrl(t.storage_path),alt:t.alt,caption:t.caption,lines:t.topo_lines||[]};}),toposFailed:!topos,
        warnings:activeAreaWarnings(warns||[],localYmd()),warningsFailed:!warns,county}),notify,w);
    }catch(e){
      console.error("route sheet",e);
      try{w.close();}catch{/* already closed by the climber */}
      notify("Couldn't build the PDF. Try again");
    }finally{setPdfBusy(false);}
  };
  return createPortal(<PopupFrame C={C} kind="sheet" z={230} onClick={()=>setShareOpen(false)} role="dialog" aria-modal="true" aria-label={"Share this "+climbNoun(route)}><div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,borderRadius:"16px 16px 0 0",padding:"12px 16px 16px",maxHeight:"86vh",overflowY:"auto",overscrollBehavior:"contain",border:"1px solid "+C.border,borderBottom:"none",boxShadow:"0 -10px 44px rgba(0,0,0,0.55)"}}><div {...clickable(()=>setShareOpen(false))} title="Collapse" style={{width:42,height:5,borderRadius:3,background:C.border,margin:"0 auto 12px",cursor:"pointer"}}></div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}><div style={{color:C.text,fontSize:18,fontWeight:700,...knotHead(C.brand)}}>{"Share this "+climbNoun(route)}</div><button aria-label="Close share" onClick={()=>setShareOpen(false)} style={POP_CLOSE}>✕</button></div><div style={{fontSize:13,color:C.textSub,marginBottom:16}}>{route.name+" · "+withProtection(route.grade,route)+" · "+mtnOf(route)}</div><CardHead style={{marginBottom:8}}>Send to a friend in ClimbMatch</CardHead><div style={{fontSize:12,color:C.textMuted,margin:"-4px 0 8px",lineHeight:1.45}}>It arrives in their Messages as a chat from you, with a link that opens this climb.</div>{(function(){const q=shareSearch.trim().toLowerCase();const conn=(connections||[]);const pool=conn;let matches=q?pool.filter(function(c){return ((realProfileId(c.id)?pubName(c):c.name)||"").toLowerCase().indexOf(q)>=0;}):pool;const real=((shareRes&&shareRes.data)||[]).filter(function(p){return p&&p.id&&String(p.id)!==String(who)&&!(blocked||[]).some(function(b){return String(b&&b.id)===String(p.id);})&&!matches.some(function(c){return String(c.id)===String(p.id);});}).map(function(p){return {id:p.id,name:p.name||"",username:p.username||"",showName:!!(p.show_name||p.showName),avatar:p.avatar||FALLBACK_AV,_profile:true};});matches=matches.concat(real);return <div style={{marginBottom:16}}><input aria-label="Search climbers by name" value={shareSearch} onChange={function(e){setShareSearch(e.target.value);}} placeholder="Search climbers by name" style={{width:"100%",padding:"9px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,boxSizing:"border-box",outline:"none"}}/>{matches.length?<div style={{marginTop:8}}>{/* Eight rows, no box that scrolls inside the sheet (long-list audit, 2026-12-25): the search above finds anyone past them. */matches.slice(0,8).map(function(c){const fr=conn.some(function(f){return f.id===c.id;});return <div key={c.id} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0"}}><Av src={c.avatar} size={34}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{(c._profile||realProfileId(c.id))?pubName(c):c.name}</div><div style={{fontSize:12,color:C.textMuted}}>{c._profile?"Climber on ClimbMatch":realProfileId(c.id)?(fr?"Partner":"Climber on ClimbMatch"):(fr?"Partner":"Climber")}</div></div><button onClick={function(){if(onShareRoute)onShareRoute(route,c);setShareOpen(false);setShareSearch("");}} style={{flexShrink:0,padding:"8px 16px",borderRadius:8,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer"}}>Send</button></div>;})}{matches.length>8?<div style={{fontSize:12,color:C.textMuted,padding:"4px 0 8px"}}>{"and "+(matches.length-8)+" more: search by name above"}</div>:null}</div>:<div style={{fontSize:13,color:C.textSub,marginTop:12,lineHeight:1.5}}>{q?(shareRes&&shareRes.isLoading&&_shareQ.length>=2?"Searching…":shareRes&&shareRes.error?"Couldn’t search climbers right now — check your connection and try again.":("No climbers match “"+shareSearch+"”.")):"Add friends to send climbs straight into their Messages — or send it another way below."}</div>}</div>;})()}<CardHead style={{marginBottom:8}}>Send another way</CardHead><div style={{fontSize:12,color:C.textMuted,marginBottom:8,lineHeight:1.45}}>The link opens this climb for anyone, with or without an account.</div><ShareVia title={route.name} text={route.name+" ("+gradeLabel(route)+") · "+mtnOf(route)+"\n"+shareLink} link={shareLink} onToast={notify}/>{wide?null:<><button onClick={savePdf} aria-busy={pdfBusy} aria-label={"Save this "+climbNoun(route)+" as a PDF"} style={{width:"100%",marginTop:12,minHeight:44,padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer"}}>Save as PDF</button><div style={{fontSize:12,color:C.textMuted,marginTop:4,lineHeight:1.4}}>{"Everything on this page: the climb, the way in and down, gear, plan, safety and reports. "+tx("Opens in a new tab — close it, or tap ← Back to ClimbMatch on it, and you are back here.")}</div></>}</div></PopupFrame>,document.body);
}
