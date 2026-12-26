import type { Climb, LogEntry } from "../types/app.ts";
import { C, SUB_LABEL, renderProse, RSL as SL, ROUTE_GAP, ago, rxOf, rappelReportsOf, uLenN, uLenUnit, uElev, isRecent, catOf, BASE_CHECKIN_CATS, CRAG_CATS } from "../../ClimbMatchCore.jsx";
import type { ReactNode, Ref } from "react";
import { Fragment } from "react";
import type { CalcInputs, CalculatorProps } from "./Calculator.tsx";
import type { ItineraryViewProps } from "./ItineraryView.tsx";
import type { RouteBreakdownProps } from "./RouteBreakdown.tsx";
import type { BaseCheckinPanelProps } from "./BaseCheckinPanel.tsx";
import type { RouteGearCheckProps } from "./RouteGearCheck.tsx";
import type { CragLocationCardProps } from "./CragLocationCard.tsx";
import type { CampingPanelProps } from "./CampingPanel.tsx";
import type { TrailheadCardProps } from "./TrailheadCard.tsx";
import type { SummitLegsCardProps } from "./SummitLegsCard.tsx";
import type { CragWalkInProps } from "./CragWalkIn.tsx";
import type { ApproachVariantsProps } from "./ApproachVariants.tsx";
import type { DescentLegStripProps } from "./DescentLegStrip.tsx";
import type { RappelTableProps } from "./RappelTable.tsx";
import type { TripProfileCardProps } from "./TripProfileCard.tsx";
import EditIconButton from "./EditIconButton.tsx";
import Capped from "./Capped.tsx";
import { accessCheckedLine, lapsedClosureLine, roadHasRows } from "../../lib/road";
import { roadReportsOf, ROAD_TONE } from "../../lib/roadReports.js";
import GapNote from "./GapNote.tsx";
import TrailheadCard, { trailheadInfo } from "./TrailheadCard.tsx";
import SummitLegsCard from "./SummitLegsCard.tsx";
import { _pmSays } from "../../lib/permitMention.js";
import AccessFold from "./AccessFold.tsx";
import CardHead from "./CardHead.tsx";
import CragWalkIn from "./CragWalkIn.tsx";
import ApproachVariants from "./ApproachVariants.tsx";
import EmptySection from "./EmptySection.tsx";
import { isPitched, breakdownRows } from "../../lib/breakdownRows.js";
import RouteBreakdown from "./RouteBreakdown.tsx";
import { gapPitches, _gapDist, gapTrack } from "../../lib/routeGaps.js";
import DescentLegStrip from "./DescentLegStrip.tsx";
import { descentBeta } from "../../lib/descentBeta.js";
import { rappelsAreNone, rappelNoteText, rappelHeadingCount, descentMentionsRappel } from "../../lib/rappelText.js";
import { pitchCountOf, multiPitchByLength, estPitchesByLength } from "../../lib/pitchCount.js";
import RappelTable from "./RappelTable.tsx";
import ItineraryView from "./ItineraryView.tsx";
import TripProfileCard, { tripProfilePertinent } from "./TripProfileCard.tsx";
import Calculator from "./Calculator.tsx";
import { campingGate } from "../../lib/campingGate.js";
import { fieldScope, scopeCtx } from "../../lib/fieldScope.js";
import { recShapeOf, OUTING_SHAPE_LABEL } from "../../lib/outing.js";
import CampingPanel from "./CampingPanel.tsx";
import { trackCoverage, trackCoverageCaveat, trackStubCaveat, waypointCaveat } from "../../lib/track";
import { _shortDist } from "../../lib/shortDist.js";
import CragLocationCard from "./CragLocationCard.tsx";
import BaseCheckinPanel from "./BaseCheckinPanel.tsx";
import { navTarget, navLinks } from "../../lib/navLinks";
import WaypointList from "./WaypointList.tsx";
import RouteGearCheck from "./RouteGearCheck.tsx";
import { routeRackFor, rackRows, DISC_RACK, isNoRopeClass, isRackOnlyDisc } from "../../lib/rack";
import { scrollBelowPinned } from "../../lib/pinnedTop.js";
import { parkingOf, walkInOf } from "../../lib/areaInherit.js";
import { sameProse } from "../../lib/fillerText.js";
import { safeHref } from "../../lib/safeUrl.js";

/** One row of the route's `road` block (GETTING THERE reads it). */
interface PlanRoad {
  name?: string | null;
  driveNote?: string | null;
  status?: string | null;
  seasonalGate?: string | null;
}
/** The route's `access` block; every row of ACCESS & REGULATIONS comes from it. */
interface PlanAccess {
  passRequired?: boolean | string | null;
  fees?: number | string | null;
  land_manager?: string | null;
  landManager?: string | null;
  closures?: string | null;
  closure?: string | null;
  seasonal?: string | null;
  permit?: string | null;
  rules?: string | null;
  group_limit?: number | null;
  parking_pass?: string | null;
  notes?: string | null;
}
/** One merged trip report, as the Plan body and the cards under it read it. */
export interface PlanActivity extends Pick<LogEntry, "date" | "user" | "avatar" | "text" | "tickType"> {
  scoutOnly?: boolean;
  cond?: { camps?: string[] | null } | null;
}
/** What the Plan body itself reads off the route; the children's own route types are intersected below. */
interface PlanOwnRoute extends Pick<Climb, "name" | "discipline" | "pitches" | "descentText"> {
  id: string;
  road?: PlanRoad | null;
  driveMinSLC?: number | null;
  access?: PlanAccess | null;
  permits?: string | null;
  permitUrl?: string | null;
  descent?: unknown;
  gpxPts?: unknown[] | null;
  /** Set when the line is the crag's shared walk in (areas.walkin_gpx, 0397), not this climb's own. */
  _walkIn?: "recorded" | "traced" | null;
  whatToBring?: RouteGearCheckProps["essentials"];
}
/** The route; only what the Plan body and the cards it mounts read. */
export type PlanRoute = PlanOwnRoute & TrailheadCardProps["route"] & SummitLegsCardProps["route"] & CragWalkInArea2 & ApproachVariantsProps["route"] & Parameters<typeof breakdownRows>[0] & RouteBreakdownProps["route"] & DescentLegStripProps["route"] & RappelTableProps["route"] & TripProfileCardProps["route"] & CalculatorProps["route"] & CampingPanelProps["route"] & CragLocationCardProps["route"] & BaseCheckinPanelProps["route"] & RouteGearCheckProps["route"] & ItineraryViewProps["route"];
/** The `_dbArea` and `approach` reads of the crag walk-in. */
type CragWalkInArea2 = NonNullable<CragWalkInProps["route"]>;

