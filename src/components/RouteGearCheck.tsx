import type { Climb } from "../types/app.ts";
import { ropeworkFacts, ropeworkLevel } from "../../lib/ropework";
import { useContext } from "react";
import { ConfidenceCtx } from "../../lib/confidence.jsx";
import { C, RSL as SL } from "../../ClimbMatchCore.jsx";
import CardHead from "./CardHead.tsx";
import GapNote from "./GapNote.tsx";
import EditIconButton from "./EditIconButton.tsx";
import RouteRackBox from "./RouteRackBox.tsx";
import type { GearRoute, RouteRackBoxProps } from "./RouteRackBox.tsx";
import RouteGearEssentialsBox from "./RouteGearEssentialsBox.tsx";
import type { GearEssentialsRoute } from "./RouteGearEssentialsBox.tsx";
import GearSafetyCard from "./GearSafetyCard.tsx";
import { fitsPackingList } from "../../lib/gearFit";
import { rackLeftovers, isNoRackClass, rackForNoRackClass, isNoRopeClass } from "../../lib/rack";

/** The route fields the ropework card reads (ropeworkFacts reads the rest). */
export interface RopeworkRoute extends Pick<Climb, "discipline" | "ropeNote" | "descentText"> {
  beta?: string | null;
  pitchDetail?: Array<{ notes?: string | null; note?: string | null; anchor?: string | null; grade?: string | null }> | null;
}
export interface RouteGearCheckProps {
  route: GearRoute & GearEssentialsRoute & RopeworkRoute;
  /** The merged reports, for the rack beta. */
  activity?: RouteRackBoxProps["activity"];
  /** Opens the Reports tab from the rack beta. */
  onSeeReports?: RouteRackBoxProps["onSeeReports"];
  /** The rack to print instead of the discipline's default items. */
  rack?: RouteRackBoxProps["rack"];
  onEditRack?: RouteRackBoxProps["onEditRack"];
  onEditEssentials?: (() => void) | null;
  /** The route's own "what to bring" entries. */
  essentials?: string[] | null;
  /** The rack shown is the discipline's standard one, not this route's own. */
  rackGeneric?: boolean;
  /** A sport or trad route: the RACK card alone, with no stock packing list and no empty ropework prompt. */
  rackOnly?: boolean;
  onEditRopeNote?: (() => void) | null;
}

/* Moved verbatim from RouteDetail.jsx; only the types were added.
   WALK-IN: the crag's own approach (`areas.approach`, 0247) — the walk from the trail to the base,
   written once per crag and shown on every route there. Never roads, parking, permits or closures. */
