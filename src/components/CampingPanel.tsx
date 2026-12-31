import { campSites, campReportsOf, campNightPlan, campPrimaryIndex, campsMainFirst, campWalkIn } from "../../lib/camps.js";
import { planTimes } from "../../lib/planTimes.js";
import { tripProfile } from "../../lib/tripProfile.js";
import { tripLegGeometry } from "../../lib/tripLegs.js";
import { C, ROUTE_GAP, shortDate, RSL as SL } from "../../ClimbMatchCore.jsx";
import EditIconButton from "./EditIconButton.tsx";
import GapNote from "./GapNote.tsx";
import OvernightPermit from "./OvernightPermit.tsx";
import CampSite from "./CampSite.tsx";
import NightByNight from "./NightByNight.tsx";
import Capped from "./Capped.tsx";
import type { CampRow } from "./CampSite.tsx";

export interface CampingPanelProps {
  /** The route; campSites() reads its bivy rows and OvernightPermit its permit fields. */
  route: Parameters<typeof campSites>[0] & Parameters<typeof OvernightPermit>[0]["route"] & { itinerary?: { days?: unknown } | null };
  /** Opens the camping editor; none means the climber cannot edit. */
  onEdit?: (() => void) | null;
  /** The Full trip time settings (pace, pack, party), for walk-in times. */
  calc?: Parameters<typeof planTimes>[1];
  /** The route's trip reports, for "slept here" counts. */
  activity?: { date?: string | null; cond?: { camps?: string[] | null } | null }[] | null;
}

/* CAPACITY, WATER and PERMIT are PROSE, and they used to render as CHIPS. Measured on the live
   catalog: median 130 / 136 / 297 characters, up to 1,386 — so 5,001 / 5,008 / 5,020 of 5,083
   sites carried a paragraph inside a rounded pill. That is the failure CLAUDE.md already records
   for `season` (a window that got a 232-char explanation) and `grade` (a grade that got a
   qualifier): enrichment prose written into a DISPLAY field. The repair is the one those two
   took — defend it on the READ side. The pill is gone and the prose renders as a labelled block
   inside the disclosure, which is the right shape for a paragraph.
   Exported because this is the half a static guard can actually prove: whether the prose is
   SELECTED for display is a pure question; whether a tap reveals it is a browser one.
   Moved verbatim from RouteDetail.jsx; only the types were added. */
export default function CampingPanel({route,onEdit,calc,activity}: CampingPanelProps){
  const sites=campSites(route);
  const _days=(route&&route.itinerary&&Array.isArray(route.itinerary.days))?route.itinerary.days.length:0;
  const slept=campReportsOf(sites,activity);
  /* The walk to a camp is the time the other sections print for it, so both are read here (campWalkIn). */
  const times=planTimes(route,calc),profile=tripProfile(route,times,tripLegGeometry(route),calc);
  /* NIGHT BY NIGHT prints each planned camp's reason; a card whose camp is in it does not print it again. */
  const plan=campNightPlan(sites,_days);
  const inPlan=new Set<CampRow>();plan.forEach(function(r){if(r.main)inPlan.add(r.main);r.alts.forEach(function(a: CampRow){inPlan.add(a);});});
  /* The camps trip reports name that this list lacks: the climber's answer coming back as a gap to fill. */
  const named=slept.extra.length?<div style={{background:C.surface,border:"1px dashed "+C.amber+"66",borderRadius:12,padding:"12px 12px",marginTop:sites.length?ROUTE_GAP:0,marginBottom:sites.length?0:ROUTE_GAP}}>
    <div style={{fontSize:12,fontWeight:800,color:C.amber,letterSpacing:0.6}}>{"NAMED IN TRIP REPORTS · NOT LISTED YET"}</div>
    <div style={{fontSize:12,color:C.textMuted,lineHeight:1.45,marginTop:2,marginBottom:8}}>{"Climbers logged a night at these. Know the spot? Add it with its height, water and permit."}</div>
    {slept.extra.slice(0,6).map(function(x){return <div key={x.name} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:12,padding:"4px 0",borderTop:"1px solid "+C.borderLight}}><span style={{fontSize:13,fontWeight:700,color:C.text,minWidth:0,wordBreak:"break-word"}}>{x.name}</span><span style={{fontSize:12,color:C.textSub,flexShrink:0}}>{x.n+" report"+(x.n===1?"":"s")+(x.last?" \u00b7 "+shortDate(x.last):"")}</span></div>;})}
    {onEdit?<button onClick={onEdit} style={{marginTop:8,padding:"8px 12px",background:C.card,color:C.blue,border:"1px solid "+C.border,borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>{"Add a camp"}</button>:null}
  </div>:null;
  /* campingGate() already decided this route is one you might sleep on, so empty is a placeholder. */
  if(!sites.length)return <div style={{marginBottom:ROUTE_GAP}}><SL action={onEdit?<EditIconButton onClick={onEdit} title="Edit camping and bivy sites"/>:null} wp="Campsite">CAMPING & BIVY</SL>{named}<GapNote boxed what="No camps or bivy sites yet" why="Nothing says where parties sleep on the approach or the route." cta="Add a camp or bivy" onFix={onEdit}/></div>;
  /* A SECTION heading (SL), not a card heading: this is a planner section in its own right, the
     peer of ROUTE TRACK and RAPPELS beside it, and SL's top margin is what separates it from the
     climate block above — inside a card it sat flush against it and read as part of it. Each site
     is its own card, so the section is not wrapped in one: a card of cards just nests borders. */
  return <div style={{marginBottom:ROUTE_GAP}}>
    <SL action={onEdit?<EditIconButton onClick={onEdit} title="Edit camping and bivy sites"/>:null} wp="Campsite">{"CAMPING & BIVY · "+sites.length}</SL>
    <OvernightPermit route={route}/>
    <NightByNight plan={plan} dayCount={_days}/>
    {/* Capped HERE, around the sites only. It used to wrap the whole panel, and the intro (since
        removed) plus the permit panel filled the 400px a capped block shows — so the first thing under "Show more"
        was every actual camp, and the section read as a permit and nothing else. */}
    {(function(){
      /* ONE list: the camp most parties sleep at FIRST (campsMainFirst; owner 2026-12-16), then the
         rest in the order the walk in reaches them (campRouteOrder, applied by campSites). Each card
         keeps its walk-order index, so "on from" still names the site before it on the trail. Every
         card starts collapsed (CampSite). The main camp and every site down to it in walking order
         sit outside the cap (owner note 2026-11-26), as before; only the order changed. */
      const top=Math.max(0,campPrimaryIndex(sites,slept.by));
      const one=function(i: number){const b=sites[i] as CampRow;return <CampSite key={i} b={b} i={i} hideWhy={inPlan.has(b)} walkIn={campWalkIn(route,b,calc,times,profile)} dayCount={_days} slept={slept.by.get(i)} prev={i?sites[i-1]:null}/>;};
      const order=campsMainFirst(sites,slept.by);
      const head=order.filter(function(i: number){return i<=top;}).map(one);
      const rest=order.filter(function(i: number){return i>top;}).map(one);
      return <>{head}{rest.length?<Capped>{rest}</Capped>:null}</>;
    })()}
    {named}
  </div>;
}
