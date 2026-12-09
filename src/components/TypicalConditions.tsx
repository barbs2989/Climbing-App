import { ROUTE_GAP, C, RECENT_DAYS, isRecent } from "../../ClimbMatchCore.jsx";
import { typicalFor, patternStatus } from "../../lib/typicalPatterns.js";
import { savedAgo } from "../../lib/offline";
import CardHead from "./CardHead.tsx";
import Lbl from "./Lbl.tsx";
import type { OvRoute } from "./RouteOverviewTab.tsx";
import type { PlanActivity } from "./RoutePlanTab.tsx";

/** One typical-conditions pattern (typicalFor). */
interface OvPattern {
  label: string;
  when?: string | null;
  detail?: string | null;
}

export interface TypicalConditionsProps {
  /** The trip reports; only RECENT ones' condition tags are read, to confirm or contradict a pattern. */
  activity: (PlanActivity & { condTags?: string[] | null })[];
  /** How many reports fall inside RECENT_DAYS. */
  recentN: number;
  reportsPackedAt?: number | null;
  reportsSavedWith?: string | null;
  reportsUnavailable?: boolean;
  route: OvRoute;
}

/* TYPICAL CONDITIONS · THE GENERAL PICTURE, on the Conditions tab (owner, 2026-12-02: one tab per question, each
   field once). It sat inside Overview's "Conditions & recent activity" card, which answered "is it in shape now?"
   on the wrong tab; moved here verbatim from RouteOverviewTab.tsx (was expectEl), now in its own card. A crag route
   has no typical pattern (its page draws none), so RouteDetail mounts this on mountain routes only. */
export default function TypicalConditions({activity,recentN,reportsPackedAt,reportsSavedWith,reportsUnavailable,route}: TypicalConditionsProps){
  const expectEl=(()=>{const tp=typicalFor(route);if(!tp)return null;const rtags=new Set(activity.filter(a=>isRecent(a.date)).flatMap(a=>a.condTags||[]));const conf=(tp.patterns||[]).filter((pat: OvPattern)=>{const st=patternStatus(pat.label,rtags);return st&&st.status==="confirmed";}).length;const diff=(tp.patterns||[]).filter((pat: OvPattern)=>{const st=patternStatus(pat.label,rtags);return st&&st.status!=="confirmed";}).length;return <div style={{background:C.card,borderRadius:12,border:"1px solid "+C.border,padding:"12px 14px",marginBottom:ROUTE_GAP}}><CardHead style={{marginBottom:8}}>Typical conditions · the general picture</CardHead>{(conf||diff)?<div style={{display:"flex",alignItems:"center",gap:8,background:diff?C.amberBg:C.greenBg,border:`1px solid ${(diff?C.amber:C.green)}44`,borderRadius:8,padding:"8px 10px",marginBottom:10}}><span style={{fontSize:12,fontWeight:600,color:diff?C.amber:C.green}}>{((conf&&diff)?("Recent reports: "+conf+" confirmed · "+diff+" differ"):diff?("Recent reports differ from typical on "+diff+" point"+(diff!==1?"s":"")):("Recent reports back up the typical picture · "+conf+" confirmed"))+" ("+recentN+" report"+(recentN!==1?"s":"")+", last "+RECENT_DAYS+" days)"}</span></div>:null}{tp.summary?<div style={{fontSize:13,color:C.textSub,lineHeight:1.6,marginBottom:(tp.patterns&&tp.patterns.length)?9:0}}>{tp.summary}</div>:null}{(tp.patterns||[]).map((pat: OvPattern,i: number)=><div key={i} style={{display:"flex",gap:8,padding:"8px 0",borderTop:`1px solid ${C.borderLight}`}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,marginBottom:2}}>{pat.label}{" "}{pat.when?<span style={{marginLeft:7,fontSize:12,fontWeight:700,color:C.onSolid,background:C.blueBg,padding:"1px 8px",borderRadius:6,whiteSpace:"nowrap"}}>{pat.when}</span>:null}</div><div style={{fontSize:12,color:C.textSub,lineHeight:1.55}}>{pat.detail}</div>{(()=>{const st=patternStatus(pat.label,rtags);if(!st)return null;const good=st.status==="confirmed";const col=good?C.green:C.amber;const tg=(good?st.matched:(st.countered.length?st.countered:st.matched))||[];return <div style={{display:"inline-flex",alignItems:"center",gap:4,marginTop:5,padding:"2px 8px",borderRadius:8,background:good?C.greenBg:C.amberBg,border:`1px solid ${col}44`}}><span style={{fontSize:12,fontWeight:700,color:col}}>{good?"✓ Confirmed by recent reports":st.status==="mixed"?"± Mixed recent reports":"↔ Recent reports differ"}</span>{tg.length?<span style={{fontSize:12,color:C.textMuted}}>{"· "+tg.slice(0,2).join(", ")}</span>:null}</div>;})()}</div></div>)}<div style={{marginTop:8}}>{/* `rtags` is the tag set from RECENT trip reports, and patternStatus returns null without it --
    so with no reports every pattern above is the generic discipline picture, and calling that
    "a consensus from recent trip reports" claimed a consensus that does not exist. On the route
    this was found on the page header read "0 Reports" a few hundred pixels above this line. */}
<Lbl s={reportsUnavailable?"The general picture for the discipline":reportsPackedAt?("No signal — this reads the trip reports "+reportsSavedWith+" "+savedAgo(reportsPackedAt)+". Newer ones need a connection"):rtags.size?"From recent trip reports":(activity.length?("No reports in the last "+RECENT_DAYS+" days — general picture for the discipline"):"The general picture for the discipline")}/></div></div>;})();
  return expectEl;
}