export default function RouteGearCheck({route,activity,onSeeReports,rack,onEditRack,onEditEssentials,essentials,rackGeneric,rackOnly,onEditRopeNote}: RouteGearCheckProps){
  /* Mounted only OFF CRAG_CATS (alpine, mountaineering, ice, mixed, scrambling). It used to open with a
     `bouldering` return and a `sport` branch (a computed quickdraw note plus "Rack beta"), and neither
     could run: a crag route draws CragRack instead. The sport branch was also the second of two copies
     of the rack beta list, which is now RackBetaList, shared with CragRack. */
// `rope_note` is populated on 444 WA routes and had no reader of its own — it was appended
// in brackets to the "Rope — " rack bullet, which only exists when ropeType or a rope length
// is set, so 63 notes reached no screen at all. Same shape as descent_text (#707): the
// column was right, the reader was missing.
//
// The simul line is DERIVED FROM THE ROUTE'S OWN WORDS and says so. 108 WA routes already
// state it — "Most parties simul-climb much of the terrain and rope up only for the low-5th
// sections" (Black Peak NE Ridge) — but it is buried in `beta` (42) or a per-pitch note (80),
// where nothing surfaces it. It is deliberately NOT inferred from grade: "parties commonly
// simul-climb this" is a claim about a specific route, and deriving it from "4th class and
// long" would manufacture that claim on 415 routes at once.
// ROPEWORK holds three facts and no prose: the rope length, whether the pitches link, and whether the
// party simul-climbs (lib/ropework.js). The rope NOTE is not printed in full: its other sentences
// (rappel beta, gear, "no rope needed") have their own cards, and printing the note here repeated them.
function RopeworkBox({route,onEdit}: {route: RopeworkRoute; onEdit?: (() => void) | null}){
  const f=ropeworkFacts(route);
  /* The heading's chip says how sure the ROWS are: the weakest level of the fields they were quoted
     from (lib/ropework.js ropeworkLevel), not the rope note's alone. The pencil still edits the note. */
  const _cx=useContext(ConfidenceCtx);
  const _lv=_cx&&_cx.levels?ropeworkLevel(_cx.levels,f.keys):null;
  const headCx=_cx&&_cx.levels&&_lv?{..._cx,levels:{..._cx.levels,ropeNote:_lv}}:_cx;
  const any=!!(f.length||f.link||f.simul);
  /* Empty: a placeholder, where a rope is part of the route at all (not a scramble or a hike). */
  /* A STORED NOTE THAT STATES NONE OF THE THREE FACTS is shown as written (audit, 2026-12-25). The card said "No ropework
     notes yet. Nothing says what rope this needs" over a note that did (Mt. Hood's South Side: "Many parties climb unroped
     because a rope team without protection on the steep chutes can turn one slip into a team fall..."), and the note
     reached no screen. The three rows stay the rule wherever one of them can be read. */
  const _note=route&&route.ropeNote?String(route.ropeNote).trim():"";
  if(!any&&_note&&!["scrambling","hiking","scramble","hike","bouldering"].includes(route&&route.discipline as string))return <div data-ropework-note="" style={{background:C.card,borderRadius:12,padding:"12px 16px",border:`1px solid ${C.border}`,marginTop:12}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:3,gap:12}}><CardHead>ROPEWORK</CardHead>{onEdit?<EditIconButton onClick={onEdit} title="Edit the ropework note"/>:null}</div><div style={{fontSize:12.5,color:C.textSub,lineHeight:1.55,marginTop:6,overflowWrap:"anywhere"}}>{_note}</div></div>;
  if(!any)return (onEdit&&!["scrambling","hiking","scramble","hike","bouldering"].includes(route&&route.discipline as string))?<div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:`1px solid ${C.border}`,marginTop:12}}><CardHead style={{marginBottom:6}}>ROPEWORK</CardHead><GapNote what="No ropework notes yet" why="Nothing says what rope this needs, whether the pitches link, or whether parties simul-climb." cta="Add ropework notes" onFix={onEdit}/></div>:null;
  const row=function(label: string,value?: string | null){return <div style={{display:"flex",gap:12,fontSize:12.5,lineHeight:1.55,marginTop:6}}><div style={{width:112,flexShrink:0,color:C.textMuted}}>{label}</div><div style={{color:C.textSub,wordBreak:"break-word",overflowWrap:"break-word",minWidth:0}}>{value||"Not stated"}</div></div>;};
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:`1px solid ${C.border}`,marginTop:12}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:3,gap:12}}>
      <ConfidenceCtx.Provider value={headCx}><CardHead>ROPEWORK</CardHead></ConfidenceCtx.Provider>
      {onEdit?<EditIconButton onClick={onEdit} title="Edit the ropework note"/>:null}
    </div>
    {row("Rope length",f.length)}
    {row("Pitches link",f.link)}
    {row("Simul-climbing",f.simul)}
  </div>;
}
  /* One SECTION heading over the group: RACK, ROPEWORK and GEAR & ESSENTIALS are card titles, and
     without it the three cards ran on from WAYPOINTS above as if they were part of it. */
  /* rackLeftovers: what the rack sources name that is NOT rack (an ice axe filed in detailed_rack, a
     helmet in gear). routeRackFor keeps it out of RACK; it joins the packing list here so a route
     never loses something it states. mergeGearList dedupes it against the standard kit by item. */
  /* A Class 1-3 route (and any hike) has no RACK card at all (lib/rack.js isNoRackClass): no generic
     discipline rack, no "add the rack" placeholder. What its own record names as rack joins the
     packing list instead, so nothing it states is dropped. */
  const noRack=isNoRackClass(route);
  const ownRack=noRack?rackForNoRackClass(route):[];
  /* No ROPEWORK card on a Class 1-3 route that crosses no glacier (lib/rack.js isNoRopeClass): no rope
     placeholder, no rope length. A glacier walk keeps it, because it is crossed as a rope team. */
  const noRope=isNoRopeClass(route);
  /* The route's own packing entries, less the ones that say nothing here ("Route-appropriate protection", a crash pad
     off a boulder). */
  const own=(essentials||[]).concat(rackLeftovers(route)).concat(ownRack).filter(function(x: string){return fitsPackingList(x,String(route.discipline||""));});
  /* RACK ONLY on a sport or trad route (owner, 2026-12-02): no GEAR & ESSENTIALS card and no stock kit. What the
     route's OWN record names beyond the rack (its essentials, and the non-rack gear filed in a rack column) prints
     at the foot of the RACK card, so nothing the route states is dropped. ROPEWORK stays only when it has a fact
     to show: three rows quoted from the route, never an empty prompt. */
  if(rackOnly){const rf=ropeworkFacts(route);return <>{noRack&&!own.length?null:<RouteRackBox route={route} activity={activity} onEditRack={onEditRack} rack={rack} onSeeReports={onSeeReports} rackGeneric={false} alsoBring={own} ownOnly={true}/>}<GearSafetyCard route={route}/>{noRope||!(rf.length||rf.link||rf.simul)?null:<RopeworkBox route={route} onEdit={onEditRopeNote}/>}</>;}
  return <><SL>GEAR</SL>{noRack?null:<RouteRackBox route={route} activity={activity} onEditRack={onEditRack} rack={rack} onSeeReports={onSeeReports} rackGeneric={rackGeneric}/>}<GearSafetyCard route={route}/>{noRope?null:<RopeworkBox route={route} onEdit={onEditRopeNote}/>}<RouteGearEssentialsBox route={route} essentials={own} onEdit={onEditEssentials}/></>;
}
