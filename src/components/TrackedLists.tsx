import FirstFew from "./FirstFew.tsx";
import LoadingRows from "./LoadingRows.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import type { CSSProperties } from "react";
import { C, useCuratedLists } from "../../ClimbMatchCore.jsx";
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
}
/** d of t for one list, the same arithmetic the Logbook card draws. */
/** `t` is what completes the list; `of` is its whole length, closed climbs included (the figure printed). */
export interface ListProgress { d: number; t: number; of: number; pct: number; cpl: boolean; }
/** The slice of `useCuratedLists`' result this component reads. */
interface CuratedLists { rosters: "ready" | "loading" | "failed"; lists: CuratedList[]; listProgress: (L: CuratedList) => ListProgress; }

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
   apart from a one-line way in; a key the app no longer draws is skipped. A row opens that list in Logbook > Challenges.
   OPEN ROWS, NOT BOXES (owner 2026-12-25, chosen from a mockup of three looks): each list was a bordered box with a thick
   bar in its own colour, four colours down one screen. Now a list is a row on the page between thin lines, like Your next
   climb: the name over a thin bar, the count in large figures, a chevron. Orange is progress and green is a finished
   list, whatever the list. Nothing followed is the section's heading, one sentence and one link, not a box. */
const HD: CSSProperties = { margin: 0, fontFamily: FONT_DISPLAY, fontSize: TYPE.lg, lineHeight: 1.15, fontWeight: 600, color: C.text, textTransform: "uppercase", letterSpacing: 0.7 };
const LINK: CSSProperties = { ...BTN_LINK(C), fontSize: TYPE.md, minHeight: 44, fontFamily: "inherit" };
const RULE = "1px solid " + C.borderLight;
const ROW: CSSProperties = { width: "100%", display: "grid", gridTemplateColumns: "minmax(0,1fr) 84px 14px", alignItems: "center", columnGap: 12, minHeight: 56, padding: "12px 2px", background: "none", border: "none", borderBottom: RULE, borderRadius: 0, cursor: "pointer", color: C.text, textAlign: "left", fontFamily: "inherit" };
const NOTE: CSSProperties = { fontSize: TYPE.md, color: C.amber, lineHeight: 1.5 };
const FAILED = "Couldn’t load the lists you follow. Your progress is safe: it comes from your logs.";

export default function TrackedLists({keys,logs,routeById,onOpenList,onChoose,unavailable}: TrackedListsProps){
  const {lists,listProgress,rosters}: CuratedLists=useCuratedLists(logs||[],routeById);
  const head=(edit: boolean)=><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,minHeight:44,marginBottom:edit?4:0}}><h2 style={HD}>{"Climbing lists"}</h2>{edit?<button onClick={onChoose} aria-label="Edit the climbing lists you follow" style={LINK}>{"Edit"}</button>:null}</div>;
  if(unavailable)return <section style={{marginBottom:24}}>{head(false)}<div style={NOTE}>{FAILED}</div></section>;
  const shown=(keys||[]).map(k=>lists.find(L=>L.key===k)).filter((L): L is CuratedList => !!L);
  if(rosters!=="ready"&&(keys||[]).length)return <section style={{marginBottom:24}}>{head(false)}{rosters==="loading"?<LoadingRows C={C} label="Loading the lists you follow…"/>:<div style={NOTE}>{FAILED}</div>}</section>;
  if(!shown.length)return <section style={{marginBottom:24}}>{head(false)}<div style={{fontSize:TYPE.md,color:C.textSub,lineHeight:1.45}}>{"Follow the Fifty Classics, the Bulgers or any list, and your progress shows here."}</div><button onClick={onChoose} style={{...LINK,display:"inline-flex",alignItems:"center",gap:8,marginTop:2}}>{"Choose a list"}<Chevron size={12} color={C.blue}/></button></section>;
  return <section style={{marginBottom:24}}>{head(true)}<div style={{borderTop:RULE}}><FirstFew items={shown} first={5} noun="lists">{L=>{const p=listProgress(L);return <button key={L.key} onClick={()=>onOpenList(L.key)} aria-label={L.label+": "+(p.cpl?"complete, ":"")+p.d+" of "+p.of} style={ROW}>
    <span style={{minWidth:0}}><span style={{display:"block",fontSize:16,fontWeight:700,lineHeight:1.25,overflowWrap:"anywhere"}}>{L.label}</span><span aria-hidden="true" style={{display:"block",height:3,marginTop:8,background:C.borderLight,borderRadius:2,overflow:"hidden"}}><span style={{display:"block",width:Math.max(p.pct,2)+"%",height:"100%",background:p.cpl?C.green:C.brand,borderRadius:2}}/></span></span>
    {p.cpl?<span style={{fontSize:TYPE.md,fontWeight:700,color:C.green,whiteSpace:"nowrap",textAlign:"right"}}>{"Complete"}</span>:<span style={{whiteSpace:"nowrap",display:"flex",justifyContent:"flex-end",alignItems:"baseline",gap:4}}><span style={{fontFamily:FONT_DISPLAY,fontSize:22,fontWeight:700,lineHeight:1,color:C.text}}>{p.d}</span><span style={{fontFamily:FONT_MONO,fontSize:TYPE.sm,color:C.textMuted}}>{"/ "+p.of}</span></span>}
    <span aria-hidden="true" style={{display:"flex"}}><Chevron size={14} color={C.textMuted}/></span>
  </button>;}}</FirstFew></div></section>;
}
