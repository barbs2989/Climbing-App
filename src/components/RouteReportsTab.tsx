import { ROUTE_GAP, C, RSL as SL, RECENT_DAYS, MOUNTAINS, realAuthor, seedAuthor, shortDate, isRoadTag, renderMD } from "../../ClimbMatchCore.jsx";
import { climbNoun } from "../../lib/discLabels.js";
import { useState } from "react";
import { BTN_SM, BTN_LINK } from "../../lib/buttonStyles.js";
import Capped from "./Capped.tsx";
import ListPage, { ListPageEmpty } from "./ListPage.tsx";
import ConsensusPanel from "./ConsensusPanel.tsx";
import Lbl from "./Lbl.tsx";
import { savedAgo } from "../../lib/offline";
import { clickable } from "../../lib/clickable";
import Av from "./Av.tsx";
import Stars from "./Stars.tsx";
import Pill from "./Pill.tsx";
import ReportStats from "./ReportStats.tsx";
import type { ReactNode } from "react";
import type { ReportCond } from "./ReportStats.tsx";
import type { ConsensusPanelProps } from "./ConsensusPanel.tsx";
import { scrollBelowPinned } from "../../lib/pinnedTop.js";
import { photoThumb } from "../../lib/photoThumb";

/** One trip report row as the list reads it. */
interface ReportsTabRow {
  /** The stored report's id (a database row) or the seed record's; keys the card. */
  _dbId?: string | number | null;
  id?: string | number | null;
  avatar?: string | null;
  user?: string | null;
  /** The reporter's account id, when the report is a stored one. */
  _authorId?: string | null;
  date?: string | null;
  stars: number;
  tickType?: string | null;
  outcomeReasons?: string[] | null;
  outcomeNote?: string | null;
  cond?: ReportCond | null;
  condTags?: string[] | null;
  text?: string | null;
  /** The log form's HOW DID THE GRADE FEEL answer: soft, right or stiff. */
  gradeFeel?: string | null;
  /** Photo URLs the report carries. */
  photos?: string[] | null;
  beta?: unknown;
  gearBeta?: unknown;
}

/* HOW THE GRADE FELT, per report (send-reports audit 2026-11-25). The log form asks it on every send and only the route's
   aggregate printed it: a climber reading one report could not see that THIS party called it stiff. theCrag and 27 Crags
   show the opinion on each ascent. */
const FEEL: Record<string,string>={soft:"Felt soft",right:"Grade felt right",stiff:"Felt stiff"};

export interface RouteReportsTabProps {
  /** WHAT TO EXPECT (TypicalConditions), on an alpine route only: its Overview conditions card is one line now (owner, 2026-12-09). */
  typicalEl?: ReactNode;
  /** Opens the Safety tab, where the route's STANDING hazards are (this tab lists what climbers saw lately). */
  onSeeSafety?: (() => void) | null;
  /** Drawn between WHAT CLIMBERS FOUND (consensus, road reports) and the trip-report list: the Conditions tab's
      ROCK facts (and ASPECT & SUN and SEASON on a route with no conditions card, which otherwise draws them), so the long list closes the tab instead of burying them. */
  between?: ReactNode;
  /** The merged trip reports listed here. */
  activity: ReportsTabRow[];
  climberN: number;
  /** Every report that feeds the conditions, shared or not. */
  condActivity: ConsensusPanelProps["activity"];
  cragOnly?: boolean;
  hzVotes?: ConsensusPanelProps["hzVotes"];
  logged?: boolean;
  /** Opens the log form: no focus for a climb or an attempt, "conditions" for a report from someone who may not have climbed. */
  onLog: (route: RouteReportsTabProps["route"], focus?: "conditions") => void;
  onOpenReport?: (report: object) => void;
  /** Opens a consensus RECENT PHOTOS tile in the route's photo viewer. */
  onOpenPhoto?: ConsensusPanelProps["onOpenPhoto"];
  onVoteHazard?: ConsensusPanelProps["onVote"];
  recentN: number;
  /** When the reports shown are the copy saved with a pack (no signal), the time it was saved. */
  reportsPackedAt?: string | number | null;
  reportsSavedWith?: string;
  reportsUnavailable?: boolean;
  /** Draws the road-reports panel. */
  roadEl: () => ReactNode;
  route: ConsensusPanelProps["route"] & { mountainId?: string; _dbArea?: object | null };
  starSum?: ConsensusPanelProps["starSum"];
  /** The trip-reports query; only the saved copy's length is read. */
  tripQ: { data: { length: number } };
}

