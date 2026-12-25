import LoadingRows from "./LoadingRows.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import type { CSSProperties } from "react";
import { C, uElev, useCuratedLists } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";
import { BTN_LINK } from "../../lib/buttonStyles.js";

/** One curated list as `useCuratedLists` builds it (the fields Home draws). */
export interface CuratedList {
  key: string;
  label: string;
  col: string;
  /** The list's ActionIcon name. */
  icon: string;
  quiver?: boolean;
  routes?: ListEntry[];
  doneBy?: (r: ListEntry) => boolean;
}
/** One climb or peak on a list. */
export interface ListEntry { id: string; name?: string; _sub?: string; ft?: number | null; _peak?: boolean }
/** d of t for one list, the same arithmetic the Logbook card draws. */
export interface ListProgress { d: number; t: number; pct: number; cpl: boolean; }
/** The slice of `useCuratedLists`' result this component reads. */
interface CuratedLists { rosters: "ready" | "loading" | "failed"; lists: CuratedList[]; listProgress: (L: CuratedList) => ListProgress; got: (id: string) => boolean; allDiscs: string[]; discsSent: string[]; }

export interface TrackedListsProps {
  /** The list keys the climber chose to follow, in the order picked. */
  keys?: string[] | null;
  logs?: unknown[] | null;
  routeById?: ((id: string) => unknown) | null;
  onOpenList: (key: string) => void;
  onChoose: () => void;
  /** The tracked-lists read failed and nothing is cached locally. */
  unavailable?: boolean;
}


/* CLIMBING LISTS on Home (headed "Climbing lists", not "Your lists": the climber’s OWN lists live under Objectives, and the Menu calls these Climbing lists): the curated lists a climber chose to follow (profile_tracked_lists, 0337), in the order picked,
   each with the progress the Logbook shows for it -- the same builder, useCuratedLists, so the two cannot disagree.
   Every list still counts every log; this only decides what Home shows. Nothing is drawn until the climber picks one,
   apart from a one-line way in; a key the app no longer draws is skipped. A row opens that list in Logbook > Challenges. */
/* MOCKUP ONLY (2026-12-25): ?look=a|b|c draws one of three proposed looks so each can be photographed. The approved one stays; this switch goes. */
const LOOK = typeof location !== "undefined" ? new URLSearchParams(location.search).get("look") : null;
const HD: CSSProperties = { margin: 0, fontFamily: FONT_DISPLAY, fontSize: TYPE.lg, lineHeight: 1.15, fontWeight: 600, color: C.text, textTransform: "uppercase", letterSpacing: 0.7 };
const LINK: CSSProperties = { ...BTN_LINK(C), fontSize: TYPE.md, minHeight: 44, fontFamily: "inherit" };
const RULE = "1px solid " + C.borderLight;
const ROW: CSSProperties = { width: "100%", display: "grid", gridTemplateColumns: "minmax(0,1fr) 84px 14px", alignItems: "center", columnGap: 12, minHeight: 56, padding: "12px 2px", background: "none", border: "none", borderBottom: RULE, borderRadius: 0, cursor: "pointer", color: C.text, textAlign: "left", fontFamily: "inherit" };
const NAME: CSSProperties = { display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.25, overflowWrap: "anywhere" };
const Bar = ({ pct, done, h = 3 }: { pct: number; done: boolean; h?: number }) => <span aria-hidden="true" style={{ display: "block", height: h, background: C.borderLight, borderRadius: 2, overflow: "hidden" }}><span style={{ display: "block", width: Math.max(pct, 2) + "%", height: "100%", background: done ? C.green : C.brand, borderRadius: 2 }}/></span>;
const Count = ({ p, big = 22 }: { p: ListProgress; big?: number }) => p.cpl
  ? <span style={{ fontSize: TYPE.md, fontWeight: 700, color: C.green, whiteSpace: "nowrap", textAlign: "right" }}>{"Complete"}</span>
  : <span style={{ whiteSpace: "nowrap", display: "flex", justifyContent: "flex-end", alignItems: "baseline", gap: 5 }}><span style={{ fontFamily: FONT_DISPLAY, fontSize: big, fontWeight: 700, lineHeight: 1, color: C.text }}>{p.d}</span><span style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, color: C.textMuted }}>{"/ " + p.t}</span></span>;

