import { noteBox } from "../../lib/accents.js";
import { catOf, C, enrichRoute, CRAG_CATS } from "../../ClimbMatchCore.jsx";
import { routeTerrain, saysNotApplicable } from "../../lib/terrain";
import { routeKw, hintStates, HAZ_KW, _hits } from "../../lib/routeKw.js";
import { flaggedFrom, recentReporterCount, withoutRoadTags } from "../../lib/climberHazards.js";
import { knownHazards } from "../../lib/hazards";
import { avyCenterFor } from "../../lib/avyCenter.js";
import { headerValue } from "../../lib/headerValue.js";
import CragSafetyNotes from "./CragSafetyNotes.tsx";
import CardHead from "./CardHead.tsx";
import Capped from "./Capped.tsx";
import EditIconButton from "./EditIconButton.tsx";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import GapNote from "./GapNote.tsx";
import { climbNoun } from "../../lib/discLabels.js";
import { EditIconButton as AreaEditIconButton } from "../../lib/areaChrome";
import { monthRank } from "../../EnrichmentPanels";
import { safeHref } from "../../lib/safeUrl.js";

// function the merge removed — so it sent a reader looking for a structure that no longer
const ENV_HAZ_RE=/raptor|nesting closure|nesting season|bear activity|black bear|grizzly|mountain goat|rattlesnake|tick season|poison oak|poison ivy|wasp nest|hornet|hunting season|elk rut/i;
// on this route: reporting a bad bolt or anchor on a sport climb.
export interface SafetyMatrixProps {
  /** The route; reads its hazard fields and trip reports, and terrain/catOf/enrichRoute read the rest. */
  route: {
    id: string;
    /** bouldering calls its line a PROBLEM (lib/discLabels climbNoun) */ discipline?: string | null;
    activity?: { date?: string | null }[] | null;
    hazards?: string[] | null;
    /** One string or a list. */
    objHaz?: string[] | string | null;
    watchOut?: string[] | string | null;
  };
  /** The merged trip reports (seed + yours + every climber's); none means the route's own. */
  activity?: { date?: string | null }[] | null;
  /** The area the route hangs under; its avalanche zone labels the forecast card and its centre is linked. */
  mountain?: { avyZone?: string | null; areaType?: string | null; parentId?: string | null; region?: string | null } | null;
  /** Opens the Conditions tab (Reports merged into it) at its HAZARDS, where climber-reported hazards are listed and voted on; none means the one-line summary is not a link. */
  onSeeReports?: (() => void) | null;
  /** Opens the hazards editor, optionally prefilled; none means the climber cannot edit hazards. */
  onOpenHazards?: ((seed?: string | string[]) => void) | null;
  /** Opens the editor on a named field (seasonalHazards). */
  onEdit?: ((field: string) => void) | null;
}

