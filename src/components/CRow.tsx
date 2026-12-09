import { C, shortDate } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable";
import { BTN_SM } from "../../lib/buttonStyles.js";
import Av from "./Av.tsx";
import { voteAnswersReport } from "../../lib/routeKw.js";
import Chevron from "./Chevron.tsx";

/** One climber's report behind a condition or hazard. */
export interface CRowReport {
  avatar?: string | null;
  user?: string | null;
  date?: string | null;
}
/** One aggregated condition or hazard, as buildConsensus groups it. */
export interface CRowItem {
  label: string;
  count: number;
  reports: CRowReport[];
  /** Agreed by enough trusted reporters to read as community-verified. */
  promoted?: boolean;
  /** Also stated in the route's own info. */
  official?: boolean;
  season?: string | null;
  year?: string | number | null;
  /** Reported within the recent window: the year is drawn green with a dot. */
  recent?: boolean;
  /** The newest report that named it. */
  lastDate?: string | null;
  /** When that newest report was filed (climb_logs.created_at). */
  lastPostedAt?: string | null;
  /** How many recent reports said it was NOT present. */
  neg?: number | null;
}
/** The still-there / gone-now tallies for one hazard, and this climber's own vote. */
export interface HazardVote {
  still: number;
  gone: number;
  mine: "still" | "gone" | null;
  /** Every vote with when it was cast (hazardCleared counts only those after the newest report); `me` marks yours. */
  votes?: { vote: string; at: string | null; me?: boolean }[];
}
export interface CRowProps {
  item: CRowItem;
  /** "h" for a hazard (it gets the vote buttons and the community-flagged badge); anything else is a condition. */
  kind: string;
  /** The key of the row that is open (`kind:label`), or null. One row opens at a time. */
  openK: string | null;
  setOpenK: (key: string | null) => void;
  routeId: string | number;
  /** Votes keyed `routeId|label`. */
  hzVotes?: Record<string, HazardVote> | null;
  /** Casts a vote on a hazard; without it the vote buttons are not drawn. */
  /** `recast`: your vote predates the newest report, so a tap on it casts it again rather than withdrawing it. */
  onVote?: ((routeId: string | number, label: string, vote: "still" | "gone", recast?: boolean) => void) | null;
  /** The list's own heading already says these are climber-reported, so the community-flagged badge is not repeated on every row. */
  underFlaggedHeading?: boolean;
  /** The line under the label, when the list has its own to give ("3 of 5 reports · latest 1w ago"). Left out, it is the report count, season and year. */
  meta?: string;
  /** A hazard reported inside the recent window and not voted gone: it carries a red "reported recently" mark. */
  fresh?: boolean;
}

/**
 * One row of the CONDITIONS / HAZARDS consensus, drawn as its own boxed control so it reads as something to tap:
 * the label, then one line of how many reports, season and year, with "View" and a chevron at the right ("Hide"
 * once open). It opens (aria-expanded) to the reporters with their dates, any recent "not present" reports, and,
 * for a hazard, Still there / Gone now. The row used to be bare text with a 14px chevron after the year, and
 * nothing said it opened (owner, 2026-11-18: "It's not clear what to click on to view").
 * Reads `C` at render time.
 */