export default function TrackedLists({keys,logs,routeById,onOpenList,onChoose,unavailable}: TrackedListsProps){
  const {lists,listProgress,rosters,got,allDiscs,discsSent}: CuratedLists=useCuratedLists(logs||[],routeById);
  const hd: CSSProperties={fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,margin:"4px 2px 10px"};
  const shown=(keys||[]).map(k=>lists.find(L=>L.key===k)).filter((L): L is CuratedList => !!L);
  if(LOOK){
    const headRow=(edit: boolean)=><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:4}}><h2 style={HD}>{"Climbing lists"}</h2>{edit?<button onClick={onChoose} aria-label="Edit the climbing lists you follow" style={LINK}>{"Edit"}</button>:null}</div>;
    const fail="Couldn’t load the lists you follow. Your progress is safe: it comes from your logs.";
    if(unavailable)return <section style={{marginBottom:22}}>{headRow(false)}<div style={{fontSize:TYPE.md,color:C.amber,lineHeight:1.5}}>{fail}</div></section>;
    if(rosters!=="ready"&&(keys||[]).length)return <section style={{marginBottom:22}}>{headRow(false)}{rosters==="loading"?<LoadingRows C={C} label="Loading the lists you follow…"/>:<div style={{fontSize:TYPE.md,color:C.amber,lineHeight:1.5}}>{fail}</div>}</section>;
    if(!shown.length)return <section style={{marginBottom:22}}>{headRow(false)}<div style={{fontSize:TYPE.md,color:C.textSub,lineHeight:1.45,marginTop:4}}>{"Follow the Fifty Classics, the Bulgers or any list, and your progress shows here."}</div><button onClick={onChoose} style={{...LINK,display:"inline-flex",alignItems:"center",gap:6,marginTop:2}}>{"Choose a list"}<Chevron size={12} color={C.blue}/></button></section>;
    /* The next one not done, in the list's own order. */
    const nextOf=(L: CuratedList): string | null=>{if(L.quiver){const d=allDiscs.find(x=>discsSent.indexOf(x)<0);return d?d.charAt(0).toUpperCase()+d.slice(1):null;}const r=(L.routes||[]).find(x=>!(L.doneBy?L.doneBy(x):got(x.id)));if(!r||!r.name)return null;return r.name+(r._sub?" · "+r._sub.split(" · ")[0]:r.ft?" · "+uElev(r.ft):"");};
    const nextLine=(L: CuratedList,p: ListProgress)=>p.cpl?<span style={{display:"block",fontSize:TYPE.md,color:C.textSub,marginTop:8}}>{"Every one climbed."}</span>:(()=>{const n=nextOf(L);return n?<span style={{display:"block",fontSize:TYPE.md,color:C.textSub,marginTop:8,lineHeight:1.35}}><span style={{color:C.brand,fontWeight:700,fontSize:TYPE.xs,letterSpacing:0.8,textTransform:"uppercase",marginRight:7}}>{"Next"}</span>{n}</span>:null;})();
    const row=(L: CuratedList,withNext: boolean,slim=false)=>{const p=listProgress(L);return <button key={L.key} onClick={()=>onOpenList(L.key)} aria-label={L.label+": "+(p.cpl?"complete":p.d+" of "+p.t)} style={slim?{...ROW,minHeight:48,padding:"8px 2px"}:ROW}><span style={{minWidth:0}}><span style={NAME}>{L.label}</span>{slim?null:<span style={{display:"block",marginTop:8}}><Bar pct={p.pct} done={p.cpl}/></span>}{withNext?nextLine(L,p):null}</span><Count p={p} big={slim?18:22}/><span aria-hidden="true" style={{display:"flex"}}><Chevron size={14} color={C.textMuted}/></span></button>;};
    if(LOOK==="c"){
      /* The list nearest its end leads; a finished one never does. */
      const open=shown.filter(L=>!listProgress(L).cpl);const lead=open.slice().sort((x,y)=>listProgress(y).pct-listProgress(x).pct)[0]||null;const rest=shown.filter(L=>L!==lead);
      const lp=lead?listProgress(lead):null,ln=lead?nextOf(lead):null;
      return <section style={{marginBottom:22}}>{headRow(true)}<div style={{borderTop:RULE}}>
        {lead&&lp?<button onClick={()=>onOpenList(lead.key)} aria-label={lead.label+": "+lp.d+" of "+lp.t} style={{...ROW,gridTemplateColumns:"minmax(0,1fr) 14px",padding:"16px 2px 18px"}}><span style={{minWidth:0}}>
          <span style={{display:"block",fontSize:TYPE.xs,fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:C.brand,marginBottom:6}}>{"Closest to done"}</span>
          <span style={{display:"block",fontFamily:FONT_DISPLAY,fontSize:26,fontWeight:700,lineHeight:1.1,overflowWrap:"anywhere"}}>{lead.label}</span>
          <span style={{display:"flex",alignItems:"baseline",gap:8,marginTop:12}}><span style={{fontFamily:FONT_DISPLAY,fontSize:44,fontWeight:700,lineHeight:0.9,color:C.text}}>{lp.d}</span><span style={{fontFamily:FONT_MONO,fontSize:TYPE.md,color:C.textMuted}}>{"of "+lp.t}</span><span style={{marginLeft:"auto",fontSize:TYPE.md,fontWeight:700,color:C.brand}}>{(lp.t-lp.d)+" to go"}</span></span>
          <span style={{display:"block",marginTop:10}}><Bar pct={lp.pct} done={false} h={4}/></span>
          {ln?<span style={{display:"block",fontSize:TYPE.md,color:C.textSub,marginTop:10,lineHeight:1.35}}><span style={{color:C.brand,fontWeight:700,fontSize:TYPE.xs,letterSpacing:0.8,textTransform:"uppercase",marginRight:7}}>{"Next"}</span>{ln}</span>:null}
        </span><span aria-hidden="true" style={{display:"flex"}}><Chevron size={14} color={C.textMuted}/></span></button>:null}
        {rest.map(L=>row(L,false,true))}</div></section>;
    }
    return <section style={{marginBottom:22}}>{headRow(true)}<div style={{borderTop:RULE}}>{shown.map(L=>row(L,LOOK==="b"))}</div></section>;
  }
  if(unavailable)return <div style={{marginBottom:14}}><div style={hd}>{"Climbing lists"}</div><div style={{fontSize:12.5,color:C.textMuted,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px"}}>{"Couldn’t load the lists you follow. Your progress is safe — it comes from your logs."}</div></div>;
  if(rosters!=="ready"&&(keys||[]).length)return <div style={{marginBottom:14}}><div style={hd}>{"Climbing lists"}</div>{rosters==="loading"?<LoadingRows C={C} label="Loading the lists you follow…"/>:<div style={{fontSize:12.5,color:C.amber,lineHeight:1.5}}>{"Couldn’t load the lists you follow. Your progress is safe — it comes from your logs."}</div>}</div>;
  if(!shown.length)return <button onClick={onChoose} style={{width:"100%",display:"flex",alignItems:"center",gap:12,marginBottom:14,padding:"12px 13px",borderRadius:8,border:"1px solid "+C.border,background:C.card,color:C.text,cursor:"pointer",textAlign:"left"}}><ActionIcon name="award" size={17} color={C.amber}/><span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:13,fontWeight:700}}>{"Follow a climbing list here"}</span><span style={{display:"block",fontSize:12,color:C.textMuted,marginTop:1,lineHeight:1.35}}>{"Pick the Fifty Classics, the Bulgers or any list to see your progress on Home."}</span></span><span style={{color:C.blue,fontSize:12.5,fontWeight:700,whiteSpace:"nowrap"}}>{"Choose →"}</span></button>;
  return <div style={{marginBottom:14}}><div style={{display:"flex",alignItems:"baseline",gap:8}}><div style={{...hd,flex:1}}>{"Climbing lists"}</div><button onClick={onChoose} style={{background:"none",border:"none",color:C.blue,fontSize:12.5,fontWeight:700,cursor:"pointer",padding:"4px 2px"}}>{"Edit"}</button></div><div style={{display:"flex",flexDirection:"column",gap:8}}>{shown.map(L=>{const p=listProgress(L);return <button key={L.key} onClick={()=>onOpenList(L.key)} aria-label={L.label+": "+p.d+" of "+p.t} style={{width:"100%",background:C.card,border:"1px solid "+(p.cpl?L.col:C.border),borderRadius:8,padding:"12px 13px",cursor:"pointer",textAlign:"left",color:C.text}}><span style={{display:"flex",alignItems:"center",gap:8,marginBottom:7}}><ActionIcon name={L.icon||"target"} size={16} color={L.col}/><span style={{flex:1,minWidth:0,fontSize:13.5,fontWeight:700}}>{L.label}</span><span style={{fontSize:12,fontWeight:700,color:p.cpl?L.col:C.textMuted,whiteSpace:"nowrap"}}>{p.cpl?"✓ Complete":p.d+" / "+p.t}</span></span><span style={{display:"block",height:7,background:C.surface,borderRadius:5,overflow:"hidden"}}><span style={{display:"block",width:Math.max(p.pct,3)+"%",height:"100%",background:L.col,borderRadius:4}}/></span></button>;})}</div></div>;
}