/* Moved verbatim from RouteDetail.jsx (PR58); only the types were added. */
export default function SafetyMatrix({route,activity,mountain,onSeeReports,onOpenHazards,onEdit}: SafetyMatrixProps){
  const cat=catOf(route);/* The avalanche panel used to appear for every ice/mixed/alpine/mountaineering route with an
   avy zone on its area. A dry summer rock climb sits in a zone too, and printing a forecast
   block for it reads as a hazard the route does not have — SEWS's own row says as much
   ("N/A - non-glaciated summer rock route"). */
const avyRelevant=["ice","mixed","alpine","mountaineering","scrambling"].includes(cat)&&routeTerrain(route).avalanche!=="no";/* `activity` is the merged list (seed + yours + every climber’s DB report); route.activity alone is only your own logs on a DB route, so no other climber could ever flag a hazard here. */const _acts=activity||route.activity||[];const kcon=routeKw(Object.assign({},route,{activity:withoutRoadTags(_acts)}));/* the same reports climberFlaggedHazards scans, so the card's chips and its one-line count never disagree (code review of #4170) */const flaggedHaz=flaggedFrom(kcon,withoutRoadTags(_acts));/* the scan above, not a second one *//* every hazard climbers reported RECENTLY, listed in the route info or not; votes never hide one (owner, 2026-12-09) *//* the ONE rule the Overview banner and Reports' HAZARDS use (lib/climberHazards.js) *//* "Confirmed" = two reports name a hazard this line states: a HINT. Matched with the scan's own negation and whole words (review of #4344: a raw substring put "confirmed" beside "No cornices after July", and "airy" matched "hairy"). Votes are not read here: they are the tally on Conditions. */const confHaz=(hstr: string)=>kcon.hazards.find(h=>h.official&&h.count>=2&&hintStates(hstr,h.label));/* the same per-occurrence test as `official` (audit of #4295): a raw substring put "confirmed" beside "No cornices after July", and "airy" matched "hairy" */const envRelevant=["alpine","mountaineering"].includes(cat);const _objHaz=Array.isArray(route.objHaz)?route.objHaz:(route.objHaz?[route.objHaz]:[]);/* The box merges hazards, objHaz and watchOut. It used to de-duplicate the first two by exact
     string equality and compare watchOut against neither, so Southwest Rib on SEWS printed
     "runout slab" twice verbatim and a third time as a full sentence. mergeHazards drops an
     entry only when every significant word in it appears in one that is kept, so the surviving
     line always says at least as much.
     It must be ONE merge over all three. Two — hazards+objHaz for the bullets, then all three for
     the ⚠ lines — printed a hazards line AND the longer watchOut line that restates it, on 250
     routes. knownHazards merges once and splits the survivors by field. */
  const _known=knownHazards(route.hazards,_objHaz,route.watchOut);const _allHaz=_known.hazards;
  const _watchOut=_known.watchOut;/* A line goes to the green WILDLIFE card only when it names NO physical hazard: "Rockfall kicked down by mountain goats" left KNOWN HAZARDS for the green card, and with every line gone KNOWN HAZARDS said nobody had recorded rockfall (audit of #4344). Bees/wasps and raptor closures are wildlife themselves. *//* the OBJECTIVE hazards only: a loose word like "exposed" in "goats on the exposed ridge" kept a wildlife line out of the wildlife card (review of #4378) */const _OBJECTIVE=["Rockfall","Loose rock","Avalanche","Cornice","Crevasse","Serac / icefall","Deep / unstable snow","Verglas / thin ice","Lightning / storms","Weak snow bridges","Moat / bergschrund"];const _physical=(line: string)=>{const t=line.toLowerCase();return _OBJECTIVE.some(lab=>((HAZ_KW as Record<string,string[]>)[lab]||[]).some((k: string)=>_hits(t,k).pos>0));};const _wildlifeOnly=(line: string)=>ENV_HAZ_RE.test(line)&&!_physical(line);const envHaz=envRelevant?_allHaz.filter(_wildlifeOnly):[];const physHaz=envRelevant?_allHaz.filter(h=>!_wildlifeOnly(h)):_allHaz;const avyCenter=avyCenterFor(mountain);
  return <div>
    <CragSafetyNotes route={route} onOpenHazards={onOpenHazards}/>
    {/* watchOut is rendered inside this box but was not part of its condition, so a route
        carrying only watch-outs and no hazards printed none of them. */}
    {(physHaz.length||flaggedHaz.length||_watchOut.length)?<div style={{background:C.redBg,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.red}44`}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}><CardHead tone={C.red}>KNOWN HAZARDS</CardHead></div>{/* The card-header edit control every other route-page card uses; a full-size BTN here outweighed the heading it sat beside. Wrapped so the click event never reaches onOpenHazards (#2584). */}{onOpenHazards?<EditIconButton onClick={function(){onOpenHazards();}} title="Suggest a fix to the known hazards"/>:null}</div>{physHaz.map((h,i)=>{const cf=confHaz(h);return <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"3px 0",flexWrap:"wrap"}}><span style={{fontSize:13,color:C.textSub,flex:1,minWidth:120,lineHeight:1.45}}>• {h}</span>{cf?((cf.recent||!cf.lastDate)?/* "may have changed" needs a DATE that says so: reports with no date are not evidence of age (code review of #4170, round 3). */<span style={{fontSize:12,fontWeight:700,color:C.green,background:C.greenBg,borderRadius:8,padding:"2px 8px",whiteSpace:"nowrap"}}>{"✓ confirmed · "+cf.count+" report"+(cf.count===1?"":"s")+(cf.season?" · "+cf.season:"")+(cf.year?" · "+cf.year:"")}</span>:/* CONFIRMED ONLY WHILE IT IS CURRENT (code review of #4170). Two reports from 2021 used to read "✓ confirmed" with nothing beside them once the "Most recent trip report is from 2021" note left this tab; routeKw's `recent` is the newest report inside a year. Older, the chip says how old, in grey, and that it may have changed. */<span style={{fontSize:12,fontWeight:600,color:C.textSub,background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:"2px 8px",whiteSpace:"nowrap"}}>{cf.count+" report"+(cf.count===1?"":"s")+(cf.year?", last "+cf.year:"")+" · may have changed"}</span>):null}</div>;})}{_watchOut.map((w,i)=><div key={"wo"+i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"3px 0"}}><span aria-hidden="true" style={{display:"inline-flex",flexShrink:0,marginTop:2}}><ActionIcon name="alert" size={13} color={C.amber}/></span><span style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>{w}</span></div>)}{flaggedHaz.length?/* ONE LINE, not the rows (owner, 2026-12-02: Safety answers "what can hurt me here, and what do I do if it goes wrong"; dated climber reports live on Conditions, where Reports merged). The rows, who reported each and the Still there / Gone now vote are the Reports tab's HAZARDS, which lists every one of these by the same rule; this says they exist and takes you there. */(()=>{const top=(physHaz.length||_watchOut.length)?{borderTop:`1px solid ${C.red}33`,marginTop:10,padding:"12px 0 0"}:{borderTop:"none",marginTop:0,padding:0};const inner=<><span aria-hidden="true" style={{display:"inline-flex",flexShrink:0}}><ActionIcon name="alert" size={14} color={C.amber}/></span><span style={{flex:1,minWidth:0,fontSize:13,fontWeight:700,color:C.amber,lineHeight:1.4}}>{/* Worded as the Overview banner words it, so one report is "A climber", not "Climbers" (code review of #4170). */(recentReporterCount(flaggedHaz)===1?"A climber":"Climbers")+(flaggedHaz.length===1?" reported a hazard":" reported "+flaggedHaz.length+" hazards")+" recently"}</span>{onSeeReports?<span style={{display:"inline-flex",alignItems:"center",gap:3,flexShrink:0,fontSize:12.5,fontWeight:700,color:C.amber}}>See them in Conditions<Chevron size={14} color={C.amber}/></span>:null}</>;/* With nowhere to send it, it is a statement, not a dimmed button that a screen reader would announce as broken (code review of #4170). */return onSeeReports?<button type="button" onClick={onSeeReports} style={{display:"flex",alignItems:"center",gap:8,width:"100%",minHeight:44,textAlign:"left",fontFamily:"inherit",background:"none",border:"none",cursor:"pointer",...top}}>{inner}</button>:<div style={{display:"flex",alignItems:"center",gap:8,...top}}>{inner}</div>;})():null}</div>:/* EMPTY, the same KNOWN HAZARDS card under the same heading (owner note 2026-11-25: every section that matches the discipline is drawn, empty or not), neutral rather than red: nothing is on file, which is not a hazard. */<div style={{background:C.card,borderRadius:12,padding:"12px 16px 1px",marginBottom:12,border:`1px solid ${C.border}`}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}><CardHead>KNOWN HAZARDS</CardHead></div>{onOpenHazards?<EditIconButton onClick={function(){onOpenHazards();}} title="Add a known hazard"/>:null}</div><GapNote what={"No "+climbNoun(route)+"-specific hazards recorded"} why={"Nobody has recorded rockfall, loose rock, cornices, moats or anything else particular to this "+climbNoun(route)+". That is missing information, not a clean bill of health."} cta="Add what you know" onFix={onOpenHazards?function(){onOpenHazards();}:undefined}/></div>}{envHaz.length?<div style={{background:C.greenBg,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.green}44`}}><CardHead tone={C.green} style={{marginBottom:8}}>WILDLIFE & SEASONAL NOTICES</CardHead>{envHaz.map((h,i)=><div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"3px 0"}}><span style={{fontSize:13,color:C.textSub,flex:1,lineHeight:1.45}}>• {h}</span></div>)}</div>:null}{/* The report-count note ("Based on N trip reports...") and the conflicting-reports line left on 2026-12-02: both restated the Reports tab's consensus, which states the count, the confidence and its reason, and the conflict under MENTIONED MOST. */}
    <Capped>{/* KNOWN HAZARDS is never folded (owner, 2026-11-18: "Don't have a dropdown to view more on the known hazards section"): the fold that RouteSafetyTab put round this whole component hid the last hazards and every climber-reported one behind Show more. Only the two cards below still fold when they run long. */}
    {/* The rest of seasonal_hazards. The avalanche block below has been the column's only
        reader, so `exposure` (504 WA routes), `weather.typical` (499) and `weather.probability`
        (456) were researched, stored, and shown to nobody — the descent_text shape. `crevasses`
        is read by lib/terrain.js as a glacier SIGNAL, which is use without display.
        Not gated on avyZone: exposure and afternoon-storm risk apply to rock routes that have
        no avalanche zone at all, and gating them the same way is what kept them invisible. */}
    {(()=>{const sh=enrichRoute(route).seasonalHazards||{};const wx=sh.weather||{};
      // crevasses holds TWO shapes — a string on most rows, {timing,location} on 34 of them.
      const cv=sh.crevasses;const cvText=typeof cv==="string"?cv:(cv&&typeof cv==="object"?[cv.timing,cv.location].filter(Boolean).join(" "):"");
      // "N/A - no glacier travel" is a positive statement of absence, and it is what most of
      // these rows say. Valuable to terrain.js as evidence; noise as a bullet on hundreds of
      // rock scrambles, so it is suppressed here rather than printed.
      const rows=[["Exposure",sh.exposure],["Crevasses",saysNotApplicable(cvText)?"":cvText],["Typical weather",wx.typical],["Storm timing",wx.probability]]
        .filter(r=>r[1]&&String(r[1]).trim());
      /* EDITABLE (owner note, 2026-10-24: "seasonal hazards isn't editable"). The contribute form has
         carried a Seasonal hazards field (SEASHAZ_KEYS) since it was built, but this card had no pencil,
         and an empty one rendered nothing, so the only way in was hunting through Suggest a fix. Empty,
         it stays a placeholder on the disciplines where exposure, storms and crevasses are the hazard;
         a crag gets nothing rather than a prompt on every sport line. */
      if(!rows.length)return onEdit&&!CRAG_CATS.includes(cat)?<div style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.border}`}}><CardHead style={{marginBottom:8}}>SEASONAL HAZARDS</CardHead><div style={{...noteBox(null,C.surface)}}><span style={{fontSize:11.5,color:C.textMuted,lineHeight:1.55}}>No exposure, weather or crevasse notes for this climb yet</span><button onClick={()=>onEdit("seasonalHazards")} style={{display:"block",marginTop:1,padding:"5px 0",border:"none",background:"none",color:C.blue,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Add seasonal hazards</button></div></div>:null;
      return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.border}`}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:8}}><CardHead>SEASONAL HAZARDS</CardHead>{onEdit?<AreaEditIconButton onClick={()=>onEdit("seasonalHazards")} title="Edit seasonal hazards" C={C}/>:null}</div>
        {rows.map(([label,text],i)=><div key={label} style={{marginTop:i?9:0}}>
          <div style={{fontSize:11.5,fontWeight:700,color:C.label,marginBottom:2}}>{label}</div>
          <div style={{fontSize:12.5,color:C.textSub,lineHeight:1.5}}>{String(text)}</div>
        </div>)}
      </div>;})()}
    {avyRelevant?(()=>{const avy=(enrichRoute(route).seasonalHazards||{}).avalanche;const months=avy&&avy.byMonth?Object.entries(avy.byMonth as Record<string,string>).sort((a,b)=>monthRank(a[0])-monthRank(b[0])):[];
  /* THE GATE READ THE AREA AND THE CONTENT LIVES ON THE ROUTE. It was
     `mountain && mountain.avyZone && avyRelevant`, so a route carrying its own month-by-month
     avalanche ratings showed NOTHING whenever the area it hangs under had no `avy_zone` string.
     Measured: 146 of 184 avy-relevant routes with real ratings were hidden that way — Chair Peak's
     north face has twelve months of them. Same shape as the fire map gated on the seed-only
     selArea, fixed by reading `dbAreaCtx || selArea`.

     The obvious repair — fall back to the ROUTE's own `avalanche.zone` in the label — is wrong,
     and the data says so: that field is prose, not a zone name. 196 real values, p50 128
     characters, 154 over 60, max 327 ("NWAC's daily avalanche forecast does not run during this
     route's July-September climbing season..."). Putting it where `mountain.avyZone` goes is the
     season/grade/bivy defect again: a display slot taking a paragraph.

     So the LABEL keeps taking only the short area zone, the ratings gate on themselves, and the
     route's prose renders as prose beneath the grid where it reads properly. */
  const _realAvyMonths=months.filter(function(m){return !/^n\/?a$/i.test(String(m[1]||"").trim());});
  /* Deliberately NOT an IIFE, for the reason the `_peakGeoPm` comment above records: check:fire
     finds the fire panel's element by looking backwards from `<FireNearRoute` for a
     `const <name>=(function(){`, so an IIFE-assigned const above `fireEl` makes the guard hunt
     for the wrong symbol and report the panel missing. */
  const _avyZoneRaw=avy&&avy.zone?String(avy.zone).trim():"",_avyNote=_avyZoneRaw&&!/^n\/?a\b/i.test(_avyZoneRaw)?_avyZoneRaw:"";
  /* The zone NAME sits beside the heading; a paragraph stored there is not put in that slot (lib/headerValue.js). */const _avyHead=headerValue(mountain&&mountain.avyZone);if(!_avyHead&&!_realAvyMonths.length)return null;const AVY_COL={Extreme:[C.red,C.redBg],High:[C.red,C.redBg],Considerable:[C.red,C.redBg],Moderate:[C.amber,C.amberBg],Low:[C.green,C.greenBg]};return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.border}`}}><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,flex:1,minWidth:0}}><CardHead>AVALANCHE FORECAST</CardHead>{_avyHead?<span style={{fontSize:12,color:C.textMuted}}>{_avyHead}</span>:null}</div>{/* Its zone line and its month ratings are the Avalanche forecast zone and Avalanche danger by month rows of the Seasonal hazards field, so the pencil opens that. */onEdit?<AreaEditIconButton onClick={()=>onEdit("seasonalHazards")} title="Edit the avalanche forecast" C={C}/>:null}</div>{months.length?<div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8,marginBottom:9}}>{months.map(([month,level])=>{const [col,bg]=(AVY_COL as Record<string,string[]>)[level]||[C.textMuted,C.surface];return <div key={month} style={{background:bg,border:"1px solid "+col+"55",borderRadius:8,padding:"8px 8px"}}><div style={{fontSize:11.5,fontWeight:700,color:col}}>{month}</div><div style={{fontSize:10.5,color:C.textSub}}>{level}</div></div>;})}</div>:null}{_avyNote?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:7}}><span style={{fontWeight:700}}>{"Forecast coverage: "}</span>{_avyNote}</div>:null}<div style={{fontSize:12.5,color:C.textSub,lineHeight:1.5}}>This app doesn't pull a live danger rating — check the forecast below before you go.</div><a href={safeHref(avyCenter[2])} target="_blank" rel="noreferrer" style={{display:"flex",alignItems:"center",minHeight:44,marginTop:4,fontSize:12,color:C.blue,textDecoration:"none"}}>{/* 44px tall (check:axe target-size: a 16px line of link text was a 12px tap target) */"→ Full forecast at "+avyCenter[1]}</a></div>;})():null}
    {/* The BAILOUT & TURNAROUND card was removed app-wide (owner, 2026-10-07), and the lone
        "+ Add start location" button it left behind went too (owner, 2026-10-15): the start of a
        climb is where to find it, not a hazard, and it is already filed from the Start of climb
        section of Add or fix info and from the log form, and shown as START OF CLIMB on Overview. */}
    </Capped>
  </div>;
}
