import { foldKeepingPlace } from "../../lib/keepPlace.js";
import { ROUTE_GAP, C, SUB_LABEL, renderProse, RSL as SL, enrichRoute, ago, catOf, CRAG_CATS, onImgErr, FALLBACK_COVER, CAT, gradeLabel, condRep } from "../../ClimbMatchCore.jsx";
import { cloneElement, isValidElement } from "react";
import type { Dispatch, ReactElement, ReactNode, SetStateAction } from "react";
import type { PlanActivity, PlanRoute, RoutePlanTabProps } from "./RoutePlanTab.tsx";
import type { NeighbourRow } from "./WallNeighbours.tsx";
import type { RouteTagRowProps } from "./RouteTagRow.tsx";
import type { CragRackProps } from "./CragRack.tsx";
import type { TopoSectionProps } from "./TopoSection.tsx";
import type { PairsWellWithProps, PairRoute } from "./PairsWellWith.tsx";
import type { DiffRadarProps } from "./DiffRadar.tsx";
import { BTN } from "../../lib/buttonStyles.js";
import { climbNoun, ClimbNoun } from "../../lib/discLabels.js";
import { clickable } from "../../lib/clickable";
import Av from "./Av.tsx";
import Capped from "./Capped.tsx";
import { splitParagraphs, PeakMetadataPanel } from "../../EnrichmentPanels";
import GapNote from "./GapNote.tsx";
import IceFormationLine from "./IceFormationLine.tsx";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import CardHead from "./CardHead.tsx";
import PhotoRow from "./PhotoRow.tsx";
import DiffRadar from "./DiffRadar.tsx";
import TopoSection from "./TopoSection.tsx";
import EmptySection from "./EmptySection.tsx";
import { MissingFactsLine } from "./CragFactRows.tsx";
import EditIconButton from "./EditIconButton.tsx";
import LinkUpsAndPairs from "./LinkUpsAndPairs.tsx";
import { USE_DB } from "../../lib/supabase";
import { useRouteReportCounts } from "../../lib/db";
import RouteStats from "../../lib/RouteStats.jsx";
import RouteWrongSpotButton from "../../lib/RouteWrongSpotButton.jsx";
import AreaWarningsBanner from "./AreaWarningsBanner.tsx";
import DiscIcon from "./DiscIcon.tsx";
import { recentReportCount, recentReporterCount } from "../../lib/climberHazards.js";
import { landOn, scrollBelowPinned, scrollPageTop } from "../../lib/pinnedTop.js";

/** One merged trip report, as the Overview reads it (the Plan body's fields plus the ones only Overview prints). */
interface OvActivity extends PlanActivity {
  condTags?: string[] | null;
  tickType?: string | null;
  beta?: string | null;
  photos?: string[] | null;
}
/** A climb in the crag's own list, as the "More on" cards print it. */
interface OvSib extends NeighbourRow {
  cover?: string;
}
/** The conditions consensus (buildConsensus) the Conditions & recent activity card prints. */
interface OvConsensus {
  confidence: string;
  reportCount: number;
  recentCount?: number | null;
  lastDate?: string | null;
  hazards?: { tags: string[] }[] | null;
  recentTags?: { tag: string }[] | null;
  topTags?: { tag: string }[] | null;
}
/** What the Overview body itself reads off the route; the Plan body's route and the cards' route types are intersected below. */
interface OvOwnRoute {
  overview?: string | null;
  desc?: string | null;
  face?: string | null;
  condWindow?: string | string[] | null;
  beta?: string[] | null;
  /** Where the crux is, in words (`routes.crux`): the first thing in BETA. */
  crux?: string | null;
  proTips?: string[] | null;
  mountainId?: string;
  _dbAreaReadFailed?: boolean | null;
}
/** The route; only what the Overview body and the cards it mounts read. */
export type OvRoute = OvOwnRoute & PlanRoute & RouteTagRowProps["route"] & CragRackProps["route"] & TopoSectionProps["route"] & PairsWellWithProps["route"];

