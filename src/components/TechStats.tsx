import { routeLocationText } from "../../lib/locationText.js";
import type { Climb } from "../types/app.ts";
import { FT_PER_M } from "../../lib/unitFactors.js";
import { renderProse, proseHasMarkup, catOf, routeAscentFt, gainCoversWholeOuting, wpIs, uElev, shapeOf, uDist, uDistMi, C, CRAG_CATS, SUB_LABEL } from "../../ClimbMatchCore.jsx";
import { effDistKm, recShapeOf, effDistIsWholeTrip, roadWalkMi } from "../../lib/outing.js";
import { uLen } from "../../lib/uLen.js";
import { cruxGrade, displayGrade, gradeConversions, gradeDetail, gradeRangeNote, headlineChip, iceGradeTile, singleGrade, splitProtection, withProtection } from "../../lib/grade";
import { routeRock } from "../../lib/rockType";
import { pitchAnchorSummary } from "../../lib/pitchAnchors.js";
import { fmtRopeLen, _ropeEdited, isNoRackClass, isNoRopeClass, rackRows, rackItemLine, routeRackFor, gearSafetyFacts } from "../../lib/rack";
import { gearFact } from "../../lib/gearFit";
import { breakdownRows } from "../../lib/breakdownRows.js";
import { BTN } from "../../lib/buttonStyles.js";
import type { ReactNode } from "react";
import { ropeworkFacts } from "../../lib/ropework";
import { useContext } from "react";
import { ConfidenceCtx, ConfChip, SectionFlag } from "../../lib/confidence.jsx";
import CragFactRows, { MissingFactsLine } from "./CragFactRows.tsx";
import CragFactSection, { CragFactPencil } from "./CragFactSection.tsx";
import CardHead from "./CardHead.tsx";
import EditIconButton from "./EditIconButton.tsx";
import CountUp from "./CountUp.tsx";
import { AREA_FACT_FIELD, FACT_FIELD } from "../../lib/cragFactField.js";
import { fieldScope, scopeCtx } from "../../lib/fieldScope.js";
import { iceCragShaped } from "../../lib/iceKind.js";
import { usableFa } from "../../lib/fa";
import { useGradeScales, shownConversions } from "../../lib/grade-scales-pref.js";
import { climbNoun } from "../../lib/discLabels.js";
import type { CragFact } from "./CragFactRows.tsx";

/** One variation as a route stores it: a bare string, or an object with the name, grade and a note. */
type Variation = string | {name?: string | null; grade?: string | null; note?: string | null};
/** A tile in the stats grid: label, value, colour. */
type StatTile = [string, string | number | null | undefined, string];
/** The route; only the fields this card reads. Everything may be missing on a bare route. */
export interface TechStatsRoute extends Pick<Climb, "discipline" | "ropeNote" | "pitches" | "grade" | "bolts" | "anchor" | "sun" | "aspect" | "fixedGear" | "season" | "ropeType"> {
  /** routes.glacier_travel, the reviewed yes/no (audit:glacier-travel): the Glacier tile. */
  glacierTravel?: string | null;
  /** The stored day-by-day trip plan (lib/itineraryShape.js): the Trip length tile counts its days. */
  itinerary?: {days?: unknown[]} | null;
  /** OTHER DETAILS (0461): the climber's own label/value rows (routes.extra_facts). */
  extraFacts?: {label?: unknown, value?: unknown}[] | null;
  /** `walkMi` / `walkGainFt`, one way: the closed road the stored distance includes (lib/outing.js roadWalkMi). */
  road?: {name?: string | null; walkMi?: number | string | null; walkGainFt?: number | string | null} | null;
  elevPts?: number[] | null;
  highPointFt?: number | null;
  waypoints?: unknown[] | null;
  routeFt?: number | null;
  pitchDetail?: {lengthM?: number | null; grade?: string | null; crux?: boolean | null}[] | null;
  /** The counted rack rows (0384), read through rackRows(): THE CLIMB's one-line rack. */
  rackItems?: unknown[] | null;
  cruxGrade?: string | null;
  alpineGrade?: string | null; alpine_grade?: string | null;
  rockGrade?: string | null; rock_grade?: string | null;
  iceGrade?: string | null; ice_grade?: string | null;
  aidGrade?: string | null; aid_grade?: string | null;
  commitment?: string | null;
  maxAngle?: number | null;
  peakMetadata?: {prominence?: number | null; firstAscent?: unknown} | null;
  protRating?: string | null;
  startType?: string | null;
  landing?: string | null;
  pads?: string | number | null;
  crux?: string | null;
  altNames?: unknown; alt_names?: unknown;
  variations?: Variation[] | null;
  location?: string | null;
  descent?: string | null;
  _dbArea?: {aspect?: string | null; areaType?: string | null; seasonMonths?: number[] | null; ancestorSeasonMonths?: number[] | null} | null;
  wet?: string | null; rockQuality?: string | null; 
  ropeLen?: string | number | null; ropeLengthM?: number | null; 
  fa?: string | null; ffa?: string | null; fwa?: string | null;
}
/** One card's parts: an alpine route draws two (THE OUTING, THE CLIMB), every other route one. */
interface CardParts {
  title: string;
  editTitle: string;
  /** The field this card's pencil opens the editor at; without it, the page's default. */
  editField?: string;
  /** Draw the Composite Grade panel. */
  grade: boolean;
  stats: StatTile[];
  facts: CragFact[];
  miss: CragFact[];
  /** Draw the first-ascent lines. */
  fa: boolean;
  note: string | null;
  foot?: ReactNode;
}
export interface TechStatsProps {
  route: TechStatsRoute;
  /** Opens the editor, at a field when one is given; without it there are no edit controls. */
  onEdit?: ((field?: string) => void) | null;
  /** A crag fact section ("location", "gear", "cond"): draw only that section's rows (the page places them in other cards) instead of the whole card.
      "cond-rows" / "cond-pencil": the ROCK facts' rows and their pencil alone, for the Conditions card's ROCK & DRYING. */
  part?: string | null;
  /** Opens the route's AREA editor (wall, crag or peak) at an areas column; only where that area takes edits. */
  onEditArea?: ((field: string) => void) | null;
  /** Opens the Plan tab at a section id (or its top): THE CLIMB's "Pitch by pitch" link on an alpine route. */
  onOpenPlan?: ((sectionId: string | null) => void) | null;
}

