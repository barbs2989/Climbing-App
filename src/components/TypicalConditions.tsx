import { ROUTE_GAP, C, RECENT_DAYS, isRecent } from "../../ClimbMatchCore.jsx";
import { typicalFor, patternStatus } from "../../lib/typicalPatterns.js";
import { savedAgo } from "../../lib/offline";
import CardHead from "./CardHead.tsx";
import Lbl from "./Lbl.tsx";

/** One typical-conditions pattern (typicalFor). */
interface OvPattern {
  label: string;
  when?: string | null;
  detail?: string | null;
}
export interface TypicalConditionsProps {
  route: Parameters<typeof typicalFor>[0];
  /** The merged trip reports; the recent ones confirm or contradict each pattern. */
  activity: {date?: string | null; condTags?: string[] | null}[];
  /** Trip reports in the last RECENT_DAYS days. */
  recentN: number;
  reportsUnavailable?: boolean | null;
  reportsPackedAt?: number | null;
  reportsSavedWith?: string | null;
  /** Draw as a card of its own (on the Reports tab; it sat on Conditions, which the Reports tab merged into on 2026-12-02), not as a block inside the Overview conditions card. */
  card?: boolean;
}

/* WHAT TO EXPECT: the typical conditions written for THIS climb (typicalFor; nothing on a route with none of its own
   since 2026-12-25, when the stock per-discipline picture was removed), held up against recent trip reports.
   Moved verbatim out of RouteOverviewTab.tsx (2026-12-09), where it sat inside Conditions & recent activity:
   on an alpine route that card is one line now, and this block is drawn on the Reports tab instead (card), on every route that is not a crag (stage 2 of the 2026-12-02 route-page redesign). */
export default function TypicalConditions({route,activity,recentN,reportsUnavailable,reportsPackedAt,reportsSavedWith,card}: TypicalConditionsProps){
  const tp=typicalFor(route);if(!tp)return null;const rtags=new Set(activity.filter(a=>isRecent(a.date)).flatMap(a=>a.condTags||[]));const conf=(tp.patterns||[]).filter((pat: OvPattern)=>{const st=patternStatus(pat.label,rtags);return st&&st.status==="confirmed";}).length;const diff=(tp.patterns||[]).filter((pat: OvPattern)=>{const st=patternStatus(pat.label,rtags);return st&&st.status!=="confirmed";}).length;return <div style={card?{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:ROUTE_GAP}:{marginBottom:12,paddingBottom:12,borderBottom:"1px solid "+C.borderLight}}><CardHead style={{marginBottom:8}}>Typical conditions on this climb</CardHead>{(conf||diff)?<div style={{display:"flex",alignItems:"center",gap:8,background:diff?C.amberBg:C.greenBg,border:`1px solid ${(diff?C.amber:C.green)}44`,borderRadius:8,padding:"8px 12px",marginBottom:12}}><span style={{fontSize:12,fontWeight:600,color:diff?C.amber:C.green}}>{((conf&&diff)?("Recent reports: "+conf+" confirmed · "+diff+" differ"):diff?("Recent reports differ from typical on "+diff+" point"+(diff!==1?"s":"")):("Recent reports back up the typical picture · "+conf+" confirmed"))+" ("+recentN+" report"+(recentN!==1?"s":"")+", last "+RECENT_DAYS+" days)"}</span></div>:null}{tp.summary?<div style={{fontSize:13,color:C.textSub,lineHeight:1.6,marginBottom:(tp.patterns&&tp.patterns.length)?8:0}}>{tp.summary}</div>:null}{(tp.patterns||[]).map((pat: OvPattern,i: number)=><div key={i} style={{display:"flex",gap:8,padding:"8px 0",borderTop:`1px solid ${C.borderLight}`}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,marginBottom:2}}>{pat.label}{" "}{pat.when?<span style={{marginLeft:8,fontSize:12,fontWeight:700,color:C.textSub,background:C.surface,border:"1px solid "+C.border,padding:"1px 8px",borderRadius:8,whiteSpace:"nowrap"}}>{pat.when}</span>:null}</div><div style={{fontSize:12,color:C.textSub,lineHeight:1.55}}>{pat.detail}</div>{(()=>{const st=patternStatus(pat.label,rtags);if(!st)return null;const good=st.status==="confirmed";const col=good?C.green:C.amber;const tg=(good?st.matched:(st.countered.length?st.countered:st.matched))||[];return <div style={{display:"inline-flex",alignItems:"center",gap:4,marginTop:4,padding:"2px 8px",borderRadius:8,background:good?C.greenBg:C.amberBg,border:`1px solid ${col}44`}}><span style={{fontSize:12,fontWeight:700,color:col}}>{good?"✓ Confirmed by recent reports":st.status==="mixed"?"± Mixed recent reports":"↔ Recent reports differ"}</span>{tg.length?<span style={{fontSize:12,color:C.textMuted}}>{"· "+tg.slice(0,2).join(", ")}</span>:null}</div>;})()}</div></div>)}<div style={{marginTop:8}}>{/* `rtags` is the tag set from RECENT trip reports, and patternStatus returns null without it --
    so with no reports every pattern above is only the usual picture, and calling that
    "a consensus from recent trip reports" claimed a consensus that does not exist. On the route
    this was found on the page header read "0 Reports" a few hundred pixels above this line. */}
<Lbl s={reportsUnavailable?"What this climb is usually like":reportsPackedAt?("No signal. This reads the trip reports "+reportsSavedWith+" "+savedAgo(reportsPackedAt)+". Newer ones need a connection"):rtags.size?"From recent trip reports":(activity.length?("No reports in the last "+RECENT_DAYS+" days. This is what the climb is usually like"):"What this climb is usually like")}/></div></div>;
}