/* The lower half of the CONDITIONS tab (owner, 2026-12-02: Reports merged into Conditions). Was tab==="conditions"? — the body of that branch of RouteDetail, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from RouteDetail is a prop of the same name. Lifted verbatim from RouteDetail.jsx (PR60); only the types were added. */
export default function RouteReportsTab({typicalEl,activity,climberN,condActivity,cragOnly,hzVotes,logged,onLog,onOpenPhoto,onOpenReport,onVoteHazard,recentN,reportsPackedAt,reportsSavedWith,reportsUnavailable,roadEl,route,starSum,tripQ,between,onSeeSafety}: RouteReportsTabProps){
  /* The list shows the newest TRIP_FIRST and folds the rest behind "Show all", as ROAD CONDITIONS does: every report drew its whole text, so a popular route was one long scroll with the reports — what the tab is for — under a tall consensus card. */
  const TRIP_FIRST=5;const [allTrips,setAllTrips]=useState(false);const trips=activity||[];const shownTrips=trips.slice(0,TRIP_FIRST);
  /* ALL REPORTS IS A PAGE (owner 2026-11-19): "Show all N trip reports" unfolded every report in place; a popular climb has hundreds and nothing to find one by. A report opens on top of the page (TripReport stacks above it). */
  const [q,setQ]=useState("");const [order,setOrder]=useState("new");
  /* FILTER BY HOW IT WAS CLIMBED (theCrag lists ascents by tick type): chips for each tick the reports carry, shown only when there are two kinds to tell apart. */
  const [tick,setTick]=useState("all");
  const noun=cragOnly?"send":"trip";
  const hasBody=(a: ReportsTabRow)=>!!(a.text||(a.condTags||[]).some(t=>!isRoadTag(t))||a.cond||(a.outcomeReasons&&a.outcomeReasons.length)||(a.photos&&a.photos.length)||a.beta||a.gearBeta);
  const tripRow=(a: (typeof trips)[number],i: number)=><div key={a._dbId!=null?"d"+a._dbId:a.id!=null?"s"+a.id:"i"+i} /* Hand TripReport the WHOLE row. This used to copy thirteen keys by hand, and TripReport
   renders nine more that were not on the list — beta, gearBeta, sunVote, sunNote, fa,
   developed, itinerary, outcomeReasons, outcomeNote. So the send beta and the rack beta a
   climber wrote were shown on the card's parent object, the modal was built to display them,
   and "View full trip report →" opened a report with all of it missing. A hand-copied
   allowlist between two components silently loses every field added to either side after it
   was written; spreading cannot. `route`/`mtn` come last so they cannot be shadowed by a
   same-named key on an activity row. */
{...clickable(()=>onOpenReport&&onOpenReport(Object.assign({},a,{route:route,mtn:MOUNTAINS.find(m=>m.id===route.mountainId)||route._dbArea||{}})))} style={{background:C.card,borderRadius:12,padding:"12px 12px",marginBottom:ROUTE_GAP,border:`1px solid ${C.border}`,cursor:"pointer"}}><div style={{display:"flex",gap:8,alignItems:"flex-start",marginBottom:7}}><Av src={a.avatar} size={32}/><div style={{flex:1}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><div><div style={{fontSize:13,fontWeight:700}}>{a.user}</div><div style={{fontSize:11.5,color:C.textMuted}}>{(function(){/* A real reporter's level comes from their profile (realAuthor); an example one from the seed record. */const ra=realAuthor(a._authorId);if(ra)return [ra.level,ra.years!=null?ra.years+"y exp":null].filter(Boolean).join(" · ")||null;if(a._authorId)return null;const cl=seedAuthor(a.user);return cl&&cl.level?cl.level+(cl.years?" · "+cl.years+"y exp":""):null;})()}</div><div style={{fontSize:12,color:C.textMuted}}>{shortDate(a.date)}{a.gradeFeel&&FEEL[a.gradeFeel]?<span style={{color:a.gradeFeel==="right"?C.textMuted:C.amber,fontWeight:600}}>{" · "+FEEL[a.gradeFeel]+(route.grade?" for "+route.grade:"")}</span>:null}</div></div><div style={{textAlign:"right",flexShrink:0}}>{a.stars?<><Stars n={a.stars}/><br/></>:null}{/* no tick recorded: no empty pill */}{a.tickType?<Pill label={a.tickType} color={C.blue} bg={C.blueBg} sm/>:null}</div></div></div>{(a.outcomeReasons&&a.outcomeReasons.length)?<div style={{fontSize:11.5,color:C.amber,marginTop:2}}>{"Turned back: "+a.outcomeReasons.join(", ")+(a.outcomeNote?" — "+a.outcomeNote:"")}</div>:null}</div><ReportStats cond={a.cond}/><div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:6}}>{(a.condTags||[]).filter(t=>!isRoadTag(t)).map(t=><span key={t} style={{fontSize:12,color:C.teal,background:C.tealDim,padding:"2px 8px",borderRadius:5}}>{t}</span>)}</div>{a.text?<div style={{fontSize:13,color:C.textSub,lineHeight:1.6,display:"-webkit-box",WebkitLineClamp:4,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{renderMD(a.text)}</div>:null}{(a.photos||[]).length?<div style={{display:"flex",gap:4,marginTop:7}}>{(a.photos||[]).slice(0,4).map((u,pi)=><img key={pi} loading="lazy" decoding="async" src={photoThumb(u,56)} alt="" style={{width:56,height:56,borderRadius:8,objectFit:"cover",border:"1px solid "+C.border,background:C.surface}}/>)}{(a.photos||[]).length>4?<div style={{alignSelf:"center",fontSize:12,color:C.textMuted,marginLeft:2}}>{"+"+((a.photos||[]).length-4)}</div>:null}</div>:null}{/* A bare tick (no words, tags, figures or photos) stays a compact row, as Mountain Project and theTopo list one: "View full report" over an empty card promised a report that holds nothing more. */}{hasBody(a)?<div style={{fontSize:12,color:C.blue,fontWeight:600,marginTop:8}}>{"Read the full "+noun+" report →"}</div>:null}</div>;
  const pageTrips=(function(){const ql=q.trim().toLowerCase();const day=function(d: unknown){const t=Date.parse(String(d||""));return isNaN(t)?0:t;};const rows=trips.map(function(a,ix){return {a:a,ix:ix};}).filter(function(x){return (tick==="all"||x.a.tickType===tick)&&(!ql||(String(x.a.text||"")+" "+(x.a.condTags||[]).join(" ")+" "+String(x.a.user||"")+" "+String(x.a.tickType||"")).toLowerCase().includes(ql));});rows.sort(function(x,y){return order==="stars"?(Number(y.a.stars)||0)-(Number(x.a.stars)||0)||x.ix-y.ix:order==="old"?day(x.a.date)-day(y.a.date)||x.ix-y.ix:day(y.a.date)-day(x.a.date)||x.ix-y.ix;});return rows.map(function(x){return x.a;});})();
  /* The conditions count reports kept to friends or crews (condActivity); the list shows only shared ones. Say so, or the consensus's "7 reports" over a list of 5 reads as a bug. */
  const tickKinds=Array.from(new Set(trips.map(a=>a.tickType).filter((t): t is string=>!!t)));
  const privateN=Math.max(0,((condActivity||[]).length)-trips.length);
  const jumpToTrips=function(){const el=typeof document!=="undefined"?document.getElementById("trip-reports-section"):null;scrollBelowPinned(el,{behavior:"smooth"});};
  /* No full-width "Log your ascent" here any more (owner, 2026-12-02): this is now the Conditions tab, and Log sits in the action row at the top of every tab. The list header's own button stays, for logging it again. */
  return <div>
        {/* Mid-tab since Reports merged into Conditions (2026-12-02), under the head card and the forecast: no negative top margin pulling it into the forecast above (review of #4160). */trips.length?<div style={{marginBottom:ROUTE_GAP-4}}><button onClick={jumpToTrips} style={{minHeight:44,...BTN_LINK(C),background:"transparent",border:"none",color:C.blue,padding:0}}>{"Jump to the "+trips.length+" "+(cragOnly?"send":"trip")+" report"+(trips.length!==1?"s":"")+" ↓"}</button></div>:null}
        {/* REPORT CONDITIONS, ITS OWN DOOR (owner, 2026-12-09): whoever is reading this tab is the climber most likely to know something fresher than what it shows, climbed or not (a washed-out road, a soaked wall, a party that turned at the trailhead). It opens the log form with no tick screen, and what it saves is never counted as a climb. Log, in the action row, always means climbed or attempted. */}<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:ROUTE_GAP-4}}><div style={{flex:"1 1 180px",minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text}}>Been here lately?</div><div style={{fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:2}}>{"Say what you found, even if you didn’t climb: the road, the "+(cragOnly?"rock":"snow")+", the crowds."}</div></div><button onClick={()=>onLog(route,"conditions")} style={{minHeight:44,padding:"8px 16px",borderRadius:8,border:"1px solid "+C.greenDim,background:C.greenBg,color:C.green,fontSize:13.5,fontWeight:700,cursor:"pointer",flexShrink:0,fontFamily:"inherit"}}>Report conditions</button></div>
        <Capped><ConsensusPanel route={route} activity={condActivity} hzVotes={hzVotes} onVote={onVoteHazard} reportsUnavailable={reportsUnavailable} starSum={starSum} onOpenPhoto={onOpenPhoto}/></Capped>{/* The other half of the hazard split (owner, 2026-12-02): what climbers saw lately is above; the hazards the route always has are on Safety. */}{onSeeSafety?<button type="button" onClick={onSeeSafety} style={{minHeight:44,...BTN_LINK(C),background:"transparent",border:"none",padding:0,color:C.blue,marginBottom:ROUTE_GAP-8}}>{"The hazards this "+climbNoun(route)+" always has are on Safety →"}</button>:null}{/* WHAT TO EXPECT (TypicalConditions as a card; owner 2026-12-09), next to what climbers found. */}{typicalEl||null}{/* ROAD CONDITIONS beside the other things climbers found; it used to close the tab on a scored crag and sit here on every other route. */}{roadEl()}{between}
        {/* scrollMarginTop: both jumps here (this tab's link and the social row's Reports chip) land the heading at the very top, under the pinned site header + sub-tab bar (128px on desktop), so it scrolled out of sight. */}<div id="trip-reports-section" style={{scrollMarginTop:140}}><SL action={logged?<button onClick={()=>onLog(route)} style={{...BTN_SM,flexShrink:0,color:C.green,background:C.greenBg,border:"1px solid "+C.greenDim}}>{cragOnly?"Log / send":<Lbl s={"Log / report"}/>}</button>:undefined}>{cragOnly?"Send Reports":"Trip Reports"}</SL></div><div style={{fontSize:11.5,color:C.textMuted,marginBottom:11,lineHeight:1.5}}>{(activity.length?activity.length+" report"+(activity.length!==1?"s":"")+" from "+climberN+" climber"+(climberN!==1?"s":"")+(recentN?" · "+recentN+" in the last "+RECENT_DAYS+" days":"")+". ":"")+(privateN?"The conditions above also count "+privateN+" report"+(privateN!==1?"s":"")+" kept private to friends or crews.":"")}</div>{reportsPackedAt?<div style={{fontSize:12,color:C.amber,lineHeight:1.5,marginBottom:10}}>{tripQ.data.length?"No signal. These are the "+(tripQ.data.length)+" "+noun+" report"+(tripQ.data.length!==1?"s":"")+" "+reportsSavedWith+" "+savedAgo(reportsPackedAt)+". Newer ones need a connection.":"No signal, and no "+noun+" reports were "+reportsSavedWith+" "+savedAgo(reportsPackedAt)+". Newer ones need a connection."}</div>:null}
        {/* No second empty state here: with no reports at all, the consensus card above already says "No reports yet — be the first to log this climb", and the tab said it twice. */}
        {shownTrips.map(tripRow)}
        {trips.length>TRIP_FIRST?<button type="button" aria-haspopup="dialog" onClick={function(){setAllTrips(true);}} style={{minHeight:44,...BTN_LINK(C),marginTop:4,background:"transparent",border:"none",color:C.blue}}>{"All "+trips.length+" "+(cragOnly?"send":"trip")+" reports →"}</button>:null}{allTrips?<ListPage title={(cragOnly?"Send":"Trip")+" reports ("+trips.length+")"} onClose={function(){setAllTrips(false);}} search={{value:q,onChange:setQ,label:"Search reports",placeholder:"Search climbers and what they wrote"}} filter={tickKinds.length>1?{value:tick,onChange:setTick,label:"Show reports by how it was climbed",options:([["all","All"]] as (readonly [string,string])[]).concat(tickKinds.map(t=>[t,t] as const))}:undefined} sort={{value:order,onChange:setOrder,label:"Sort reports",options:[["new","Newest first"],["old","Oldest first"],["stars","Highest rated"]]}}>{pageTrips.map(tripRow)}{!pageTrips.length?<ListPageEmpty>{q.trim()?"No reports match “"+q.trim()+"”"+(tick!=="all"?" among "+tick+" reports":"")+".":"No "+tick+" reports."}</ListPageEmpty>:null}</ListPage>:null}
      </div>;
}