/* The NCCS grade times the TECHNICAL climbing, not the outing (owner grilling 2026-12-02): "II · Half a day" read as a contradiction beside a Trip length of 2 days on Cockscomb Ridge. commitmentLine() says so, but ONLY on a route with technical terrain: a walk-up or Class 1-3 route has no technical climbing to time, and saying it had would claim what is not there (review of #4167). */
const COMMITMENT_EXPLAINERS={I:"A few hours — backing off is quick and low-consequence.",II:"Half a day — retreat is straightforward.",III:"Most of a day — retreat takes real time and planning.",IV:"A full day or more — committing. Retreat is difficult once you're in it.",V:"Multi-day — big commitment. Retreat can mean an overnight out.",VI:"Multi-day, remote, or high-altitude — retreat is a serious undertaking on its own."};
/* The bolt count is a GEAR & SAFETY row, not a RACK one (owner, 2026-12-24: "bolt count shouldn't go in rack section"):
   it is on the wall, not in the pack. The RACK card says the draws those bolts ask for instead (lib/rack.js drawsFromBolts).
   The G/PG-13/R/X PROTECTION RATING is not there (owner note, 2026-12-23: "Protection rating should not be on the rack
   section right?"): it grades how serious the lead is, not gear to carry, so it is a tile in ROUTE FACTS under the
   grade, as on alpine, ice and mixed, and as Mountain Project prints it beside the grade.
   "Pitches link" and "Simul-climbing" are ropework prose, often a paragraph long, so they sit in GEAR & SAFETY beside
   the rope, not in the top card, which keeps to grade, pitches, length and rock (owner, 2026-11-11: the top card was
   too long; the description goes right under grade and rock type). */