export default function CRow({item,kind,openK,setOpenK,routeId,hzVotes,onVote,underFlaggedHeading,meta:metaGiven,fresh}: CRowProps){const key=kind+":"+item.label;const open=openK===key;const badge=fresh?{t:"reported recently",c:C.red,b:C.redBg}:item.promoted?{t:"community-verified",c:C.teal,b:C.tealBg}:item.official?{t:"✓ in route info",c:C.green,b:C.greenBg}:(kind==="h"&&!underFlaggedHeading)?{t:"community-flagged",c:C.amber,b:C.amberBg}:null;/* What climbers who went since have said, on the CLOSED row: three "Gone now" votes used to be visible only after opening it. */const tally=kind==="h"&&hzVotes?hzVotes[routeId+"|"+item.label]:null;const tallyText=tally&&(tally.still||tally.gone)?[tally.gone?tally.gone+(tally.gone===1?" says":" say")+" gone now":null,tally.still?tally.still+(tally.still===1?" says":" say")+" still there":null].filter(Boolean).join(" · "):"";/* ONE string, so a screen reader hears "2 reports · Oct–Nov · 2026" and not the fragments welded together (check:a11y-badges). */const meta=metaGiven!=null?metaGiven:[item.count+(item.count===1?" report":" reports"),item.season,item.year?String(item.year):null].filter(Boolean).join(" · ");/* The name holds what the row shows, in the order it shows it (WCAG 2.5.3, check:axe label-content-name-mismatch). axe glues the row's raw text nodes together and wants that run of WORDS inside the name: so each line below is followed by a whitespace text node (or "Windy2" and "2026View" are single words no name holds), and the visible View / Hide ends the name. */const rowName=[item.label,meta,tallyText,badge?badge.t:"",open?"Hide":"View"].filter(Boolean).join(", ");return <div style={{marginBottom:7,border:"1px solid "+(open?C.blueDim:C.border),borderRadius:12,background:C.surface,overflow:"hidden"}}><div {...clickable(()=>setOpenK(open?null:key))} aria-expanded={open} aria-label={rowName} style={{display:"flex",alignItems:"center",gap:12,cursor:"pointer",minHeight:52,padding:"8px 12px",boxSizing:"border-box"}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,color:C.text,fontWeight:700,lineHeight:1.35}}>{item.label}</div>{" "}<div style={{fontSize:12,color:(item.recent&&metaGiven==null)?C.green:C.textMuted,fontWeight:600,lineHeight:1.4,marginTop:1}}>{meta}</div>{" "}{tallyText?<div style={{fontSize:12,color:tally&&tally.gone>tally.still?C.amber:C.textSub,lineHeight:1.4,marginTop:2}}>{tallyText}</div>:null}{" "}{badge?<div style={{display:"inline-block",marginTop:4,fontSize:11.5,fontWeight:700,color:badge.c,background:badge.b,borderRadius:8,padding:"2px 8px"}}>{badge.t}</div>:null}</div>{" "}<span aria-hidden="true" style={{display:"inline-flex",alignItems:"center",gap:4,flexShrink:0,fontSize:12.5,fontWeight:700,color:C.blue}}>{open?"Hide":"View"}<Chevron open={open} size={14} color={C.blue}/></span></div>{open?<div style={{padding:"8px 12px 12px",borderTop:"1px solid "+C.border}}><div style={{fontSize:11.5,fontWeight:700,color:C.label,marginBottom:6}}>{kind==="h"?"Who reported it":"Who reported this"}</div>{item.reports.slice(0,8).map((rp,ri)=><div key={ri} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}><Av src={rp.avatar} size={18}/><span style={{fontSize:12.5,color:C.textSub,flex:1,minWidth:0}}>{rp.user||"A climber"}</span><span style={{fontSize:12,color:C.textMuted,whiteSpace:"nowrap"}}>{shortDate(rp.date)}</span></div>)}{item.reports.length>8?<div style={{fontSize:12,color:C.textMuted,marginTop:2}}>{"and "+(item.reports.length-8)+" more"}</div>:null}{item.neg?<div style={{fontSize:12,color:C.amber,marginTop:6,lineHeight:1.4}}>{item.neg+" recent report"+(item.neg!==1?"s":"")+" said it was not present. It may be resolving."}</div>:null}{kind==="h"&&onVote?(()=>{const vk=routeId+"|"+item.label;const v=(hzVotes&&hzVotes[vk])||{still:0,gone:0,mine:null};/* YOUR VOTE PREDATES THE NEWEST REPORT (code review of #4295): it no longer counts toward clearing the hazard (hazardCleared), so it is not drawn as your current answer, a line says why, and a tap on it casts it again instead of withdrawing it. */const _myV=(v.votes||[]).find(x=>x.me);const staleMine=!!(v.mine&&_myV&&_myV.at&&!voteAnswersReport(_myV.at,{date:item.lastDate||null,postedAt:item.lastPostedAt||null}));const shownMine=staleMine?null:v.mine;return <div style={{marginTop:10,paddingTop:12,borderTop:"1px solid "+C.border}}><div style={{fontSize:12,fontWeight:700,color:C.textSub,marginBottom:7}}>Been there lately? Is it still there?</div>{staleMine?<div style={{fontSize:12,color:C.amber,lineHeight:1.45,marginBottom:7}}>Reported again since your vote. Vote again to count it.</div>:null}<div style={{display:"flex",gap:8}}><button onClick={e=>{e.stopPropagation();onVote(routeId,item.label,"still",staleMine);}} aria-pressed={shownMine==="still"} style={{...BTN_SM,flex:1,minHeight:44,border:`1px solid ${shownMine==="still"?C.green:C.border}`,background:shownMine==="still"?C.greenBg:"transparent",color:shownMine==="still"?C.green:C.textSub}}>{"Still there"+(v.still?" · "+v.still:"")}</button><button onClick={e=>{e.stopPropagation();onVote(routeId,item.label,"gone",staleMine);}} aria-pressed={shownMine==="gone"} style={{...BTN_SM,flex:1,minHeight:44,border:`1px solid ${shownMine==="gone"?C.amber:C.border}`,background:shownMine==="gone"?C.amberBg:"transparent",color:shownMine==="gone"?C.amber:C.textSub}}>{"Gone now"+(v.gone?" · "+v.gone:"")}</button></div></div>;})():null}</div>:null}</div>;}