export interface RoutePlanTabProps {
  /** A crag line's RACK (PADS on a boulder) card and GEAR & SAFETY, built by RouteDetail; the crag order's "rack" section (2026-12-02). */
  cragRackEl?: ReactNode;
  /** The first heading's top margin is dropped when the body starts the tab; Overview passes none. */
  atTabTop?: boolean;
  /** The offline-save control under the map. */
  _mapOffline: ReactNode;
  /** The route map and elevation profile. */
  _routeMap: ReactNode;
  /** RECENT TRACKS & TRIP REPORTS: the route's reports and climbers' GPS tracks, one list (lib/RouteTracksPanel.jsx). */
  _tracksPanel: ReactNode;
  /** The merged trip reports. */
  activity: PlanActivity[];
  /** `activity` plus the private reports, anonymous (route_private_conditions). Read where a figure is counted or summed (the time estimate, the camps' slept-here counts, the RAPPELS answers) and by the road status line; never where a report's words are listed -- a private row carries no note, beta or name (route_private_conditions, 0508). Omitted, the shared reports alone. */
  condActivity?: PlanActivity[];
  baseQ: BaseCheckinPanelProps["q"];
  baseSpots: BaseCheckinPanelProps["spots"];
  calcInputs: CalcInputs;
  /** CLIMATE & SEASON, shown here only for a discipline with no Conditions tab. */
  climateEl: ReactNode;
  /** The page's comment actions; `canPost` false hides the pitch comment box. */
  commentApi: { canPost?: boolean; onAdd: RouteBreakdownProps["onCommentAdd"]; focusThread?: RouteBreakdownProps["focusThread"] } & NonNullable<RouteBreakdownProps["threadApi"]>;
  comments: RouteBreakdownProps["comments"];
  commentsUnavailable: RouteBreakdownProps["commentsUnavailable"];
  /** The crowds, sun and season panels the page mounts. */
  /** The route has a Conditions tab. */
  condTab: boolean;
  /** Renders one part of the crag's technical facts. */
  cragFactsEl: (part: string) => ReactNode;
  cragOnly: boolean;
  /** Which sections to draw, in order (PLAN_ORDER). Unset: the alpine Plan tab's order, or a crag's two lists end to end. */
  sections?: readonly PlanSection[];
  /** CROWDS & SOLITUDE (mounted by ClimbMatch.jsx), drawn after CAMPING & BIVY on the alpine Plan tab. */
  crowdsEl?: ReactNode;
  crewsForRoute: ItineraryViewProps["crewsForRoute"];
  dbPhotos: RouteBreakdownProps["dbPhotos"];
  /** Focuses a placed waypoint on the map by its index. */
  focusWaypoint: (index: number) => void;
  logged: boolean;
  mapWrapRef: Ref<HTMLDivElement>;
  /** The route's area; the fields the nav links and cards read. */
  mtn: CragLocationCardProps["mtn"] & { name?: string | null; lat?: number | string | null; lng?: number | string | null };
  myItin: ItineraryViewProps["myItin"];
  noWaypoints: boolean;
  notify: ItineraryViewProps["notify"];
  /** Uploads photos for a pitch; absent when the page has no upload path. */
  onAddPhotos?: ((files: File[], alts: string[], pitch: string | number) => unknown) | null;
  onSaveMyItin: ItineraryViewProps["onSaveMyItin"];
  onShareItinToCrew: ItineraryViewProps["onShareItinToCrew"];
  /** Opens the edit sheet at a section. */
  openFix: (section: string) => void;
  /** Opens the route's own CRAG in the area editor at a field (RouteDetail areaFactEdit); null where that area cannot be edited. */
  onEditArea?: ((field: string) => void) | null;
  /** The side rail renders the map instead when set. */
  railEl: ReactNode;
  route: PlanRoute;
  setCalcInputs: NonNullable<CalculatorProps["onCalc"]>;
  setFixFocusPitch: (pitch: number | null) => void;
  setFixPrefill: (prefill: { rack: { note: string } } | null) => void;
  setShowGpsModal: (open: boolean) => void;
  setTab: (tab: string) => void;
  who: BaseCheckinPanelProps["who"];
  onLogClimb?: BaseCheckinPanelProps["onLogClimb"];
}

/** ACCESS & REGULATIONS as label and value rows: the Plan tab draws them and the printed route sheet (lib/routeSheet.js) prints them. */
export function accessRows(route: Pick<PlanRoute,"id"|"access"|"permits"|"permitUrl">){const rx=rxOf(route.id);const dbA=route.access||{};const ac={...dbA,...rx.access};const passVal=ac.passRequired===true?"Yes":(typeof ac.passRequired==="string"?ac.passRequired:null);const feesVal=typeof ac.fees==="number"?("$"+ac.fees):ac.fees;/* DISPLAY prefers land_manager: it is the canonical field — 2,103 routes across just 80
   distinct values, "Agency (Ranger District) — Wilderness". landManager is legacy free prose:
   984 routes across 474 distinct values, a quarter of them over 110 chars, sometimes a whole
   sentence ("Most of the route ... lie within the ..."). 604 routes carry BOTH with different
   text, and the || order meant the prose always won and the canonical value was never seen. */
const landMgrVal=ac.land_manager||ac.landManager;const closuresVal=ac.closures||ac.closure||ac.seasonal;/* `permits`/`permitUrl` are TOP-LEVEL columns, not part of the `access` jsonb every other row here comes from — which is why they used to render on a different tab entirely. Kept as their own row rather than folded into ["Permit",ac.permit]: the two say different things and 67% of alpine routes carry both. `ac.permit` is the permit's NAME ("Mount Baker Climbing"); `route.permits` is how it actually works ("Free self-issue Mount Baker Wilderness permit or trailhead registration; no quota or fee"). Collapsing them with a `||` would drop one, which is the exact defect #741 fixed on the Trailhead row. When there IS a link the text renders inside it below, so it is not listed twice. */const _ownPermit=route.permits||null;const _ownPermitUrl=route.permitUrl||null;const rows=[["Permit",ac.permit],["Permit details",_ownPermitUrl?null:_ownPermit],["Fees",feesVal],["Seasonal closures",closuresVal],["Rules & limits",ac.rules],["Group size limit",ac.group_limit!=null?ac.group_limit+(ac.group_limit===1?" climber":" climbers"):null],["Land manager",landMgrVal],["Pass required",passVal],["Parking / entrance",ac.parking_pass],["How to apply",ac.notes]].filter(r=>r[1]);return {ac,rows,feesVal,ownPermit:_ownPermit,ownPermitUrl:_ownPermitUrl};}
/* planBody — the body of that closure of RouteDetail, lifted verbatim by extract-from-parent.mjs (closure mode);
   its parameters (atTabTop) and every binding it read from RouteDetail are props of the same name.
   Lifted verbatim from RouteDetail.jsx (PR60); only the types were added. */