export interface RouteOverviewTabProps {
  /** The peak's "About this peak" geology text. */
  _peakGeo?: string | null;
  activity: OvActivity[];
  condPanels: ReactNode;
  condTab: RoutePlanTabProps["condTab"];
  cragFactsEl: RoutePlanTabProps["cragFactsEl"];
  cragOnly: RoutePlanTabProps["cragOnly"];
  /** The live "N climbers viewing this climb now" line (lib/RouteStats.jsx ViewingNow), drawn at the top of ROUTE STATS: the header social strip it lived in was removed (owner note, 2026-11-25). */
  statsLive?: ReactNode;
  cragSibs: OvSib[];
  diffMeta: DiffRadarProps["meta"];
  /** Climbers' difficulty reads, by route id. */
  diffRatings?: Record<string, NonNullable<DiffRadarProps["ratings"]>> | null;
  /** The votes on a hazard tag; `gone` counts climbers who said it is cleared. */
  /** The Log buttons row. */
  logged: RoutePlanTabProps["logged"];
  mtn: RoutePlanTabProps["mtn"];
  notify: RoutePlanTabProps["notify"];
  /** Opens a trip report; the row is the whole report plus the route and area. */
  /** Opens another climb (a neighbour, a sibling in More at, or a paired climb). */
  onOpenRoute?: ((route: NeighbourRow | PairRoute) => void) | null;
  /** Records the viewer's read of one difficulty axis. */
  onRateDifficulty?: ((routeId: string, axis: string, value: number) => void) | null;
  /** Opens a climber's profile. */
  /** Page views so far, for the social strip (route_stats). */
  openFix: RoutePlanTabProps["openFix"];
  ovCC?: OvConsensus | null;
  /** Trip reports in the last RECENT_DAYS days. */
  /** When the trip reports were last packed for offline; set only when they are read from the device. */
  reportsUnavailable: boolean;
  /** Hazards climbers flagged that the official info lacks. */
  rkFlagged: { label: string; count: number; reports?: { date?: string | null; user?: string }[] }[];
  route: OvRoute;
  /** The route is on the climber's objectives. */
  saved: boolean;
  setSibsExpand: Dispatch<SetStateAction<boolean>>;
  setTab: RoutePlanTabProps["setTab"];
  /** The route has a Plan tab: every route since 2026-12-02, so the BETA button says its breakdown is "on the Plan tab". */
  showPlan: boolean;
  sibsExpand: boolean;
  sibsPending: boolean;
  sibsUnavailable: boolean;
  techStatsEl: ReactNode;
  /** WHAT IT TAKES (PartnerRequirementsPanel) on a peak route: drawn under TECHNICAL STATS. Null on a crag route, whose panel stays on Find. */
  requirementsEl?: ReactNode;
}

/* tab==="overview"?<div> — the body of that branch of RouteDetail, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from RouteDetail is a prop of the same name.
   Lifted verbatim from RouteDetail.jsx (PR60); only the types were added. */