const CRAG_FACT_SECTIONS: [string,string,string[]][]=[["location","WHERE IT STARTS",["Location","Start"]],["gear","GEAR & SAFETY",["Bolts","Anchor","Rope","Rope notes","Pitches link","Simul-climbing","Fixed gear","Protection notes","Landing","Crash pads","Descent"]],["cond","ROCK",["Wet","Rock quality"]]];
/* Moved verbatim from RouteDetail.jsx (PR58); only the types were added. */
export default function TechStats({route,onEdit,part,onEditArea,onOpenPlan}: TechStatsProps){
  const _scales=useGradeScales();
  const _cx=useContext(ConfidenceCtx);const _gradeLv=_cx&&_cx.levels?_cx.levels.grade||null:null;
  const disc=catOf(route);
  const hasElevPts=route.elevPts&&route.elevPts.length>0;
  /* The STORED high point wins: a recorded track samples a sharp summit low (Forbidden's West Ridge read 8,754 for an 8,815 ft top). */const maxEl=route.highPointFt||(hasElevPts?Math.max(...(route.elevPts as number[])):0),minEl=hasElevPts?Math.min(...(route.elevPts as number[])):0,relief=maxEl-minEl;
  const rawAscent=routeAscentFt(route);
  const hasAscent=rawAscent!=null&&rawAscent>0;
  const totalAscentFt=rawAscent||0;const gainIsWholeOuting=gainCoversWholeOuting(route);
  const distKm=effDistKm(route);
  const hasDist=distKm!=null&&distKm>0;
  const roundTripKm=hasDist?distKm*2:null;
  const avgGrade=(hasDist&&hasAscent)?((totalAscentFt/FT_PER_M/(distKm*1000))*100):null;
  const waterCount=(route.waypoints||[]).filter(w=>wpIs(w,"Water")).length;
  const usePitchSumForLen=!route.routeFt&&route.pitchDetail&&route.pitchDetail.length;
  const climbLenRaw=route.routeFt||(route.pitchDetail&&route.pitchDetail.length?route.pitchDetail.reduce((a,pp)=>a+(pp.lengthM||0),0):null);
  const climbDisp=climbLenRaw?(usePitchSumForLen?uLen(climbLenRaw):uElev(climbLenRaw)):null;
  // A loop or point-to-point outing has no "same trail back", so distKm*2 is not a round
  // trip for it — show the distance without inventing a return leg.
  //
  // `outing_shape` (migration 0087) is the recorded answer and wins when a route has one.
  // shapeOf() is the fallback guess, and it is a weak one: it reads name+blurb+summary, and
  // `blurb`/`summary` have no column in `routes`, so on a DB route it sees the NAME alone and
  // defaults to "outback" — 480 of 496 WA alpine routes with a distance, and its `loop` branch
  // never fires because nothing is named "loop". Doubling is still right for most of them (the
  // approach is retraced even when the CLIMB descends another line), which is why the fallback
  // is left as-is rather than made stricter: a prose classifier over `descent` was measured and
  // would have deleted 376 round-trip figures, most of them correct.
  const recShape=recShapeOf(route);const distIsWholeTrip=effDistIsWholeTrip(route);
  const isOutBack=recShape?recShape==="outback":shapeOf(route)==="outback";
  /* ONE distance tile, and never the one-way figure. It used to print "Distance"/"Approach"
     (the walk IN) beside "Round trip" (the same number doubled) — two tiles for one fact, and the
     one-way one is not what a party plans a day around. What shows now is the whole outing:
     doubled for a route that retraces its approach, and as stored for a recorded loop/point,
     whose distance is the whole outing (effDistIsWholeTrip records how that was established). A
     loop/point GUESSED from the name alone keeps a plain "Distance": it claims neither. */
  const distTile: StatTile|null=!hasDist?null:isOutBack?["Round trip",uDist(roundTripKm),C.blue]
    :distIsWholeTrip?[recShape==="point"?"Total distance":"Round trip",uDist(distKm),C.blue]
    :["Distance",uDist(distKm),C.blue];
  /* No explainer under the tiles: each label names what it measures (owner, 2026-11-18). */
  let stats: StatTile[],note: string|null=null;
  /* ICE AND MIXED (owner, 2026-12-02; lib/iceKind.js): waterfall ice and crag mixed are a crag day and get their own tiles below;
     alpine ice and alpine mixed are a mountain day and read the ALPINE tiles. Both fell into the generic branch before. */
  const iceCrag=iceCragShaped(route,disc);const alpineIce=(disc==="ice"||disc==="mixed")&&!iceCrag;
  if(disc==="bouldering"){
    /* A boulder problem has ONE grade, already in the header pill: no "Crux grade" tile (owner, 2026-11-18). */
    stats=[];
    if(distTile)stats.unshift(distTile);
    if(route.routeFt)stats.unshift(["Boulder height",uElev(route.routeFt),C.orange]);
  }else if(disc==="hiking"||disc==="mountaineering"){
    stats=[];
    if(hasAscent)stats.push(["Total ascent","↑ "+uElev(totalAscentFt),C.green]);
    if(distTile)stats.push(distTile);
    if(maxEl>0)stats.push(["High point",uElev(maxEl),C.amber]);
    if(route.peakMetadata&&route.peakMetadata.prominence)stats.push(["Prominence",uElev(route.peakMetadata.prominence),C.teal]);
    if(avgGrade!=null)stats.push(["Avg grade",avgGrade.toFixed(1)+"%",C.textSub]);
    if(hasElevPts)stats.push(["Vertical relief",uElev(relief),C.teal]);
    if(route.maxAngle)stats.push(["Max slope",route.maxAngle+"°",C.orange]);
    if(waterCount)stats.push(["Water sources",waterCount,C.blue]);
  }else if(disc==="alpine"||alpineIce){
    stats=[];
    if(hasAscent)stats.push(["Total ascent","↑ "+uElev(totalAscentFt),C.green]);
    if(climbDisp)stats.push(["Climb length",climbDisp,C.teal]);
    if((route.pitches as number)>0)stats.push(["Pitches",route.pitches,C.blue]);
    if(distTile)stats.push(distTile);
    if(route.maxAngle)stats.push(["Max slope",route.maxAngle+"°",C.orange]);
    /* Alpine ice and mixed: a rock grade beside the header's ice grade is named "Rock grade", never the crux (iceGradeTile). */
    const _gt=alpineIce?iceGradeTile(route):null;
    if(_gt)stats.push([_gt[0],_gt[1],C.amber]);else if(route.cruxGrade||route.grade)stats.push(["Crux grade",cruxGrade(route.cruxGrade||route.grade),C.amber]);
    if(maxEl>0)stats.push(["High point",uElev(maxEl),C.teal]);
    if(route.peakMetadata&&route.peakMetadata.prominence)stats.push(["Prominence",uElev(route.peakMetadata.prominence),C.teal]);
    /* The Rappels tile used to sit here, at the top of Overview, while every other rappel
       fact — the table, its total length, the prose — sat further down the same tab. It said
       the same thing the RAPPELS heading now says, and it said it on routes that have none:
       rappelCount("0") is 0, not null, so 195 walk-offs rendered a red "0x". Count and
       content are together in one place now; see rappelsAreNone. */
  }else if(iceCrag){
    /* WATERFALL ICE AND CRAG MIXED: what a climber at the base needs. Its length and pitches, which way it faces and how
       high it starts (sun and elevation decide whether a flow is in), and the walk. No Total ascent, Max slope or Prominence:
       those describe a mountain, and a waterfall or crag-mixed line's Plan tab (every route has one since 2026-12-02) walks a crag approach, not a peak, so nothing there explains them. high_point_ft is the BASE of a climb. */
    stats=[];
    if(climbDisp)stats.push(["Route length",climbDisp,C.teal]);
    if((route.pitches as number)>0)stats.push(["Pitches",route.pitches,C.blue]);
    const _asp=String(route.aspect||(route._dbArea&&route._dbArea.aspect)||"").trim();if(_asp)stats.push(["Aspect",_asp,C.amber]);
    if(route.highPointFt)stats.push(["Base elevation",uElev(route.highPointFt),C.teal]);
    if(distTile)stats.push(distTile);
    /* The header already shows the WI/AI/M grade (displayGrade); a second grade tile only when the stored grade does not contain it ("5.6 M2-" is the headline M2- again), named "Rock grade" when that is what it is (iceGradeTile). */
    const _icx=iceGradeTile(route);
    const _ihd=splitProtection(displayGrade(route)).grade;if(_icx&&!(_ihd&&_icx[1].includes(_ihd)))stats.push([_icx[0],_icx[1],C.amber]);
  }else{
    const climbLabel=disc==="aid"?"Wall height":disc==="scrambling"?"Scramble section":"Route length";
    stats=climbDisp?[[climbLabel,climbDisp,C.teal]]:[];
    /* A scramble is never roped, so it has no pitches: a stored count on a scrambling row is not printed here (owner note, 2026-10-25). Its climbing sections stay on Plan. */
    if((route.pitches as number)>0&&disc!=="scrambling")stats.push(["Pitches",route.pitches,C.blue]);
    if(hasAscent)stats.push([gainIsWholeOuting?"Total ascent":"Approach gain","↑ "+uElev(totalAscentFt),C.green]);
    if(distTile)stats.push(distTile);
    /* On sport, trad and top-rope the route's grade IS its crux (a YDS grade rates the hardest move), so a
       "Crux grade" tile repeated the Composite Grade panel above it, value for value. Mountain
       Project and theCrag print one grade for these. The tile stays only when a stored crux
       disagrees with the route's displayed grade (displayGrade, the header pill), which is
       information rather than an echo. */
    const _cx=(route.cruxGrade||route.grade)?cruxGrade(route.cruxGrade||route.grade):null;
    const _cxEcho=_cx&&(disc==="sport"||disc==="trad"||disc==="toprope")&&(displayGrade(route)===_cx||splitProtection(displayGrade(route)).grade===_cx);
    if(_cx&&!_cxEcho)stats.push(["Crux grade",_cx,C.amber]);
    if(route.maxAngle)stats.push(["Max slope",route.maxAngle+"°",C.orange]);
    if(route.peakMetadata&&route.peakMetadata.prominence)stats.push(["Prominence",uElev(route.peakMetadata.prominence),C.teal]);
    /* Ice, mixed and scrambling edit a high point (lib/fieldScope.js highPointFt: the mountain family) and printed it
       nowhere: the tile was only in the alpine and walk-up branches above (owner note 2026-11-25). */
    if(!CRAG_CATS.includes(disc)&&maxEl>0)stats.push(["High point",uElev(maxEl),C.teal]);
    /* Second copy of the Rappels tile — same reasoning as the pitched branch above. */
  }
  /* Discipline-agnostic tiles, appended after BOTH branches above so they cannot be lost to
     whichever branch a route falls into. Every one of these is offered in SuggestFix and, until
     now, rendered nowhere at all: protRating (trad/sport), landing/pads/startType (the WHOLE
     bouldering group of the contribute form). A contributor could pass the 3-agree gate on a
     runout X-rated line and the route would still say nothing about it. protRating is coloured
     by consequence rather than uniformly, because "R" and "X" are the reason the field exists. */
  /* HOW BIG A COMMITMENT, on a peak route (owner grilling 2026-12-02: the Overview answers "is this the right objective
     for me?"). Both read STORED values only: `glacier_travel` is the reviewed yes/no (audit:glacier-travel), never the
     terrain guess lib/terrain.js makes from the name, and Trip length counts the days of the stored day-by-day plan
     (lib/itineraryShape.js), the same plan the Plan tab draws. Neither is a placeholder: no climber types them here. */
  if(!CRAG_CATS.includes(disc)&&disc!=="bouldering"){
    const _gl=String(route.glacierTravel||"").toLowerCase();
    if(_gl==="yes")stats.push(["Glacier","Roped glacier travel",C.amber]);else if(_gl==="no")stats.push(["Glacier","None",C.textSub]);
    const _it=route.itinerary;const _dn=_it&&Array.isArray(_it.days)?_it.days.length:0;
    if(_dn>0)stats.push(["Trip length",_dn===1?"1 day":_dn+" days",C.blue]);
  }
  /* Most routes store the rating on the grade ("5.8 PG13"); read there too, or the card said Protection was "Not on file yet" under a grade that states it. */
  const _prot=route.protRating||splitProtection(displayGrade(route)).prot;
  if(_prot)stats.push(["Protection",_prot,(/^(R|X)$/i.test(String(_prot).trim())?C.red:/PG/i.test(String(_prot))?C.amber:C.green)]);
  if(route.startType)stats.push(["Start",route.startType,C.blue]);
  /* A landing "says nothing" when it only names itself ("Bouldering landing"); a pad count is a boulder's. */
  const _land=gearFact("landing",route.landing);
  if(_land)stats.push(["Landing",_land,(/bad|danger/i.test(String(route.landing))?C.red:/slop/i.test(String(route.landing))?C.amber:C.green)]);
  if(disc==="bouldering"&&route.pads!=null&&route.pads!==""&&!(+route.pads>20))stats.push(["Crash pads",String(route.pads),C.teal]);
  /* 0131 gave `rock` and `crux` columns. They join the tiles rather than getting a section of
     their own, because both are a short noun or phrase — a rock type and "what the hard bit
     is" — and a column that lands somewhere nothing reads is the failure this block was
     written to fix. Neither is coloured: there is no hazard reading to make of "granite". */
  /* Since 0248 the AREA carries a rock type too, so a route that states none still shows its crag's.
     A MAPPED one (the bedrock at the crag's coordinate) reads plainly as "Rock", the way Mountain
     Project and theCrag print a crag's rock: the owner removed the mapped qualifier 2026-10-15. */
  const _rk=routeRock(route);
  if(_rk)stats.push(["Rock",_rk.label,C.textSub]);
  /* ROUTE FACTS. On a crag discipline (sport, trad, toprope, aid, bouldering) this card is the ONE
     place the guidebook facts live, so every crag route reads the same set in the same order rather
     than each discipline growing its own box. Every row is gated on its own value: a bare route —
     name, grade, pitches — gains nothing here, because a row that says "unknown" under every fact
     is a placeholder, not a fact. Bolts is `bolts` (0240), never counted out of pitch prose. Aspect
     and season are here because a crag route without a Plan tab had nowhere else to show them.
     ALSO CALLED, VARIATIONS and the first FREE ascent are facts about any line, so they render on
     every discipline. The guidebook's 0-4 stars (`guide_stars`) are NOT drawn here: the Reputation tile was
     removed (owner note, 2026-12-24). The column still picks the area page's classics. */
  const crag=CRAG_CATS.includes(disc);const facts: CragFact[]=[];let _missRows: CragFact[]=[];
  const _alt=(function(a: unknown){return (Array.isArray(a)?a:(a?[a]:[])).map(function(x: unknown){return String(x==null?"":x).trim();}).filter(Boolean);})(route.altNames!=null?route.altNames:route.alt_names);
  if(_alt.length)facts.push(["Also called",_alt.join(", ")]);
  const _vars=(Array.isArray(route.variations)?route.variations:[]).map(function(v){if(v==null)return "";if(typeof v!=="object")return String(v).trim();return [v.name,v.grade].filter(Boolean).join(" · ")+(v.note?" — "+v.note:"");}).filter(Boolean);
  /* WHERE THE CRUX IS (`routes.crux`, a sentence) is NOT drawn here (owner note, 2026-12-25: "we don't need the crux
     section there ... Move it next to beta section"): it heads the BETA section on Overview, on every discipline
     (RouteOverviewTab's betaEl), and its "+ Crux" when empty is there too. The difficulty stays here, as the grade
     (the Crux grade tile). */
  /* OTHER DETAILS (0461): the climber's own label and value for a fact with no field of its own. ONE row holding a line each, so a climber's label can never collide with a built-in row of the same name (rows are found and keyed by label). */
  const _xf=(Array.isArray(route.extraFacts)?route.extraFacts:[]).filter(function(x: {label?: unknown, value?: unknown}){return x&&typeof x.label==="string"&&typeof x.value==="string"&&x.label.trim()&&x.value.trim();}) as {label: string, value: string}[];
  if(_xf.length)facts.push(["Other details",<>{_xf.map(function(x,i){return <div key={i} style={{marginTop:i?3:0}}><span style={{fontWeight:700,color:C.text}}>{x.label.trim()}</span>{": "+x.value.trim()}</div>;})}</>]);
  if(_vars.length)facts.push(["Variations",<>{_vars.map(function(v,i){return <div key={i} style={{marginTop:i?3:0}}>{v}</div>;})}</>]);
  /* WHERE THE LINE STARTS, on a mountain, ice or mixed route too (audit, 2026-12-25): the Location row was built only in
     the crag branch below, so 595 mountain-family routes that store one ("Toe of the big ridge east of Royce", "Deep notch
     at the headwall's south end") showed it nowhere. A location that only names the area the route is filed under (an
     import wrote the area path into about 1,200 of them) is not one: lib/locationText.js. */
  if(!crag){const _mloc=routeLocationText(route);if(_mloc)facts.unshift(["Location",proseHasMarkup(_mloc)?renderProse(_mloc,{}):_mloc]);}
  if(crag){
    /* The route's own area (a wall, crag or peak): crag-wide facts are read from it and, with onEditArea, added to it. */
    const _ar=route._dbArea||null;const _arNoun=_ar&&["crag","wall","peak"].includes(String(_ar.areaType))?String(_ar.areaType):"area";
    /* Everything already on the climb, for this discipline: a stored value that says nothing ("Verify anchor on site")
       reads as missing, and what a rack column said about bolts, anchors or runouts is filed here (lib/rack.js). */
    const _gs=gearSafetyFacts(route);
    /* A top-rope's one or two bolts are its anchor, not lead bolts. */
    if(disc!=="bouldering"&&_gs.bolts&&!(disc==="toprope"&&_gs.bolts<3))stats.push(["Bolts",String(_gs.bolts),C.blue]);
    if(_gs.notes)facts.push(["Protection notes",_gs.notes]);
    /* ANCHOR is `anchor` (0242): a short value ("2-bolt chains", "tree, walk off"), the route's TOP
       anchor — a pitch's own anchor stays on its ROUTE BREAKDOWN row. Style is NOT here: `features`
       already draws as the tag chips (RouteTagRow), and a row would print it twice. */
    /* A multipitch crag line whose belays differ says so: the top anchor, then each kind by pitch. */
    /* On a crag page the anchor, wet-rock, rock-quality and fixed-gear facts sit in their own section card
       (GEAR & SAFETY, ROCK & SEASON), as LOCATION does in WHERE IT STARTS, so none is ever too long to show
       there. Capped, a long stated value was counted as on file (no "Not on file yet") and drawn nowhere, so a
       climber could neither read it nor see that it existed (owner, 2026-11-18). */
    const _factSec=CRAG_CATS.includes(disc);
    const _anc=_gs.anchor;const _pAnc=disc!=="bouldering"?pitchAnchorSummary(route):null;const _ancOk=!!_anc&&(_factSec||_anc.length<=80);if(disc!=="bouldering"&&(_ancOk||_pAnc))facts.push(["Anchor",_pAnc?((_ancOk?_anc+" at the top · ":"")+"by pitch: "+pitchAnchorText(_pAnc)):_anc]);const _longOnFile: string[]=[];if(!_factSec&&_anc.length>80)_longOnFile.push("Anchor");
    /* LOCATION is `location` (0243): where the line starts on its wall, which is how a climber finds it
       at the base. First among the facts, because it is the first thing needed at the crag. */
    const _loc=String(route.location||"").trim();const _locAll=CRAG_CATS.includes(disc);/* on a crag it has a section of its own, so it is never too long to show */if(_loc&&(_locAll||_loc.length<=160))facts.unshift(["Location",proseHasMarkup(_loc)?renderProse(_loc,{}):_loc]);if(!_locAll&&_loc.length>160)_longOnFile.push("Location");
    /* A short descent is a fact line only where the page draws no DESCENT section (a boulder): wherever the
       section renders (lib/fieldScope.js, as RoutePlanTab gates it) it carries the descent whole, at any length. */
    const _dsc=String(route.descent||"").trim();if(_dsc&&_dsc.length<=140&&!fieldScope("descentText",scopeCtx(route,disc)))facts.push(["Descent",_dsc]);
    /* ASPECT and SUN are not facts rows any more (owner note 2026-11-25, "same with sun aspect? can we combine"): the
       ASPECT & SUN section (src/components/AspectSunPanel.tsx) states the facing, the crag wall it falls back to and the
       stated `sun` hours once, with its own pencil and Add. */
    /* WET, ROCK QUALITY and FIXED GEAR (0247): seepage after rain, loose or polished rock, and the
       pitons/bolt ladders already in place. Short stated values, so each is a facts row, not a tile. */
    [["Wet",route.wet],["Rock quality",route.rockQuality],["Fixed gear",_gs.fixed]].forEach(function(f){const v=String(f[1]||"").trim();if(v&&(_factSec||v.length<=160))facts.push([f[0] as string,v]);else if(v)_longOnFile.push(f[0] as string);});
    /* SEASON is not a facts row any more (owner note 2026-11-25, "season is redundant in some sections on conditions
       tab"): the one SEASON section (src/components/SeasonalGuidancePanel.tsx) states the route's season, else its crag's
       or peak's up to four ancestors, with the month calendar and the climate. */
    /* ROPE. Rope length, rope type and the ropework note were read only by RouteRackBox and RopeworkBox,
       which mount OFF the crag disciplines, so on a trad, sport or aid route all three reached no screen
       (122 crag routes carry one) and the editor's rope length had nowhere to show. Same precedence as
       the RACK box: an agreed correction wins, else the enrichment number. */
    if(disc!=="bouldering"&&disc!=="toprope"){const _rc=route.ropeLen?fmtRopeLen(route.ropeLen):"";const _rl=(_ropeEdited(route)&&_rc)?_rc:(route.ropeLengthM?(route.ropeLengthM+"m"):_rc);const _rope=[gearFact("ropeType",route.ropeType),_rl].filter(Boolean).join(" ").trim();if(_rope)facts.push(["Rope",_rope]);const _rf=ropeworkFacts(route);if(_rf.link)facts.push(["Pitches link",_rf.link]);if(_rf.simul)facts.push(["Simul-climbing",_rf.simul]);}
    /* EMPTY IS A PLACEHOLDER (owner, 2026-10-07): every fact THIS DISCIPLINE has is listed whether or
       not the route states it, so a climber sees what is missing and can add it. Only facts that
       pertain to the discipline — no bolts on a boulder, no landing on a sport line. A missing fact
       reads "Not on file yet", never "unknown" or a guess, and one link under the list opens the editor. */
    const _have=new Set(facts.map(function(f){return f[0];}).concat(stats.map(function(t){return t[0];})).concat(_longOnFile));
    /* Each of these is a field the contribute form offers for this discipline — filtered through
       lib/fieldScope.js, the sheet's own rule, so every "Not on file yet" can actually be filled. Descent is not here: the DESCENT section
       below carries its own placeholder. */
    /* Rock, Crux and a boulder's height joined the list 2026-11-25 (owner note: "show all the technical stats even if
       there's no data for it so they know that they can edit it"): each is a field this discipline edits, and each
       vanished when empty. Rock is the CRAG's (AREA_FACT_FIELD), as the tile already falls back to it. */
    const _want=disc==="bouldering"?["Boulder height","Location","Landing","Crash pads","Start","Rock","Rock quality","Wet"]
      :["Location","Rock"].concat(disc==="toprope"?[]:["Pitches",disc==="aid"?"Wall height":"Route length"]).concat(disc==="sport"?["Bolts"]:[]).concat(disc==="sport"||disc==="trad"?["Protection"]:[]).concat(["Anchor"]).concat(disc==="toprope"?[]:["Rope"]).concat(["Rock quality","Wet"]).concat(disc==="trad"||disc==="aid"?["Fixed gear"]:[]).filter(function(k){const fk=(FACT_FIELD as Record<string,string>)[k];return !fk||fieldScope(fk,scopeCtx(route,disc));});
    /* A missing crag-wide fact (AREA_FACT_FIELD) is marked with the area's noun, so its Add edits the area once
       for every route on it; the rest stay the route's. All of them render on ONE "Not on file yet" line. */
    _want.forEach(function(k){if(_have.has(k))return;facts.push([k,<span style={{color:C.textMuted,fontStyle:"italic"}}>Not on file yet</span>,onEditArea&&(AREA_FACT_FIELD as Record<string,string>)[k]?_arNoun:true]);});
    const _secL=new Set(CRAG_FACT_SECTIONS.flatMap(function(s){return s[2];}));
    for(let i=stats.length-1;i>=0;i--){if(_secL.has(stats[i][0])){facts.push([stats[i][0],<span style={{color:stats[i][2],fontWeight:700}}>{stats[i][1]}</span>]);stats.splice(i,1);}}
    if(part){/* "cond-rows" and "cond-pencil" are the ROCK section in pieces: the Conditions card draws its rows inside ROCK & DRYING and its pencil on that heading (owner, 2026-12-16: "Rock needs to be near rock and drying… it seems redundant"). */const _pc=part==="cond-rows"||part==="cond-pencil"?"cond":part;const sec=CRAG_FACT_SECTIONS.find(function(s){return s[0]===_pc;});const rows=sec?sec[2].map(function(l){return facts.find(function(f){return f[0]===l;});}).filter(Boolean) as CragFact[]:[];return !rows.length?null:part==="cond-rows"?<CragFactRows cond rows={rows} onEdit={onEdit} onEditArea={onEditArea}/>:part==="cond-pencil"?<><SectionFlag title="ROCK & DRYING" items={rows.map(function(f){return f[0];})}/><CragFactPencil title="Rock & drying" rows={rows} onEdit={onEdit}/></>:<CragFactSection title={(sec as [string,string,string[]])[1]} rows={rows} onEdit={onEdit} onEditArea={onEditArea}/>;}
    facts.splice(0,facts.length,...facts.filter(function(f){return !_secL.has(f[0]);}));
    /* The card's own missing facts (Pitches, Route length) leave the rows and go on ONE line under them. */
    _missRows=facts.filter(function(f){return f[2];});facts.splice(0,facts.length,...facts.filter(function(f){return !f[2];}));
  }else{
    /* EMPTY IS A PLACEHOLDER on the mountain disciplines too (owner note, 2026-11-25: "on technical stats we need to
       show all the technical stats even if there's no data for it so they know that they can edit it"). The crag
       card above has listed its missing facts since 2026-10-07; TECHNICAL STATS on alpine, mountaineering,
       scrambling, ice, mixed and hiking printed only the tiles it had, so a route with no gain or distance showed
       no sign that either could be added. Every tile below is one this discipline's branch above draws when the
       value exists, and its field is filtered through lib/fieldScope.js, the edit sheet's own rule, so each
       "+ Add" opens a field the sheet offers. Derived tiles (Avg grade, Vertical relief, Water sources, Prominence)
       are not here: nothing a climber types fills them. Gain's label follows the branch that would draw it. */
    const _have=new Set(facts.map(function(f){return f[0];}).concat(stats.map(function(t){return t[0];})));
    const _gainL=disc==="hiking"||disc==="mountaineering"||disc==="alpine"||alpineIce||gainIsWholeOuting?"Total ascent":"Approach gain";
    const _lenL=disc==="alpine"||alpineIce?"Climb length":disc==="scrambling"?"Scramble section":"Route length";
    const _wantM=iceCrag?["Route length","Pitches","Aspect","Base elevation","Distance","Protection"]:[_gainL,"Distance","High point"].concat(disc==="hiking"||disc==="mountaineering"?[]:[_lenL]).concat(disc==="alpine"||disc==="ice"||disc==="mixed"?["Pitches"]:[]).concat(["Max slope"]).concat(disc==="alpine"||disc==="ice"||disc==="mixed"?["Protection"]:[]).concat(["Rock"]);
    /* "Distance" stands for whichever distance tile the route would draw (Round trip, Total distance, Distance). */
    const _distOn=_have.has("Round trip")||_have.has("Total distance")||_have.has("Distance");
    _missRows=_wantM.filter(function(k){if(k==="Distance"?_distOn:_have.has(k))return false;const fk=(FACT_FIELD as Record<string,string>)[k];return !!fk&&fieldScope(fk,scopeCtx(route,disc));}).map(function(k): CragFact{return [k,null,true];});
  }
  /* A road closed below the trailhead: the distance starts where a climber can park, and the note
     says how much of it is the road (lib/outing.js roadWalkMi), so it reads as the walk it is. */
  const _walk=roadWalkMi(route);if(_walk&&hasDist&&!crag){const _wg=Number(route.road&&route.road.walkGainFt);const _rn=String((route.road&&route.road.name)||"").trim();note=(note?note+" ":"")+(hasAscent&&_wg>0?"Distance and ascent include ":"Distance includes ")+"about "+uDistMi(_walk)+" each way on the closed road"+(_rn?" ("+_rn+")":"")+(hasAscent&&_wg>0?" and the "+uElev(_wg)+" it climbs":"")+", from where you can park to the trailhead.";}
  if(part)return null;
  /* The card, drawn from its parts: once on every route but alpine, twice (THE OUTING, THE CLIMB) on alpine. */
  const renderCard=function(o: CardParts){const stats=o.stats,facts=o.facts,_missRows=o.miss,note=o.note;/* Everything the card shows, as printed: what its one flag covers. */const _items=[...new Set((o.grade?["Composite grade"]:[]).concat(stats.map(function(t){return t[0];}),facts.map(function(f){return f[0];}),_missRows.map(function(f){return f[0];}),o.fa&&(route.fa||route.ffa||route.fwa)?["First ascent"]:[]))];
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}><span style={{display:"inline-flex",alignItems:"center",minWidth:0}}><CardHead>{o.title}</CardHead><SectionFlag title={o.title} items={_items}/></span>{onEdit?<EditIconButton onClick={o.editField?function(){onEdit(o.editField);}:onEdit} title={o.editTitle}/>:null}</div>{!o.grade?null:(function(){const ag=route.alpineGrade||route.alpine_grade,rg=route.rockGrade||route.rock_grade,ig=route.iceGrade||route.ice_grade,adg=route.aidGrade||route.aid_grade,cm=route.commitment,gg=route.grade;const P: [string,string][]=[];if(rg)P.push(["Rock",rg]);if(cm)P.push(["Commitment",cm]);if(ag)P.push(["Alpine",ag]);if(ig)P.push([/^\s*M\s?\d/.test(String(ig))?"Mixed":"Ice",ig]);/* an M grade filed in ice_grade (most WA mixed rows) is a Mixed grade */if(adg)P.push(["Aid",adg]);if(P.length<1&&gg)P.push(["Grade",gg]);/* MIXED (owner, 2026-12-02): an M grade had no row; it showed only when nothing else did, through Grade. */const _mg=(disc==="mixed"||disc==="ice")?/\bM\s?\d{1,2}(?:[+-](?!\s*\d))?(?![\w.])/.exec([gg,ig,ag,rg].filter(Boolean).join(" ")):null;if(_mg&&!P.some(function(p){return p[0]==="Mixed"||p[1].includes(_mg[0]);}))P.push(["Mixed",_mg[0]]);/* THE HEADER'S GRADE IS ALWAYS HERE, FIRST (owner, 2026-12-16: Blotter is my Spotter read 5.7 in the header and only "Aid A4-" here). A free grade stored only in `grade` had no chip once any other column drew one; headlineChip returns it unless a chip already says it or speaks for its scale. */const _hc=headlineChip(route,P);/* ...and a stored Rock or Ice chip that shows another grade, or prose ("Rock Loose"), shows the header's grade instead; its stored text is printed whole in the notes below. */const _hcWhole=_hc&&_hc[2]?_hc[0]:"";if(_hc){if(_hc[2])P.forEach(function(p){if(p[0]===_hc[0])p[1]=_hc[1];});else P.unshift([_hc[0],_hc[1]]);}/* The protection rating sits beside the grade here too (owner, 2026-11-18): on the climbing-grade chip, unless a chip's stored text already says one. */const _protI=P.some(function(p){return !!splitProtection(p[1]).prot;})?-1:P.findIndex(function(p){return p[0]==="Rock"||p[0]==="Ice"||p[0]==="Mixed"||p[0]==="Grade";});const notes: [string,string][]=[];[["Rock",rg],["Commitment",cm],["Alpine",ag],[/^\s*M\s?\d/.test(String(ig||""))?"Mixed":"Ice",ig],["Aid",adg],["Grade",gg]].forEach(function(p){const d=p[1]?(p[0]===_hcWhole?String(p[1]).trim():gradeDetail(p[1])):"";if(!d||notes.some(function(n){return n[1]===d;}))return;notes.push([p[0] as string,d]);});if(P.length<1)return null;/* A class RANGE is one grade on screen (its top, or the headline it contains) plus this notice — see gradeRangeNote. */const rangeNote=gradeRangeNote(route);/* The same grade in other scales, as Mountain Project prints it under a route's grade (lib/grade.js gradeConversions), keeping only the scales the climber turned on under Settings > Display (owner, 2026-11-23: no French grade unless it is in their settings; lib/grade-scales-pref.js). */const conv=shownConversions(gradeConversions(displayGrade(route)),_scales);const _cmK=cm?String(cm).replace(/^Grade\s*/i,"").trim():"";const _cmRaw=_cmK?(COMMITMENT_EXPLAINERS as Record<string,string>)[_cmK]:null;const _cmTech=!isNoRackClass(route)&&catOf(route)!=="mountaineering"&&catOf(route)!=="hiking";const cmExp=_cmRaw&&_cmTech&&/^(I|II|III|IV)$/.test(_cmK)?_cmRaw.replace(" — "," of technical climbing — "):_cmRaw;return <div style={{marginBottom:12,paddingBottom:12,borderBottom:"1px solid "+C.border}}><div style={{...SUB_LABEL,marginBottom:8,display:"flex",alignItems:"center"}}>Composite Grade{/* The GRADE's own level, here on the grade rather than on the card heading (owner, 2026-11-11): the card holds a dozen fields, and the heading chip read "High · locked" over rows that said "Not on file yet". No flag here: the card heading's flag covers the grade and every other fact on the card (owner, 2026-12-30). */_gradeLv?<ConfChip level={_gradeLv} label="Grade" compact/>:null}</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{P.map(function(p){return <span key={p[0]} style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:13,fontWeight:700,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"3px 8px"}}><span style={{color:C.label,fontSize:10,fontWeight:800,textTransform:"uppercase",letterSpacing:0.3}}>{p[0]}</span>{P.indexOf(p)===_protI?withProtection(singleGrade(p[1],route),route):singleGrade(p[1],route)}</span>;})}</div>{conv.length?<div style={{fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:8}}>{"About "+conv.map(function(x){return x[1]+" "+x[0];}).join(" · ")}</div>:null}{rangeNote?<div style={{fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:8}}>{rangeNote}</div>:null}{notes.length?<div style={{marginTop:8}}>{notes.map(function(n){return <div key={n[0]} style={{fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:4}}><span style={{fontSize:10,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.3}}>{n[0]}</span>{" · "+n[1]}</div>;})}</div>:null}{cmExp?<div style={{fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:8}}>{cmExp}</div>:null}</div>;})()}<div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8}}>{stats.map(st=><div key={st[0]} style={{borderLeft:"1px solid "+C.border,padding:"2px 0 2px 12px",minWidth:0}}>{/* ONE COLOUR (owner, 2026-12-02 restyle): each tile used to wear its own -- teal, blue, amber, green, orange -- which meant nothing and read as decoration. The third item of a tile is still set where the tiles are built; nothing draws it now. */}<div style={{fontSize:16,fontWeight:700,color:C.text}}><CountUp value={st[1]}/></div><div style={{fontSize:11,marginTop:2,textTransform:"uppercase",letterSpacing:0.4,color:C.textMuted}}>{st[0]}</div></div>)}</div>{facts.length?<div style={{marginTop:stats.length?16:4}}>{(function(){/* GROUPED, so ten facts do not read as one undifferentiated run: what the line IS, what protects it,
     and when it is in shape. The label column is 92px and wraps at spaces — at 62px "PROTECTION" and
     "ROCK QUALITY" ran under their own values. A heading shows only when more than one group renders. */const G: [string,string[]][]=[["The line",["Also called","Variations","Location","Start"]],["Gear & safety",["Bolts","Protection","Rack","Anchor","Rope","Simul-climbing","Rope notes","Fixed gear","Landing","Crash pads","Descent"]],["Conditions",["Wet","Rock quality"]]];const placed=new Set();let groups=G.map(function(g): [string,CragFact[]]{const rows=g[1].map(function(l){return facts.find(function(f){return f[0]===l;});}).filter(Boolean) as CragFact[];rows.forEach(function(f){placed.add(f[0]);});return [g[0],rows];});const rest=facts.filter(function(f){return !placed.has(f[0]);});if(rest.length)groups[0][1]=groups[0][1].concat(rest);groups=groups.filter(function(g){return g[1].length;});return groups.map(function(g,gi){return <div key={g[0]} style={{marginTop:gi?16:0}}>{groups.length>1?<div style={{...SUB_LABEL,color:C.label,paddingBottom:8,marginBottom:2,borderBottom:"1px solid "+C.border}}>{g[0]}</div>:null}{g[1].map(function(f,i){return <div key={f[0]} style={{display:"flex",gap:12,alignItems:"baseline",padding:"8px 0",borderTop:i===0?"none":"1px solid "+C.borderLight}}><span style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:0.4,lineHeight:1.35,width:92,flexShrink:0,color:C.textMuted}}>{f[0]}</span><span style={{fontSize:13,color:C.text,lineHeight:1.5,flex:1,minWidth:0,overflowWrap:"anywhere"}}>{f[1]}</span></div>;})}</div>;});})()}</div>:null}{_missRows.length?<div style={{marginTop:facts.length?4:stats.length?12:0,borderTop:facts.length||stats.length?"1px solid "+C.borderLight:"none"}}><MissingFactsLine rows={_missRows} onEdit={onEdit} onEditArea={onEditArea} first/></div>:null}{o.fa&&route.fa&&!(route.peakMetadata&&route.peakMetadata.firstAscent)?<div style={{marginTop:12,fontSize:13,color:C.textSub,lineHeight:1.4}}><span style={{...SUB_LABEL}}>First Ascent</span>{" · "+route.fa}</div>:null}{!o.fa?null:(function(){/* The first FREE and first WINTER ascent sit under the first-ascent line, each only when present and
   different from it. Both go through usableFa(), the same placeholder test `fa` gets ("unknown", "??"). */const fa0=String(route.fa||"").trim();const rows=[["First Free Ascent",route.ffa],["First Winter Ascent",route.fwa]].map(function(p){const v=usableFa(p[1]);return [p[0],v==null?"":String(v).trim()];}).filter(function(p){return p[1]&&p[1]!==fa0;});if(!rows.length)return null;return <>{rows.map(function(p,i){return <div key={p[0]} style={{marginTop:(i||route.fa)?4:12,fontSize:13,color:C.textSub,lineHeight:1.4}}><span style={{...SUB_LABEL}}>{p[0]}</span>{" · "+p[1]}</div>;})}</>;})()}{note?<div style={{fontSize:12,color:C.textMuted,marginTop:8,lineHeight:1.5}}>{note}</div>:null}{o.foot||null}</div>;};
  const whole: CardParts={title:crag?climbNoun(disc).toUpperCase()+" FACTS":"TECHNICAL STATS",editTitle:crag?"Edit "+climbNoun(disc)+" facts":"Edit technical stats",grade:true,stats,facts,miss:_missRows,fa:true,note};
  if(disc!=="alpine")return renderCard(whole);
  /* ALPINE: THE OUTING and THE CLIMB (owner grilling, 2026-12-09). An alpine climber weighs two things, "can I handle
     the day?" and "can I lead the climb?", so the facts split into a card for each, in that order. The climbing tiles
     MOVE into THE CLIMB (they are not copied), with the grade panel, and THE CLIMB adds what only Plan said before:
     which pitch the crux is on, the rack in one line (the counted rows, rackRows) and the rope or simul-climbing. It
     ends with a link to the pitch-by-pitch on Plan. Empty facts stay "+ Add", as on every card (owner, 2026-11-25). */
  const CLIMB_L=new Set(["Climb length","Pitches","Crux grade","Protection","Rock","Rack","Rope","Simul-climbing","Variations","Location"]);
  const _pRows=breakdownRows(route).rows as {_kind: string; _badge?: string; crux?: boolean | null; grade?: string | null}[];const _pitches=_pRows.filter(function(r){return r._kind==="pitch";});
  /* Which pitch the crux is on: the pitches the breakdown marks as the crux, else the one pitch whose grade is the crux grade. Two at most, or it says nothing. */
  const _cxG=(route.cruxGrade||route.grade)?cruxGrade(route.cruxGrade||route.grade):null;
  const _pg=function(r: {grade?: string | null}){return r.grade?splitProtection(String(r.grade)).grade:null;};/* a marked crux pitch counts only when its own grade, if it has one, is the crux grade: "5.10a on pitch 4" over a pitch graded 5.9 would contradict ROUTE BREAKDOWN */let _cxP=_pitches.filter(function(r){return !!r.crux&&(!r.grade||!_cxG||_pg(r)===_cxG);});if(!_cxP.length&&_cxG){const m=_pitches.filter(function(r){return _pg(r)===_cxG;});if(m.length===1)_cxP=m;}
  const _cxOn=_cxP.length===1?" on pitch "+_cxP[0]._badge:_cxP.length===2?" on pitches "+_cxP[0]._badge+" and "+_cxP[1]._badge:"";
  const climbStats=stats.filter(function(t){return CLIMB_L.has(t[0]);}).map(function(t): StatTile{return t[0]==="Crux grade"&&_cxOn?[t[0],String(t[1])+_cxOn,t[2]]:t;});
  const climbFacts: CragFact[]=[];const climbMiss: CragFact[]=_missRows.filter(function(f){return CLIMB_L.has(f[0]);});
  const _sc=scopeCtx(route,disc);
  if(!isNoRackClass(route)){const _rr=rackRows(route);const _rt=_rr.length?null:routeRackFor(route as Parameters<typeof routeRackFor>[0]);if(_rr.length)climbFacts.push(["Rack",_rr.map(rackItemLine).join(" · ")]);else if(_rt&&_rt.length)climbFacts.push(["Rack",_rt.map(function(x: unknown){return String(x).trim();}).filter(Boolean).join(" · ")]);/* a rack stored as text, as Plan's RACK card shows it */else if(fieldScope("rack",_sc))climbMiss.push(["Rack",null,true]);}
  if(!isNoRopeClass(route)){const _rf=ropeworkFacts(route);const _rope=[route.ropeType,_rf.length].filter(Boolean).join(" ").trim();const _rn=String(route.ropeNote||"").trim();if(_rope)climbFacts.push(["Rope",_rope]);else if(_rn)climbFacts.push(["Rope",_rn]);/* the rope note alone, as ROPEWORK shows it */else if(fieldScope("ropeLen",_sc))climbMiss.push(["Rope",null,true]);if(_rf.simul)climbFacts.push(["Simul-climbing",_rf.simul]);}
  facts.filter(function(f){return f[0]==="Location";}).forEach(function(f){climbFacts.unshift(f);});
  facts.filter(function(f){return f[0]==="Variations";}).forEach(function(f){climbFacts.push(f);});
  const _bdId=_pRows.length?"route-breakdown":null;
  const foot=onOpenPlan?<button onClick={function(){onOpenPlan(_bdId);}} style={{...BTN,width:"100%",marginTop:12,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,border:"1px solid "+C.border,background:"transparent",color:C.text,textAlign:"left"}}><span>{_bdId?"Pitch by pitch":"Rack, ropework and descent"}<span style={{display:"block",fontSize:12,fontWeight:500,color:C.textMuted,marginTop:2}}>{/* No count here: the breakdown may describe fewer pitches than the route has (Direct North Buttress: 11 of 21), and the Pitches tile above already says how many. */_bdId?"Route breakdown · on the Plan tab":"On the Plan tab"}</span></span><span aria-hidden="true">→</span></button>:null;
  return <><div>{renderCard({title:"THE OUTING",editTitle:"Edit the outing",editField:"gain",grade:false,stats:stats.filter(function(t){return !CLIMB_L.has(t[0]);}),facts:facts.filter(function(f){return !CLIMB_L.has(f[0]);}),miss:_missRows.filter(function(f){return !CLIMB_L.has(f[0]);}),fa:true,note})}</div><div data-the-climb="" style={{marginTop:12}}>{renderCard({title:"THE CLIMB",editTitle:"Edit the climb",editField:"length",grade:true,stats:climbStats,facts:climbFacts,miss:climbMiss,fa:false,note:null,foot})}</div></>;
}
const pitchAnchorText=function(sum: NonNullable<ReturnType<typeof pitchAnchorSummary>>){return sum.map(function(x){return x[0]+" "+x[1];}).join(" · ");};