export type PlanSection = "road" | "trailhead" | "access" | "map" | "waypoints" | "approach" | "climb" | "gear" | "rack" | "shape" | "profile" | "calc" | "itin" | "camp" | "crowds" | "parking" | "where" | "base" | "tracks";
/* THE ORDERS (owner, 2026-11-18). alpine: the Plan tab of an alpine, mountaineering or scrambling route,
   following the trip from the car. (Until 2026-12-02 a crag had no Plan tab and its Overview drew two halves,
   cragClimb + cragGetThere; both are gone, replaced by `crag` below.)
   "shape" draws nothing where TRIP PROFILE is drawn: the trip shape is that section's first row (2026-12-02). */
/* crag (owner, 2026-12-02: crags get a Plan tab too, in the SAME walking order as a peak): the drive, parking, access and
   the map, the walk in and the base, then the climb (breakdown, descent, rappels where multi-pitch), the RACK (PADS) with
   GEAR & SAFETY, camping where stored, crowds and recorded tracks. itin and shape keep their own gates and draw nothing
   on most crag lines. */
export const PLAN_ORDER: { alpine: readonly PlanSection[]; crag: readonly PlanSection[] } = {
  alpine: ["road", "trailhead", "access", "map", "waypoints", "approach", "climb", "gear", "shape", "profile", "calc", "itin", "camp", "crowds", "tracks"],
  crag: ["road", "parking", "access", "map", "approach", "where", "base", "climb", "rack", "camp", "itin", "shape", "crowds", "tracks"],
};
export default function RoutePlanTab({cragRackEl,onLogClimb,onEditArea,atTabTop,_mapOffline,_routeMap,_tracksPanel,activity,condActivity,baseQ,baseSpots,calcInputs,climateEl,commentApi,comments,commentsUnavailable,condTab,cragFactsEl,cragOnly,sections,crowdsEl,crewsForRoute,dbPhotos,focusWaypoint,logged,mapWrapRef,mtn,myItin,noWaypoints,notify,onAddPhotos,onSaveMyItin,onShareItinToCrew,openFix,railEl,route,setCalcInputs,setFixFocusPitch,setFixPrefill,setShowGpsModal,setTab,who}: RoutePlanTabProps){
  /* One body for every route's Plan tab: `sections` is PLAN_ORDER.alpine on a peak route and PLAN_ORDER.crag on a crag (owner, 2026-12-02: crags got a Plan tab; before that a crag's Overview drew this body in two halves). */
  const roadEl=()=><>{(function(){const road=route.road||{};let _rowN=0;function row(label: string,val: ReactNode){if(!val)return null;const first=_rowN++===0;return <div style={{padding:first?"0 0 8px":"8px 0",borderTop:first?"none":"1px solid "+C.borderLight}}><div style={{...SUB_LABEL,marginBottom:3}}>{label}</div><div style={{fontSize:13,color:C.text,lineHeight:1.5}}>{val}</div></div>;}
    const driveTxt=route.driveMinSLC?(route.driveMinSLC>=60?(Math.floor(route.driveMinSLC/60)+"h "+(route.driveMinSLC%60?route.driveMinSLC%60+"m ":"")+"from Salt Lake City"):(route.driveMinSLC+" min from Salt Lake City")):null;
    const has=roadHasRows(route.road)||!!driveTxt,th=trailheadInfo(route),pk=parkingOf(route);
    /* THE GAP SAYS ONLY WHAT IS MISSING (audit, 2026-12-25). "No driving directions yet — nothing says which road gets
       you here" stood over a TRAILHEAD card that gave the drive (410 climbs), and over a PARKING card with the lot's
       note or pin (113,000 crag climbs). With the drive in the card just below, there is no gap to report. */
    const gap: [string,string]|null=has||th.dir?null
      :pk&&pk.note?["No separate driving directions yet","What is on file about parking is just below."]
      :th.hasCoord?["No written directions yet","The "+(cragOnly?"parking":"trailhead")+" is pinned just below, so a maps app can take you there."]
      :["No driving directions yet","Nothing says which road gets you here, how long the drive is, or whether a gate or rough road stands in the way."];
    const checked=accessCheckedLine(route),lapsed=lapsedClosureLine([road.driveNote,road.status,road.seasonalGate,th.dir]);
    /* The rows are the catalog's, researched once. This line is what the last climber who drove in reported — the full list is ROAD CONDITIONS on the Reports tab. It shows with or without a road block. */
    const ls=roadReportsOf(condActivity||activity).find(function(r: {status?: string | null}){return r.status;});
    return <>{/* Points at `road`, not `approach`: every row in THIS panel comes from the road block (name / driveNote / status / seasonalGate), so the edit button used to open a form section that could not change a single line of what it sits beside. The overview panel above still opens `approach`, because that one mixes road and approach content. */}<SL first={atTabTop} action={<EditIconButton onClick={()=>{openFix("road");}} title="Edit road and driving information"/>} wp="Trailhead">GETTING THERE</SL>{has||checked||ls||lapsed?<Capped><div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:"1px solid "+C.border,marginBottom:ROUTE_GAP}}>{row("Drive time",driveTxt)}{row("Road / access point",road.name)}{row("Drive notes",road.driveNote)}{road.status?row("Road status",road.status+(road.seasonalGate?" — "+road.seasonalGate:"")):row("Seasonal gate",road.seasonalGate)}{lapsed?<div style={{marginTop:2,marginBottom:4,fontSize:12,color:C.amber,lineHeight:1.5}}>{lapsed}</div>:null}{checked?<div style={{marginTop:2,fontSize:12,color:C.textMuted,lineHeight:1.5}}>{checked}</div>:null}{ls?<div style={{marginTop:has||checked||lapsed?8:0,fontSize:12,color:C.textSub,lineHeight:1.5}}>{"Climbers reported: "}<b style={{color:ROAD_TONE(ls.tone)[0]}}>{ls.status}</b>{" · "+ago(ls.date)}</div>:null}</div></Capped>:null}{gap?<GapNote boxed what={gap[0]} why={gap[1]} cta="Add the drive" onFix={()=>{openFix("road");}}/>:null}</>;})()}{/* THE TRAILHEAD BELONGS BESIDE THE DRIVE, NOT ON TOP OF THE APPROACH PROSE. This card used
           to open the APPROACH section further down the tab, which put the place you are driving to
           several screens below the road that gets you there — and left APPROACH answering two
           questions at once (where does the walk start, and how does the walk go). GETTING THERE is
           the drive; this is the point it ends at; APPROACH is what you do on foot afterwards.
           IT REPLACES a standalone "Directions to trailhead" button that stood here, not merely
           joins it: that button resolved its destination through trailheadPoint() and so does this
           card's "Drive here", so the two were the same link. trailheadPoint never returns a point
           with a null lat (every branch goes through wpPlaced), so wherever the button rendered the
           card renders too and nothing is lost. */}</>;
  const accessEl=()=><>{(()=>{const {ac,rows,feesVal,ownPermit:_ownPermit,ownPermitUrl:_ownPermitUrl}=accessRows(route);/* An empty access block used to render NOTHING — no panel, no heading, and therefore no edit button, so the routes with no access information were exactly the routes on which nobody could add any. That is the shape [[per-section-gap-notices-replaced-page-banner]] exists for: say what is missing where it would have been, and offer the way to fix it. *//* EMPTY, the same drawer in the same place (owner note 2026-11-25: every section that matches the discipline is drawn, empty or not), holding the note that says what to add. */if(!rows.length&&!_ownPermitUrl)return <AccessFold summary="Nothing on file yet" onEdit={function(){openFix("access");}}><GapNote what="No access or permit information" why="Nothing on file says who manages this land, what pass the trailhead needs, or whether a permit is required." cta="Add what you know" onFix={function(){openFix("access");}}/></AccessFold>;/* Deliberately NOT landMgrVal — matching reads BOTH land-manager strings, display reads one.
   Neither key alone is a good haystack. Preferring the canonical land_manager loses links the
   legacy prose earned (13 lost, 5 moved: "Mount Rainier National Park" collapses to "National
   Park Service", the Enchantments permit area vanishes from Alpine Lakes routes). Preferring
   the legacy prose loses what only the canonical field says — Mount Torment, Challenger and
   Olympus are Park Service land and linked to NOTHING. The union loses neither, and on its own
   it would let 15 Mt. Baker boilerplate routes through to the wrong agency; PERMIT_PERIPHERAL
   above is what makes it safe. Measured together: 107 wrong links removed, 7 genuine park
   links gained, 1 moved. Do not "tidy" display and matching back into one expression. */
const _pmLm=((ac.land_manager||"")+" "+(ac.landManager||"")+" "+(ac.permit||"")+" "+(feesVal||"")).toLowerCase();/* Match the agency name only where it is ASSERTED, never where it is disclaimed. This haystack is land manager + permit + fees, and 1,282 WA routes carry the fees line "None - no climbing fee (National Forest, not Mount Rainier NP)". A bare /rainier/ test reads that as Rainier and sends a climber on a Snoqualmie or Index route to Mount Rainier's climbing-permit page - contradicting the very sentence it matched. 1,308 of the 1,941 routes showing a permit link were pointed at the wrong agency this way. Same defect the rack summary already guards with RACK_NEG ("ice screws are not worth carrying" must not advertise screws). */const _pmUrl=_pmSays(_pmLm,/enchantment/g)?["Enchantment Permit Area lottery — Recreation.gov","https://www.recreation.gov/permits/233273"]:_pmSays(_pmLm,/north cascades/g)?["North Cascades NP backcountry permits — nps.gov","https://www.nps.gov/noca/planyourvisit/permits.htm"]:_pmSays(_pmLm,/rainier/g)?["Mount Rainier climbing permits — nps.gov","https://www.nps.gov/mora/planyourvisit/climbing.htm"]:_pmSays(_pmLm,/olympic national park/g)?["Olympic NP wilderness permits — nps.gov","https://www.nps.gov/olym/planyourvisit/wilderness-reservations.htm"]:_pmSays(_pmLm,/recreation\.gov/g)?["Reserve on Recreation.gov","https://www.recreation.gov"]:null;const _accSummary=rows.map(function(r){return r[0];}).concat(_ownPermitUrl?["Permit link"]:[]).join(" · ");return <AccessFold summary={_accSummary} onEdit={function(){openFix("access");}}>{/* The pencil points at `access`, not `permit`. Every row here comes from the `access` block; `permit` is the separate top-level column, so this button opened a form section that could not change one line of what it labels. */}{rows.map(r=><div key={r[0]} style={{marginBottom:8}}><CardHead style={{marginBottom:8}}>{r[0]}</CardHead><div style={{fontSize:13,color:C.textSub,lineHeight:1.55}}>{r[1]}</div></div>)}{lapsedClosureLine([ac.closures,ac.closure,ac.seasonal,ac.notes])?<div style={{marginBottom:8,fontSize:12,color:C.amber,lineHeight:1.5}}>{lapsedClosureLine([ac.closures,ac.closure,ac.seasonal,ac.notes])}</div>:null}{/* The route's OWN permit link, rehomed here from Overview. It comes first because it is specific to this climb, where `_pmUrl` below is inferred from the land-manager string and only ever points at an agency's general permit page. `rel` gains `noopener` — the Overview copy had `noreferrer` alone, and while every current browser implies the one from the other, stating it is what the two other external links in this panel already do. */}{_ownPermitUrl?<a href={safeHref(_ownPermitUrl)} target="_blank" rel="noopener noreferrer" style={{display:"block",marginTop:8,padding:"9px 12px",background:C.greenBg,color:C.green,border:`1px solid ${C.greenDim}`,borderRadius:8,fontSize:13,fontWeight:700,textAlign:"center",textDecoration:"none"}}>{(_ownPermit||"Get the permit")+" →"}</a>:null}{_pmUrl?<a href={safeHref(_pmUrl[1])} target="_blank" rel="noopener noreferrer" style={{display:"block",marginTop:8,padding:"9px 12px",background:"transparent",border:"1px solid "+C.border,borderRadius:8,color:C.text,fontSize:13,fontWeight:700,textDecoration:"none",textAlign:"center"}}>{_pmUrl[0]+" →"}</a>:null}<div style={{fontSize:12,color:C.textMuted,marginTop:8,fontStyle:"italic"}}>Confirm current permits and closures with the land manager before you go.</div></AccessFold>;})()}</>;
  /* An area that stores the MINUTES but no walk-in text (22 crags, 2026-12-25) still says how long the walk is. */const _wArea=(route as CragWalkInArea2)._dbArea,_walkMin=cragOnly&&_wArea&&Number(_wArea.approachMin)>0?Math.round(Number(_wArea.approachMin)):null;
  /* ONE APPROACH SECTION, ONE CARD SHAPE (owner note 2026-12-25). On a crag the walk-in card leads; the climb's own
     paragraph goes INSIDE it, and is left out when it only repeats the crag's walk-in: 4,654 crag climbs printed
     the same paragraph twice, the second time in an unnamed box. With ways in of its own (68 trad and 15 sport
     climbs, Zig Zag among them) their cards follow under the same heading. */
  const _walk=cragOnly?walkInOf(route):null,_hasVars=Array.isArray(route.approachVariants)&&route.approachVariants.some(Boolean);
  const _ownProse=route.approach&&!(_walk&&(sameProse(route.approach,_walk.approach)||(_walk.first&&sameProse(route.approach,_walk.first.approach))))?String(route.approach):null;
  const approachEl=()=><>{/* The structured approaches come FIRST, then the long-form prose below. A climber
    choosing a way in wants the comparison (which one, what season, how long) before the
    narrative; the narrative is what you read once you have chosen. */}{_walk?<><SL action={<EditIconButton onClick={()=>{openFix("approach");}} title="Edit approach information"/>} wp="Approach">APPROACH</SL><div style={{marginBottom:12}}><Capped><CragWalkIn route={route} own={_hasVars?null:_ownProse} onEditOwn={()=>{openFix("approach");}}/></Capped></div></>:null}{/* A crag's WALK-IN (areas.approach) used to sit lower on Overview under its own "GETTING THERE"
     title — a second heading of that name once the Plan body moved to Overview, and beside a GapNote
     saying the walk was not written down when the crag's walk-in was right there. It renders here,
     in the approach slot, and the GapNote yields to it. */}{(_walk?_hasVars:(route.approach||_hasVars))?<Capped><ApproachVariants route={_walk&&!_ownProse?{...route,approach:null}:route} noHead={!!_walk} canAdd={fieldScope("approachVariants",scopeCtx(route,catOf(route)))} onEdit={()=>{openFix("approachVariants");}} onEditProse={()=>{openFix("approach");}}/></Capped>:_walk?null:<EmptySection title="APPROACH" what="No approach description" why={_walkMin!=null?"It is about "+_walkMin+" min on foot from the car. The way there is not written down yet.":"Getting from the trailhead to the start of the climbing is not written down yet."} cta="Describe the approach" onFix={()=>{openFix("approach");}}/>}{/* GATED ON THE WALK ITSELF — the prose or a way in — never on the trailhead alone. The old gate
           also admitted a route that merely had a trailhead, because a card underneath was the thing
           being shown; with that card at the top of the tab such a route would render the APPROACH
           heading over an empty box. It takes the GapNote above instead, which is true — the trailhead
           is on screen and the walk from it genuinely is not written down. */}{/* TURNAROUND and BAILOUT were removed from the app entirely (owner, 2026-10-07). The `turnaround` and
    `bail` columns stay in the database, unread. */}{/* Up, then down. PITCH-BY-PITCH sits after the approach and before the descent; the rappels
    follow the descent prose immediately below. There is no PROTECTION section here any more
    (owner note, 2026-10-23: "remove protection and just move that info to the rack section"):
    its one line — a cam range, a rack summary, or "N bolts · N+ quickdraws" — repeated the RACK
    card further down this tab, which lists the same cams and rack in full. The bolt count was the
    one fact only it carried, and it is a line in RACK now. Mountain Project prints one protection
    box per route, not two. */}