export default function RouteOverviewTab({requirementsEl,statsLive,_peakGeo,activity,condPanels,condTab,cragFactsEl,cragOnly,cragSibs,diffMeta,diffRatings,logged,mtn,notify,onOpenRoute,onRateDifficulty,openFix,ovCC,reportsUnavailable,rkFlagged,route,saved,setSibsExpand,setTab,showPlan,sibsExpand,sibsPending,sibsUnavailable,techStatsEl,}: RouteOverviewTabProps){
  /* "✓ N reports" on a sibling: seed rows count their own activity; a DB row has none, so it reads the counts by id (the siblings on screen, at most 100). */const _sibShown=(cragSibs||[]).filter(x=>x.id!==route.id).slice(0,sibsExpand?100:5);const _sibRepQ=useRouteReportCounts(USE_DB?_sibShown.filter(x=>!condRep(x)).map(x=>x.id):[]);const repN=(sr: OvSib): number=>condRep(sr)||((_sibRepQ.data as Record<string,number>|undefined)||{})[String(sr.id)]||0;
  /* A crag's Overview draws the Plan body twice (part="climb" and part="getThere"); one prop list, so the two halves cannot drift. */
  /* ICE AND MIXED (owner, 2026-12-02): "is it in?" sits under the facts; the typical-conditions card leaves Overview (the reports are on Reports, the forecast on Conditions); DIFFICULTY BREAKDOWN stays on both pages for its ice and mixed axes (the crag branch draws it; the mountain branch below). */const iceMix=catOf(route)==="ice"||catOf(route)==="mixed";/* ALPINE (owner grilling, 2026-12-09): TOPO sits right under THE CLIMB, so the summary and the picture of the line read together, and the conditions card is one line that hands off to Reports. */const alpine=catOf(route)==="alpine";
  const diffEl=<div style={{marginBottom:12}}><DiffRadar disc={catOf(route)} ratings={(diffRatings||{})[route.id]} onRate={onRateDifficulty?(axis,val)=>onRateDifficulty(route.id,axis,val):undefined} meta={diffMeta}/></div>;
  /* No Capped fold: one topo shows at a time, and the fold cut under the carousel, hiding Add a topo photo. */const topoEl=<TopoSection route={route} onOpenRoute={onOpenRoute}/>;
  const betaEl=<>{(()=>{const _allBeta=(Array.isArray(route.beta)?route.beta:[]).filter((b: string)=>typeof b==="string"&&b.trim());/* A crag line's beta (how the moves go, where it rests) is its own BETA section however short each entry is; the 220-character split only sorts a long route's write-up from its one-line tips. */const _cragBeta=CRAG_CATS.includes(catOf(route));const longBeta=_allBeta.filter((b: string)=>_cragBeta||b.length>=220);/* An empty crag BETA keeps its heading (owner note 2026-10-21: "add back the beta section"): with no beta on file the section vanished, which reads as the app having no place for it. Same rule as the other EmptySections (#2431). *//* WHERE THE CRUX IS heads the section (owner note, 2026-12-25: the Crux row left TECHNICAL STATS, "move it next to beta section", every discipline). Mountain Project and theCrag have no crux field: each says it in the route's description, beside how the moves go, so here it is BETA's first line, with its own Edit. Empty, it is the same "+ Crux" the facts card drew, at the foot of this card. */const _crux=String(route.crux||"").trim();const _noBeta=!longBeta.length&&(_cragBeta||!_allBeta.length);const _cruxEl=_crux?<div data-beta-crux="" style={longBeta.length||_noBeta?{paddingBottom:12,marginBottom:12,borderBottom:"1px solid "+C.borderLight}:undefined}><div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,marginBottom:4}}><span style={{...SUB_LABEL}}>Crux</span><button onClick={function(){openFix("crux");}} aria-label="Edit where the crux is" style={{padding:"1px 8px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.blue,fontSize:11,fontWeight:700,cursor:"pointer"}}>Edit</button></div><div style={{fontSize:13,color:C.text,lineHeight:1.6,overflowWrap:"anywhere"}}>{_crux}</div></div>:null;const _cruxAdd=_crux?null:<MissingFactsLine rows={[["Crux",null,true]]} onEdit={openFix} first={!longBeta.length&&!_noBeta}/>;const _head=<SL action={<EditIconButton onClick={()=>{openFix("beta");}} title={_noBeta?"Add beta for this climb":"Suggest a fix to the beta"}/>}>BETA</SL>;/* An empty BETA keeps its heading and says what is missing (owner note 2026-10-21: "add back the beta section"); a mountain route whose beta is all one-liners prints them as PRO TIPS below, and BETA keeps its heading over the crux. */if(!longBeta.length)return <>{_head}<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:_noBeta&&_crux?"12px 16px 1px":"12px 16px",marginBottom:ROUTE_GAP}}>{_cruxEl}{_noBeta?<GapNote what="No beta yet" why={_crux?"Nothing says how the moves go or where to rest.":"Nothing says how the moves go, where the crux is or where to rest."} cta="Add beta" onFix={function(){openFix("beta");}}/>:null}{_cruxAdd}</div></>;/* BETA is a SECTION heading whether or not it has entries (owner note 2026-11-25: sections keep one look and one place, full or empty), so the filled card no longer carries its own card title. */return <>{_head}<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:ROUTE_GAP}}>{_cruxEl}{longBeta.map(function(b: string,i: number){return <div key={"lb"+i}>{splitParagraphs(b).map(function(p,k){return <p key={k} style={{fontSize:13,color:C.textSub,lineHeight:1.7,margin:k===0&&i===0?"0":"8px 0 0"}}>{p}</p>;})}</div>;})}{(function(){/* BETA → THE CLIMB ITSELF (owner note 2026-10-22: "make the flow easier from that section to the climbing route"). BETA is prose on Overview; the same climb section by section — ROUTE BREAKDOWN, or CLIMBING ROUTE on an unpitched route — is on Plan (every route's, a crag's included since 2026-12-02), with nothing between them. This opens it and scrolls to it, the way Mountain Project's topo ties its description to each pitch. It lands on ROUTE BREAKDOWN, the one section that holds the climb in order (CLIMBING ROUTE was folded into it, 2026-12-16). Shown only when that section has rows: it never leads to an empty one. */const _bd=route.discipline==="bouldering"?null:((route.pitchDetail&&route.pitchDetail.length)?{id:"route-breakdown",n:route.pitchDetail.length,name:"Route breakdown"}:null);if(!_bd)return null;return <button onClick={function(e){e.stopPropagation();if(showPlan)setTab("planner");setTimeout(function(){const el=document.getElementById((_bd as NonNullable<typeof _bd>).id);scrollBelowPinned(el,{behavior:"smooth"});},120);}} style={{...BTN,width:"100%",marginTop:12,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,border:"1px solid "+C.border,background:"transparent",color:C.text,textAlign:"left"}}><span>{"Follow the climb section by section"}<span style={{display:"block",fontSize:12,fontWeight:500,color:C.textMuted,marginTop:2}}>{_bd.name+" · "+_bd.n+" section"+(_bd.n!==1?"s":"")+(showPlan?" · on the Plan tab":" · further down")}</span></span><span aria-hidden="true">→</span></button>;})()}{_cruxAdd?<div style={{marginTop:12}}>{_cruxAdd}</div>:null}</div></>;})()}{(()=>{const shortBeta=CRAG_CATS.includes(catOf(route))?[]:(Array.isArray(route.beta)?route.beta:[]).filter((b: string)=>typeof b==="string"&&b.length<220);const tips=shortBeta.concat(route.proTips||[]);if(!tips.length)return null;return <div style={{background:C.card,borderRadius:12,padding:"12px 12px",marginBottom:ROUTE_GAP,border:`1px solid ${C.border}`}}><div style={{marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><CardHead>PRO TIPS</CardHead><EditIconButton onClick={function(e: {stopPropagation: () => void}){e.stopPropagation();openFix("beta");} as () => void} title="Suggest a fix to the pro tips"/></div>{tips.map((b: string,i: number)=><div key={"pt"+i} style={{fontSize:13,color:C.textSub,padding:"3px 0",lineHeight:1.5}}>• {b}</div>)}</div>;})()}{(()=>{/* What a climber BROUGHT (gearBeta) lives with the rack: RackBetaList, at the foot of RouteRackBox (alpine) and of CragRack (trad, sport, toprope, aid; not bouldering). Printing it here too made it two boxes for one fact. */const cb=activity.filter(a=>a.beta);if(!cb.length)return null;return <div style={{background:C.surface,borderRadius:12,padding:"12px 12px",marginBottom:8,border:"1px solid "+C.border}}><CardHead tone={C.green} style={{marginBottom:8}}>CLIMBER BETA <span style={{color:C.textMuted,fontWeight:500,textTransform:"none",letterSpacing:0}}>· from logged ascents</span></CardHead>{cb.map((a,i)=><div key={i} style={{display:"flex",gap:8,padding:"8px 0",borderTop:i?"1px solid "+C.borderLight:"none"}}><Av src={a.avatar} size={26}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:12,color:C.textSub,marginBottom:2}}><b style={{color:C.text}}>{a.user}</b>{a.date?" · "+a.date:""}</div>{a.beta?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>{a.beta}</div>:null}</div></div>)}</div>;})()}</>;
  return <div>{/* No fire panel here: its home is the Safety tab (see fireEl above), which
    every route now has. It did start on `conditions`, and that is worth not repeating — that tab is
    LABELLED "Reports" / "Send Reports", so a climber looking for hazards never opens it. Same trap
    as #655. */}
      {saved?<div style={{marginBottom:ROUTE_GAP}}><div className="cm-pop" style={{display:"flex",alignItems:"center",gap:8,background:C.greenBg,border:"1px solid "+C.greenDim,borderRadius:12,padding:"8px 12px"}}><span style={{fontSize:14,fontWeight:700,color:C.green,flex:1}}>On your objectives</span><button onClick={()=>setTab("partners")} style={{...BTN,background:C.blueChip,color:C.onSolid,border:"none"}}>Find partners →</button></div></div>:null}{logged?<div style={{fontSize:13,color:C.green,fontWeight:700,marginBottom:ROUTE_GAP}}>✓ In your logbook</div>:null}{/* The Conditions window is in SEASON on the Conditions tab (owner, 2026-12-02: one tab per question, each field once). */}{/* The list chips (Bulger #51...) moved into the route header (owner note, 2026-11-26), and the Share / Save / Log / Start a crew row took their place above every tab. */}{techStatsEl}{alpine?topoEl:null}{iceMix?<IceFormationLine activity={activity} reportsUnavailable={!!reportsUnavailable} onSeeReports={function(){setTab("conditions");}}/>:null}{/* WHAT IT TAKES sits right under the facts on a peak route (owner grilling, 2026-12-02: a mountaineering Overview answers "is this the right objective for ME?"): the experience, fitness and skills the climb asks for, held up against the viewer's profile. It was the Find tab's PARTNER REQUIREMENTS; Find now links here. */}{requirementsEl&&isValidElement(requirementsEl)?<div id="what-it-takes" data-route-id={String(route.id)} style={{marginTop:ROUTE_GAP}}>{cloneElement(requirementsEl as ReactElement<{title?:string}>,{title:"What it takes"})}</div>:null}{/* MERGE NOTE: the card renders when there is a description OR "About this peak", because
    geology has no other home — PeakMetadataPanel stopped rendering it, so gating this card on
    the description alone would leave routes.peak_metadata.geology populated and displayed
    nowhere. The GapNote still fires on a missing DESCRIPTION specifically, which is a
    different claim from a missing peak blurb. */}
{/* THE DESCRIPTION SITS UNDER THE FACTS, as its own section with a pencil on its heading (owner, 2026-11-11: "add route description below grade and rock type. Section it out more to allow more text when needed"). Long write-ups keep every paragraph and fold under Capped's Show more, so a Mountain Project-length description (3,000 characters over seven paragraphs on Outer Space) has room. */}{/* THE DESCRIPTION SECTION IS ALWAYS DRAWN, on every discipline (owner note 2026-11-25: "Not all routes have a description section ... show the sections ... even if there's no info"). It used to be drawn on a mountain route only when a description or the peak's blurb existed, titled "About the peak" when only the blurb did, so 99% of alpine routes had no description section to add to. */}{(route.overview||route.desc||_peakGeo)?<SL action={<EditIconButton onClick={()=>{openFix("overview");}} title={((route.overview||route.desc)?"Edit":"Write")+" the "+climbNoun(route)+" description"}/>}>{ClimbNoun(route)+" description"}</SL>:null}{(route.overview||route.desc||_peakGeo)?<Capped><div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:12}}>{(route.overview||route.desc)?renderProse(route.overview||route.desc,{fontSize:14,color:C.textSub,lineHeight:1.75}):<GapNote what={"No "+climbNoun(route)+" description yet"} why="Nobody has written up what this line actually climbs or how it goes." cta="Write the description" onFix={()=>{openFix("overview");}}/>}{_peakGeo?<div style={{marginTop:12,paddingTop:12,borderTop:"1px solid "+C.borderLight}}><div style={{...SUB_LABEL,marginBottom:4}}>About this peak</div>{splitParagraphs(_peakGeo).map((p,i)=><p key={i} style={{fontSize:14,color:C.textSub,lineHeight:1.7,margin:i===0?"0":"8px 0 0"}}>{p}</p>)}</div>:null}</div></Capped>:null}
{/* This CTA sent the climber to `beta`, and the gap it reports is on `overview||desc` — so
    writing the description could never clear the note, however many people answered it. The
    card above reads overview||desc and BETA is a separate section further down the page, so
    the two are different claims; the fix is to open the field the card actually reads. */}
      {(route.overview||route.desc||_peakGeo)?null:<EmptySection title={ClimbNoun(route)+" description"} what={"No "+climbNoun(route)+" description yet"} why="Nobody has written up what this line actually climbs or how it goes." cta="Write the description" editTitle={"Write the "+climbNoun(route)+" description"} onFix={()=>{openFix("overview");}}/>}{route.face?<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:12}}><div style={{...SUB_LABEL,marginBottom:3}}>FACE / WHERE ON THE PEAK</div><div style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>{route.face}</div></div>:null}{/* The Protection/Anchor card lived here. It moved to Plan without the Anchor half (no
        `routes.anchor` column existed then), and was removed there on 2026-10-23: the RACK card says it all. */}{/* AREA WARNINGS (0662): access and hazard warnings climbers raised on this climb's area or any area above it, while they run, each naming the area it was raised on. Directly above the climbers' recent-hazards banner: both answer "is anything wrong here now?". */}{USE_DB&&route.mountainId?<AreaWarningsBanner areaId={String(route.mountainId)} C={C} mb={13}/>:null}{rkFlagged.length?<button onClick={()=>{/* Lands ON the HAZARDS rows of the Reports tab, ringed for two seconds. They lived on Safety until 2026-12-02, when the owner made Safety answer one question (what can hurt me here, and what do I do if it goes wrong) and dated climber reports went to Reports, which already listed the same hazards with the same votes. */setTab("conditions");landOn("climber-hazards",C.amber);}} aria-label={((recentReporterCount(rkFlagged)===1?"A climber":"Climbers")+(rkFlagged.length===1?" reported a hazard recently: ":" reported "+rkFlagged.length+" hazards recently: "))+rkFlagged.slice(0,3).map(h=>h.label).join(", ")+". See them in Reports"} style={{display:"block",width:"100%",textAlign:"left",fontFamily:"inherit",background:C.amberBg,border:`1px solid ${C.amber}`,borderRadius:8,padding:"12px 12px",marginBottom:12,cursor:"pointer"}}><span style={{display:"flex",alignItems:"flex-start",gap:8}}><span aria-hidden="true" style={{flexShrink:0,display:"inline-flex",marginTop:1}}><ActionIcon name="alert" size={17} color={C.amber}/></span><span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:13,fontWeight:700,color:C.amber,lineHeight:1.35}}>{/* ANNOUNCE EVERY RECENT REPORT (owner, 2026-12-09): every hazard reported recently, listed in the route info or not — no claim about it */(recentReporterCount(rkFlagged)===1?"A climber":"Climbers")+(rkFlagged.length===1?" reported a hazard recently":" reported "+rkFlagged.length+" hazards recently")}</span><span style={{display:"block",fontSize:13,color:C.textSub,lineHeight:1.45,marginTop:3}}>{/* the RECENT reports: the line says "recently" (audit of #4344: "(5 reports)" with one of them recent) */rkFlagged.slice(0,3).map(h=>{const n=recentReportCount(h);return h.label+" ("+n+(n===1?" report)":" reports)");}).join(", ")+(rkFlagged.length>3?", and "+(rkFlagged.length-3)+" more":"")}</span></span></span><span style={{display:"flex",alignItems:"center",justifyContent:"center",gap:4,minHeight:40,marginTop:12,borderRadius:8,border:"1px solid "+C.amber,color:C.amber,fontSize:13,fontWeight:700}}>See them in Reports<span aria-hidden="true" style={{display:"inline-flex"}}><Chevron size={15} color={C.amber}/></span></span></button>:null}
        {route._dbAreaReadFailed&&!route._dbArea?<div style={{fontSize:13,color:C.textMuted,lineHeight:1.6,marginBottom:8}}>Couldn’t load this climb’s area — the peak, range and walk-in are missing until the connection returns.</div>:null}<Capped><PeakMetadataPanel route={enrichRoute(route)} C={C} ActionIcon={ActionIcon}/></Capped>{/* DATA CONFIDENCE (ProvenancePanel) and DATA QUALITY (DataQualityPanel, mounted from
        ClimbMatch.jsx) both sat on Overview and both answered "how complete/trusted is this
        route's data" — two boxes for one question, ahead of the route itself. Gaps are now
        reported only by the section that owns the missing field (GapNote), so the reader is
        told where to look instead of being told, twice, that there is somewhere to look. The "I'm at the base" check-in moved under the route map (BaseCheckinPanel). */}{/* CLIMB FIRST on a crag (owner, 2026-11-18): TOPO and BETA, then RACK and GEAR & SAFETY, DIFFICULTY, the pitches and descent, and only then the map and the way in. */}{cragOnly?<>{topoEl}{betaEl}</>:null}{/* RACK (PADS on a boulder) and GEAR & SAFETY moved to the crag Plan tab (owner, 2026-12-02: every discipline gets Plan, "how do I do it?"). */}{/* CONDITIONS (aspect, sun, season, wet, rock quality) sits on the Conditions tab when the route has one (owner, 2026-11-14: "remove the CONDITIONS section, we already have a conditions subtab"); aid has no such tab and keeps it here. */}{cragOnly&&!condTab?cragFactsEl("cond"):null}
        {/* The per-discipline safety advice boxes were removed as too generic; nothing to render inline here. */}
        {/* CONDITIONS & RECENT ACTIVITY left Overview (owner, 2026-12-02: one tab per question, each field once). Its recent hazards, conditions and Typical conditions are on the Reports tab, and "Recently climbed" is the trip-report list there. What stays is ONE line that says how fresh the reports are and goes there (ice and mixed have their own "is it in?" line). */}{(cragOnly||iceMix)?null:(()=>{const cc=ovCC;/* the card's recent-hazards line is the banner's own list (audit of #4344: it read tags only, and missed text and chip hazards the banner announced) */const hz=rkFlagged.map(h=>h.label);/* ALPINE: ONE LINE (owner grilling, 2026-12-09). When someone was last up there, how fresh that is and what they found, and the way to Reports, where the reports themselves and the typical picture live (its own tab again, owner 2026-12-16). A hazard reported lately stays on it, in red, so a fresh danger is never a tab away. MOUNTAINEERING AND SCRAMBLING take the same line since 2026-12-09 (owner: "do what you recommend" — one rule for every peak route, so a fresh hazard is named in red there too, not just counted). */{const _fr=cc&&cc.lastDate?(()=>{const dd=Math.floor((Date.now()-new Date(cc.lastDate as string).getTime())/86400000);return dd<=14?["Fresh",C.green]:dd<=60?["Recent",C.amber]:["Stale",C.red];})():null;const _tags=cc?((cc.recentCount?cc.recentTags:cc.topTags)||[]).slice(0,2).map(t=>t.tag):[];const _say=cc?(cc.lastDate?"Last report "+ago(cc.lastDate):(cc.reportCount+" report"+(cc.reportCount!==1?"s":"")))+(reportsUnavailable?" · couldn’t refresh":""):reportsUnavailable?"Couldn’t load this "+climbNoun(route)+"'s reports":"No reports yet";return <div data-cond-line="" {...clickable(()=>{setTab("conditions");scrollPageTop();})} style={{display:"flex",alignItems:"center",gap:12,minHeight:44,boxSizing:"border-box",background:hz.length?C.redBg:C.card,borderRadius:12,border:`1px solid ${hz.length?C.red+"55":C.border}`,padding:"12px 16px",marginBottom:ROUTE_GAP,cursor:"pointer"}}><div style={{flex:1,minWidth:0,fontSize:13,color:C.textSub,lineHeight:1.45}}><span style={{fontWeight:700,color:C.text}}>{_say}</span>{_fr?<span style={{fontWeight:700,color:_fr[1]}}>{" · "+_fr[0]}</span>:null}{_tags.length?<span>{" · "+_tags.join(" · ")}</span>:null}{/* the hazards are named once, in the banner above (review of #4344: this line repeated its list); the red edge stays */}</div><span style={{fontSize:13,fontWeight:700,color:C.blue,flexShrink:0}}>Reports →</span></div>;}return null;})()}{/* The climb, the way in and the map are the crag Plan tab's since 2026-12-02 (owner); Overview keeps what the climb IS. */}{cragOnly?diffEl:null}{(()=>{const ph=activity.flatMap(a=>(a.photos||[]).map(u=>({u,a})));if(!ph.length)return null;const nC=new Set(ph.map(x=>x.a.user)).size;/* A PREVIEW, not a gallery (owner, 2026-12-02: each field once): four thumbnails and a way to the Photos tab, which holds every photo. */return <div style={{marginBottom:ROUTE_GAP}}><SL action={<button type="button" onClick={()=>{setTab("photos");scrollPageTop();}} style={{minHeight:44,background:"transparent",border:"none",padding:0,cursor:"pointer",fontSize:13,fontWeight:600,color:C.blue,font:"inherit"}}>{"Photos · "+ph.length+" →"}</button>}>Photos from climbers</SL><PhotoRow items={ph.slice(0,4)}/><div style={{fontSize:12,color:C.textMuted,marginTop:4}}>{ph.length+" photo"+(ph.length!==1?"s":"")+" from "+nC+" climber"+(nC!==1?"s":"")}</div></div>;})()}<div style={{marginTop:12}}/>
        {cragOnly?null:diffEl}
        
        {cragOnly?null:<>{betaEl}{alpine?null:topoEl}</>}{/* PITCH-BY-PITCH and all of the rappel information moved to the Plan tab, which is where
    the approach, the descent and the rack already live. They were kept together on Overview
    because splitting a route's descent across two tabs is worse than either placement
    (151 routes split it, and 585 with a summary and no table showed nothing here at all —
    scripts/oneoff/count-rappel-shapes.mjs). That constraint is unchanged; both halves simply
    moved to the same tab as the rest of the plan rather than away from it. */}
        
        
{/* The `permits` / `permitUrl` pair used to render HERE, loose on Overview between the beta
    blocks and PAIRS WELL WITH, under no heading of any kind — a green banner with no label
    saying what it was, and on a route with permit text but no link, a bare 12px grey line
    with nothing to say it was about a permit at all. Meanwhile everything else about getting
    in past the gate — the permit name, the land manager, the pass, the closures, how to
    apply — sat in ACCESS & REGULATIONS on the PLAN tab, a tab away. Two permit surfaces on
    two different screens, one of them anonymous. It now renders inside that panel, beside
    the rest of what it is about. Do not put it back on Overview. */}
      {/* PAIRS WELL WITH links objectives into one trip — a second peak off the same camp. At a crag the climbs beside this one ARE the trip, and "More on" below already lists them, so crag routes (sport, trad, top-rope, aid, bouldering) do not get it (owner, 2026-10-14). */}{/* Crowds for a crag route (and sun and season when it has no Conditions tab), mounted by ClimbMatch.jsx; they come BEFORE "More on" so that list closes the page, right above Top contributors and the Discussion (owner, 2026-10-15). */}{cragOnly&&!condTab?condPanels:null}{cragOnly?null:<LinkUpsAndPairs route={route} onOpenRoute={onOpenRoute} notify={notify}/>}{/* LINK-UPS: the researched multi-peak trips this climb is a leg of (route_link_ups, lib/LinkUps.jsx). Same gate as PAIRS WELL WITH: alpine, mountaineering and scrambling only (owner, 2026-10-28). NOT in Capped: each link-up is its own dropdown, so a second "Show more" at the foot of the section was a fold over folds (owner, 2026-11-25). */}{/* ROUTE STATS: page views, sends, logged climbs, objectives, the star breakdown and sends by month (0353, lib/RouteStats.jsx). Above the log buttons, so "More on" still closes the page. */}{USE_DB?<RouteStats routeId={route.id} disc={catOf(route)} cragOnly={cragOnly} live={statsLive} onOpenPartners={function(){setTab("partners");}}/>:null}{/* No second Quick log / Full log row at the foot: the one at the top of Overview is enough (owner, 2026-11-14). */}{(()=>{const sibs=cragSibs.filter(x=>x.id!==route.id);/* A crag is not a peak, and bouldering calls its lines PROBLEMS (owner, 2026-10-21). */const sibNoun=catOf(route)==="bouldering"?"problems":"routes";const sibWhere=!cragOnly?"on this peak":catOf(route)==="bouldering"?"in this area":"at this crag";return <div id={"sibs-"+route.id} style={{marginTop:30,paddingTop:16,borderTop:"2px solid "+C.borderHi}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:3}}><div style={{fontSize:16,fontWeight:700}}>{(cragOnly?"More at ":"More on ")+mtn.name}</div>{sibs.length?<span style={{fontSize:12,color:C.textMuted}}>{(sibs.length+1)+" "+sibNoun}</span>:null}</div>{sibs.length?<div style={{height:8}}/>:<div style={{fontSize:12,color:C.textSub,marginBottom:12,lineHeight:1.5}}>{sibsUnavailable?"Couldn’t load the other "+sibNoun+" "+sibWhere+" — this is not a claim that there are none. Check your connection and try again.":sibsPending?"Checking for other "+sibNoun+" "+sibWhere+"…":cragOnly?("The only "+sibNoun.replace(/s$/,"")+" catalogued at "+mtn.name+" so far. Add the others as climbers find them, and they will collect here."):("The only route catalogued on "+mtn.name+" so far. As climbers log ascents, every line on the peak — other routes, ridges and variations — will collect here under the mountain.")}</div>}{(sibsExpand?sibs:sibs.slice(0,5)).map(sr=><div key={sr.id} {...clickable(()=>onOpenRoute&&onOpenRoute(sr))} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"8px 12px",marginBottom:ROUTE_GAP,cursor:"pointer"}}><div style={{width:40,height:40,borderRadius:8,overflow:"hidden",flexShrink:0}}><img loading="lazy" decoding="async" src={sr.cover} className="cover-x" alt="" onError={onImgErr(FALLBACK_COVER)} style={{width:"100%",height:"100%",objectFit:"cover"}}/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700}}>{sr.name}</div><div style={{fontSize:12,color:C.textSub,display:"flex",alignItems:"center",gap:4}}><DiscIcon d={catOf(sr)} size={11}/>{((CAT[catOf(sr)]||{}).label||catOf(sr))+(gradeLabel(sr)?" · "+gradeLabel(sr):"")}</div>{repN(sr)?<div style={{fontSize:11,color:C.green,fontWeight:700,marginTop:1}}>{"✓ "+repN(sr)+" report"+(repN(sr)!==1?"s":"")}</div>:null}</div><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></div>)}{sibs.length>5?<button onClick={e=>foldKeepingPlace(e,()=>setSibsExpand(x=>!x),sibsExpand)} style={{...BTN,width:"100%",border:"1px solid "+C.border,background:C.surface,color:C.blue}}>{sibsExpand?"Show fewer":"Show all "+(sibs.length+1)+" "+sibNoun}</button>:null}{/* WRONG PLACE for this climb (owner note, 2026-12): a claim only, read on the Review desk; it closes the list of what else is filed here. */}{USE_DB&&route.mountainId?<RouteWrongSpotButton route={{id:String(route.id),name:route.name,mountainId:String(route.mountainId)}} areaName={mtn.name||null} C={C}/>:null}</div>;})()}</div>;
}