</>;
  const climbEl=()=><>{/* ONE SECTION FOR THE CLIMB (owner, 2026-12-16: "Should climbing route and route breakdown sections
    just be the same? I feel like it should be"). CLIMBING ROUTE (a few coarse sections) used to be
    drawn above ROUTE BREAKDOWN (every pitch and leg) with a hand-off line between them, and on a
    scramble both described the same ground. Every stored section was folded into pitch_detail, in
    the order the ground is climbed, so ROUTE BREAKDOWN is the one list and the one editor. */}
{route.discipline!=="bouldering"&&route.pitchDetail&&route.pitchDetail.length?<Capped><RouteBreakdown route={route} logged={logged} comments={comments} commentsUnavailable={commentsUnavailable} onCommentAdd={commentApi.canPost===false?null:commentApi.onAdd} threadApi={commentApi} focusThread={commentApi.focusThread} dbPhotos={dbPhotos} onAddPitchPhoto={onAddPhotos?function(files,n){return onAddPhotos(files,files.map(function(){return "";}),n);}:null} onEdit={(pIdx)=>{setFixFocusPitch(typeof pIdx==="number"?pIdx:null);openFix("pitchDetail");}}/></Capped>:(gapPitches(route)?<EmptySection title="ROUTE BREAKDOWN" what="No pitch-by-pitch breakdown" why={route.pitches+" pitches are listed, but none of them are described — no per-pitch grades, belays or crux."} cta="Add the pitches" onFix={()=>{openFix("pitchDetail");}}/>:(fieldScope("pitchDetail",scopeCtx(route,catOf(route)))&&route.discipline!=="bouldering"?<EmptySection title="ROUTE BREAKDOWN" what={isPitched(route)?"No pitch-by-pitch breakdown":"No route breakdown"} why={multiPitchByLength(route)?"No pitch count is on file, but at "+uElev(route.routeFt)+" this climb is longer than one rope reaches, so it takes more than one pitch (about "+estPitchesByLength(route)+" at 35 m each). Nothing describes them yet.":isPitched(route)?"Nothing records how many pitches this climbs or what each one asks of you.":"Nothing breaks this climb into its pitches or legs yet: where it gets steep, exposed or roped."} cta={isPitched(route)?"Add the pitches":"Describe the climbing"} onFix={()=>{openFix("pitchDetail");}}/>:null))}
{/* No DESCENT on a single-pitch sport, trad or top-rope line, or a boulder (owner, 2026-11-11: "We don't need descent section for sport, trad and bouldering routes on overview"): you lower off, walk off or step down, so the section was a blank or a stub. A MULTI-pitch sport or trad line gets it back (owner, 2026-11-18), and so does any crag line that already stores a descent, so it is shown whole and stays editable. The rule is the edit sheet's own (lib/fieldScope.js), so the section shows exactly where the sheet offers "Descent detail". Rappels below are unchanged. */}{!fieldScope("descentText",scopeCtx(route,catOf(route)))?null:(route.descent||route.descentText)?<div style={{marginBottom:ROUTE_GAP}}><SL action={<EditIconButton onClick={()=>{openFix("descentText");}} title="Edit descent information"/>}>DESCENT</SL><Capped><DescentLegStrip route={route} calc={calcInputs}/></Capped><Capped>{[["Descent",descentBeta(route)]].filter(x=>x[1]).map(x=><div key={x[0]} style={{background:C.card,borderRadius:12,padding:"12px 12px",marginBottom:8,border:`1px solid ${C.border}`}}><div style={{fontSize:12,fontWeight:700,color:C.blue,marginBottom:4}}>{x[0]}</div>{renderProse(x[1],{fontSize:13,color:C.textSub,lineHeight:1.7})}</div>)}</Capped></div>:(route.discipline==="bouldering"?null:<><DescentLegStrip route={route} calc={calcInputs}/><EmptySection title="DESCENT" what="No descent recorded" why="Nothing says how you get off this route." cta="Describe the descent" onFix={()=>{openFix("descentText");}}/></>)}{/* The rappel table and its prose/count summary, immediately after the descent they belong
    to. Both were on Overview; keeping them adjacent is what matters — see the note where
    they used to sit. */}
{(function(){
  /* What climbers who logged it said about the rappels. Shown UNDER the catalog's own
     account and never in place of its headline count. Shown even where the catalog says
     there are no rappels: a party that rapped is evidence the catalog should hear. */
  const crep=rappelReportsOf(condActivity||activity);
  const crepCard=crep?<div style={{background:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${C.border}`,marginTop:8}}><div style={{...SUB_LABEL,marginBottom:4}}>{"CLIMBERS REPORTED · "+crep.n+(crep.n===1?" report":" reports")}</div><div style={{fontSize:13,color:C.text,lineHeight:1.6}}>{[(crep.min===crep.max?crep.min:((crep.count as NonNullable<typeof crep.count>).value+" most often ("+crep.min+"–"+crep.max+")"))+" rappel"+(crep.min===crep.max&&crep.min===1?"":"s"),crep.longestM?"longest "+uLenN(crep.longestM)+" "+uLenUnit():null,crep.rope?crep.rope.value+(crep.rope.n>1?" ("+crep.rope.n+")":""):null].filter(Boolean).join(" · ")}</div>{crep.latest?<div style={{fontSize:12,color:isRecent(crep.latest)?C.textMuted:C.amber,marginTop:3}}>{"latest "+ago(crep.latest)}</div>:null}</div>:null;
  if(rappelsAreNone(route))return crepCard?<div style={{marginBottom:ROUTE_GAP}}><SL>RAPPELS</SL>{crepCard}</div>:null;
  const hasTable=!!(route.rappelDetail&&route.rappelDetail.length);
  const note=rappelNoteText(route);
  const heading=rappelHeadingCount(route);
  /* 245 routes store the summary as a bare digit and have no table. Printing that digit as
     the body under a heading that already says "3 rappels" gives a box whose whole content is
     "3" — the same emptiness the walk-offs had, one step along. Say what is missing instead. */
  const noteIsJustCount=!!note&&/^~?\s*\d+(?:\s*[-–]\s*\d+)?\s*x?$/.test(String(note).trim());
  const prose=(note&&!noteIsJustCount)?note:null;
  /* The station-by-station TABLE has its own row in the sheet; its pencil opened the one-line summary beside it (audit 2026-12-16). */const openEdit=function(){openFix(hasTable?"rappelDetail":"rap");};
  /* EMPTY IS A PLACEHOLDER, NOT AN ABSENCE — but only where rappelling is a question the route can
     have: not a boulder problem, not a walk-up, and not a single-pitch crag line (it lowers off). */
  /* No empty RAPPELS invitation on a Class 1-3 route that crosses no glacier (lib/rack.js isNoRopeClass): it is not roped, so there is no rappel to add. */if(!hasTable&&!heading&&!prose&&!crepCard)return (route.discipline!=="bouldering"&&!isNoRopeClass(route)&&!["scrambling","hiking","scramble","hike"].includes(route.discipline)&&(!cragOnly||pitchCountOf(route)>1||multiPitchByLength(route)))?<EmptySection title="RAPPELS" what={descentMentionsRappel(route)?"No rappel breakdown":"No rappel information"} why={descentMentionsRappel(route)?"The descent notes above mention rappelling, but how many raps, how long they are and what rope they need is not written down here.":"Nothing says whether you rappel off this, how many raps, or how long a rope they need."} cta="Add the rappels" onFix={openEdit}/>:null;
  return <div style={{marginBottom:12}}>
    {hasTable?<Capped><RappelTable route={route} onEdit={openEdit}/></Capped>:<>
      <SL action={<EditIconButton onClick={openEdit} title="Edit rappel information"/>}>{"RAPPELS"+(heading?" · "+heading:"")}</SL>
      <div style={{background:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${C.border}`}}><div style={{fontSize:13,color:C.textSub,lineHeight:1.7}}>{prose||"No per-rappel breakdown on file yet. The anchors, individual lengths and rope requirement are unrecorded."}</div></div>
    </>}
    {(hasTable&&note)?<div style={{background:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${C.border}`,marginTop:ROUTE_GAP}}><div style={{fontSize:13,color:C.textSub,lineHeight:1.7}}>{note}</div></div>:null}
    {crepCard}
  </div>;
})()}</>;
  /* The pieces below are drawn in two orders (owner, 2026-11-18). A crag keeps the order it has had; the alpine Plan tab (alpine, mountaineering, scrambling — no `part`) follows a trip from the car: the drive, the trailhead and the access rules, the map with its waypoints beside the approach, up and down, what to bring, how long it takes and where you sleep, then the crowds and the tracks other parties left. */
  const itinEl=()=><>{!cragOnly?<div style={{marginBottom:ROUTE_GAP}}><Capped><ItineraryView route={route} activity={activity} seasonOnConditions={true} onSeeSeason={()=>{setTab("forecast");setTimeout(()=>{if(typeof document!=="undefined"){const el=document.getElementById("seasonal-guidance");scrollBelowPinned(el,{behavior:"smooth"});}},60);}} onContribute={()=>{openFix("itinerary");}} onSeeReports={()=>{setTab("conditions");setTimeout(()=>{if(typeof document!=="undefined"){const el=document.getElementById("trip-reports-section");scrollBelowPinned(el,{behavior:"smooth"});}},60);}} myItin={myItin} onSaveMyItin={onSaveMyItin} crewsForRoute={crewsForRoute} onShareItinToCrew={onShareItinToCrew} notify={notify}/></Capped></div>:null}{/* CLIMATE & SEASON lives on the Conditions (`forecast`) tab (owner note 2026-10-24), after the
    forecast: it is the weather a climber should EXPECT, read beside the weather coming. It sat here
    on Plan (and on a crag's Overview) since #2049; it renders here now only for a discipline with
    no Conditions tab, so no route loses it. */}{condTab?null:climateEl}</>;
  const profileEl=()=><>{/* NOT Capped (owner, 2026-12-24: "I don’t think trip profile section needs a dropdown"). */!cragOnly?<TripProfileCard route={route} calc={calcInputs} shapeRow={tripProfilePertinent(route)?shapeRowEl():null} onEditWaypoints={()=>{openFix("waypoints");}} onEditTiming={()=>{openFix("timing");}}/>:null}</>;
  const shapeRowEl=()=><>{/* TRIP SHAPE (owner, 2026-11-18): out and back, loop or point to point decides how Full trip time and the distance tile count the walk, and the edit sheet offers it on every mountain discipline, so the Plan tab names it — and says when it is not on file — instead of using it unseen. Since 2026-12-02 (owner: the box "needs a better placement", with padding and spacing) the row is the FIRST ROW of TRIP PROFILE, whose legs up and down are the shape, right above Full trip time; shapeEl below draws it as its own section only where there is no TRIP PROFILE to sit in. */}{fieldScope("outingShape",scopeCtx(route,catOf(route)))?(()=>{const _shp=recShapeOf(route);const _shpLbl=_shp?(OUTING_SHAPE_LABEL as Record<string,string>)[_shp]||null:null;return <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 12px",marginBottom:8}}><div><div style={SUB_LABEL}>TRIP SHAPE</div><div style={{fontSize:13,color:_shpLbl?C.text:C.textMuted,fontStyle:_shpLbl?"normal":"italic",marginTop:2}}>{_shpLbl||"Not on file yet"}</div></div>{_shpLbl?<EditIconButton onClick={()=>{openFix("outingShape");}} title="Edit the trip shape"/>:<button onClick={()=>{openFix("outingShape");}} style={{background:"none",border:"none",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer",padding:"8px 0",minHeight:44}}>Add the trip shape</button>}</div>;})():null}</>;
  const shapeEl=()=>!cragOnly&&tripProfilePertinent(route)?null:(()=>{const row=shapeRowEl();return fieldScope("outingShape",scopeCtx(route,catOf(route)))?<div style={{marginTop:ROUTE_GAP,marginBottom:ROUTE_GAP}}><SL>TRIP SHAPE</SL>{row}</div>:null;})();
  const calcEl=()=><>{!cragOnly?<Calculator route={route} activity={condActivity||activity} calc={calcInputs} onCalc={setCalcInputs} onEditTiming={()=>{openFix("timing");}}/>:null}</>;
  const campEl=()=><>{/* CAMPING & BIVY, moved off the Safety tab (see the note on the safety line). It sits directly
    after the time estimate because the two answer one question together — how long this takes,
    and where you stop if it takes longer. SCRAMBLING is in the gate: it was the one discipline
    excluded before, and a scramble that overruns benights a party exactly like an alpine route.
    Gated on campingGate(), which is catOf() PLUS "trad is alpine when it climbs a peak" — catOf()
    folds `rock` into trad/sport first, and a big alpine rock route carries `trad` by convention here. */}{campingGate(route)?<CampingPanel route={route} calc={calcInputs} activity={condActivity||activity} onEdit={()=>{openFix("bivy");}}/>:null}</>;
  const mapHeadEl=<SL action={<EditIconButton onClick={()=>{/* On a crag the pin this pencil names is the CRAG'S parking pin: the same row the parking card's pencil opens (audit 2026-12-16; "waypoints" is out of scope on a crag whose area takes the pin, so the sheet opened at the top). */if(cragOnly&&onEditArea)onEditArea("parking_pin");else openFix("waypoints");}} title={cragOnly?"Edit the parking pin":"Edit waypoints and route information"}/>}>{cragOnly?"CRAG MAP":"ROUTE TRACK"}</SL>;
  const mapInnerEl=()=><>{/* A crag climb summits nothing, so its map is not a route track: it shows WHERE the crag is and where to park, plus the walk in from parking to the base (on to this climb's start when it sits apart from the main wall) once someone shares one. The climb itself is never drawn. The parking pin lives in CragLocationCard below. */}{cragOnly&&!gapTrack(route)?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>{"The line is the walk in"+(route._walkIn==="traced"?", traced on the map (not a GPS recording)":"")+"."}</div>:null}{(function(){const _cov=trackCoverage(route.gpxPts,route.waypoints);return _cov?<div style={{fontSize:12,color:C.amber,lineHeight:1.5,marginBottom:8}}>{trackCoverageCaveat(_cov,_gapDist)}</div>:null;})()}{(function(){const _stub=trackStubCaveat(route.gpxPts,route.waypoints,_shortDist);return _stub?<div style={{fontSize:12,color:C.amber,lineHeight:1.5,marginBottom:8}}>{_stub}</div>:null;})()}{railEl?null:<div ref={mapWrapRef}>{_routeMap}{_mapOffline}</div>}{/* OPEN IN NAVIGATION APP sits right under the map it hands off from (owner, 2026-11-11); it used to close the section, below the trip reports. */}{(function(){const _nav=navTarget(route,mtn);if(!_nav)return null;/* EACH ROW IS A 44px TARGET (mobile audit, 2026-12-23): the rows were 32px and stacked with no space between them, so a thumb between two apps opened either. The two links of an app row (Web map, Open app) carry the same height. */const _row={display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,minHeight:44,boxSizing:"border-box" as const,borderBottom:`1px solid ${C.borderLight}`};const _go={fontSize:12,color:C.blue,fontWeight:600,textDecoration:"none",padding:"16px 8px",margin:"0 -8px"};return <div style={{marginTop:12,background:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${C.border}`}}><CardHead style={{marginBottom:8}}>OPEN IN NAVIGATION APP</CardHead>{navLinks(_nav,(mtn&&mtn.name)||route.name).map(function(a){return a.app?<div key={a.n} style={_row}><span style={{fontSize:13,color:C.textSub}}>{a.n}</span>{" "}<span style={{display:"flex",alignItems:"center",gap:12}}><a href={safeHref(a.href)} target="_blank" rel="noreferrer" aria-label={a.n+" web map, at this climb"} style={{..._go,color:C.textMuted,fontWeight:500}}>Web map</a>{" "}<a href={safeHref(a.app)} aria-label={"Open app, this climb in "+a.n} style={_go}>Open app →</a></span></div>:<a key={a.n} href={safeHref(a.href)} target="_blank" rel="noreferrer" aria-label={a.n+", open this climb there"} style={{..._row,textDecoration:"none"}}><span style={{fontSize:13,color:C.textSub}}>{a.n}</span>{" "}<span style={_go}>Open →</span></a>;})}</div>;})()}</>;
  const parkingEl=()=><>{cragOnly?<Capped><CragLocationCard route={route} mtn={mtn} onEditParking={onEditArea?()=>{onEditArea("parking_pin");}:()=>{openFix("waypoints");}} onEditRoutePin={()=>{openFix("waypoints");}}/></Capped>:null}</>;
  const whereEl=()=><>{cragOnly?<div style={{marginTop:ROUTE_GAP}}>{cragFactsEl("location")}</div>:null}</>;
  /* BASE OF THE CLIMB follows WHERE IT STARTS, which names the same spot in words (owner, 2026-11-18). */
  const baseEl=()=><>{BASE_CHECKIN_CATS.includes(catOf(route))?<BaseCheckinPanel route={route} who={who} spots={baseSpots} q={baseQ} onLogClimb={onLogClimb} logged={logged}/>:null}</>;
  const tracksEl=()=><><div data-section="tracks" style={{marginTop:16}}><SL>Recorded tracks</SL>{_tracksPanel}{/* The no-trail note belongs to this section (owner, 2026-11-11: combine recent tracks with the section above). The route's Download GPX moved up beside Save map offline, under the map (owner, 2026-11-13). */}{gapTrack(route)?(cragOnly?<GapNote boxed mt={10} what="No trail to the crag yet" why="Nobody has shared the walk in from parking. Know the way? Trace it on the map (it can follow mapped footpaths), or add a recording from your phone or watch." cta="Add the trail" onFix={()=>setShowGpsModal(true)}/>:<GapNote boxed mt={10} what="No recorded GPS track" why="There is no line on this map to follow — just the waypoints, if any were added. Recorded a GPX up here?" cta="Submit a track" onFix={()=>setShowGpsModal(true)}/>):null}</div></>;
  const waypointsEl=()=><>{noWaypoints?null:<div style={{marginTop:12}}><SL action={<EditIconButton onClick={()=>{openFix("waypoints");}} title="Edit waypoints"/>}>WAYPOINTS</SL>{(function(){const _wpCav=waypointCaveat(route.id,route.waypoints);return _wpCav?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>{_wpCav}</div>:null;})()}{<Capped><WaypointList waypoints={route.waypoints} onFocus={focusWaypoint} emptyCopy={"No named waypoints yet. The track above is a raw GPS line with no key points marked. Add the trailhead, camps, junctions and summit to unlock a turn-by-turn list here and per-point weather forecasts on the Safety tab."} onAdd={function(){openFix("waypoints");}}/></Capped>}</div>}</>;
  /* A SPORT OR TRAD ROUTE SHOWS ITS RACK AND NOTHING ELSE (owner's note, 2026-12-02: "For sport and trad routes, remove gear
     and essentials section. Just keep rack. Also rack is generic for every route."). At a crag that was already so (CragRack).
     But catOf() reads a trad line that climbs a PEAK as alpine, so that page mounted this GEAR group: the alpine stock rack
     ("Light rack: cams #0.3-#2") on every such route, and the whole GEAR & ESSENTIALS packing list. isRackOnlyDisc asks
     the route's OWN discipline, so those pages now draw the route's own rack, or the add-the-rack prompt inside the card. */
  const _rackOnly=isRackOnlyDisc(route);
  const gearEl=()=><>{!CRAG_CATS.includes(catOf(route))?<RouteGearCheck route={route} activity={activity} rackOnly={_rackOnly} rack={routeRackFor(route)||((rackRows(route).length||_rackOnly)?[]:((DISC_RACK as Record<string, typeof DISC_RACK["sport"]>)[catOf(route)]||[]))} rackGeneric={!_rackOnly&&!routeRackFor(route)&&!rackRows(route).length} essentials={route.whatToBring} onEditEssentials={function(){openFix("whatToBring");}} onEditRopeNote={function(){openFix("ropeNote");}} onEditRack={cur=>{setFixPrefill(cur?{rack:{note:cur}}:null);openFix("rack");}} onSeeReports={()=>{setTab("conditions");setTimeout(()=>{if(typeof document!=="undefined"){const el=document.getElementById("trip-reports-section");scrollBelowPinned(el,{behavior:"smooth"});}},60);}}/>:null}</>;
  /* EVERY SECTION BY NAME, and the page draws a LIST of names (owner, 2026-11-18). The orders themselves are
     PLAN_ORDER, exported above, so reading or changing what a page shows first is editing one list, never a
     branch of this return. The missing-rack prompt is drawn INSIDE the RACK card (RouteRackBox), not as a
     section of its own: it used to sit above GEAR, apart from the rack it was about (owner, 2026-12-02). */
  const SECTIONS: Record<PlanSection, () => ReactNode>={
    road:roadEl,
    /* NOT Capped (owner, 2026-12-16: "Don't have a show more dropdown on trailhead section on the plan tab of routes just show it all there"). */
    trailhead:()=><><TrailheadCard route={route} onEdit={()=>{openFix("approach");}}/><SummitLegsCard route={route} calc={calcInputs}/></>,
    access:accessEl,
    map:()=><>{mapHeadEl}<div style={{marginBottom:12}}>{mapInnerEl()}</div></>,
    waypoints:waypointsEl,
    approach:approachEl,
    climb:climbEl,
    gear:gearEl,
    rack:()=>cragRackEl||null,
    shape:shapeEl,
    profile:profileEl,
    calc:calcEl,
    itin:itinEl,
    camp:campEl,
    crowds:()=>crowdsEl||null,
    parking:parkingEl,
    where:whereEl,
    base:baseEl,
    tracks:tracksEl,
  };
  const order=sections||(cragOnly?PLAN_ORDER.crag:PLAN_ORDER.alpine);
  return <div>{order.map(function(k){return <Fragment key={k}>{SECTIONS[k]()}</Fragment>;})}</div>;
}
