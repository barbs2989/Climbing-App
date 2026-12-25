import { Fragment } from "react";
import { C, SUB_LABEL, climbsAPeak, uElev } from "../../ClimbMatchCore.jsx";
import { itinDayCount } from "../../lib/outing.js";
import { planTimes } from "../../lib/planTimes.js";
import { tripLegGeometry, fmtLegKm, fmtLegHrs, publishedLegClimb } from "../../lib/tripLegs.js";

/** A stat on a leg card: its label, then its value. */
type LegStat = [string, string];
/** A leg card: its heading and the stats it prints (a null is a stat the route has no number for). */
type Leg = [string, (LegStat | null)[]];
export interface SummitLegsCardProps {
  route: Parameters<typeof tripLegGeometry>[0];
  /** The Full trip time settings (pace, pack, party, departure). */
  calc: Parameters<typeof planTimes>[1];
}

/** THE COLUMNS, the same for both legs (owner note, 2026-12-24: "Trailhead to summit and summit to trailhead
   details need to align"): distance; the leg's main climb or drop; the height it gives back on the way; time.
   Each pairs a stat with the same ground walked the other way, so Gain sits over Drop and Loss over Regain. */
const COLUMNS: string[][]=[["Distance"],["Gain","Drop"],["Loss","Regain","Loss on the way in","Regain on the way out"],["Time"]];

/** One stat, its value over its label. The type and gap shrink a little under 390px so four columns still fit a 320px phone. */
export function LegStatCell({label,value}: {label: string; value: string}){
  return <div style={{minWidth:0}}><div style={{fontSize:"clamp(12px,3.6vw,14px)",fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{value}</div><div style={{fontSize:11,color:C.textMuted}}>{label}</div></div>;
}

/** The legs and the note under them, as the card prints them and as the printed route sheet does (lib/routeSheet.js), so the two cannot differ.
    `down` is the way back exactly as `shown` has it: the DESCENT section's strip prints it, heading included. */
export function summitLegs(route: SummitLegsCardProps["route"],calc: SummitLegsCardProps["calc"]): {shown: [string, LegStat[]][]; down: [string, LegStat[]] | null; note: string} {
  const pt=planTimes(route,calc);const g=tripLegGeometry(route);
  const {disc,gainFt,dropFt,km,hasKm,whole,outBack,legKm}=g;
  const top=climbsAPeak(route)||disc==="alpine"||disc==="mountaineering"||disc==="hiking"||disc==="scrambling"?"summit":"top of the climb";
  /* The downhill on the way up and the uphill on the way home: PUBLISHED figures only (publishedLegClimb,
     routes.approach_loss_ft / return_gain_ft) — the app does no arithmetic of its own here (owner, 2026-11-14). */
  const pc=publishedLegClimb(route);
  const upLoss: LegStat|null=pc.upLoss?["Loss","↓ "+uElev(pc.upLoss)]:null;
  const downGain: LegStat|null=pc.downGain?["Regain","↑ "+uElev(pc.downGain)]:null;
  /* On a loop or point-to-point the stored gain is the WHOLE outing (effDistIsWholeTrip), so printing it under
     TRAILHEAD TO SUMMIT overstated the leg: Goode NE Buttress read 10,700 ft to a summit 4,720 ft above its
     trailhead. The leg gets no gain of its own (none is published per leg); the note states the outing's. */
  const legGainFt=whole?null:gainFt;
  const upFloor=!pt.walkInKnown||!pt.climbKnown;const downFloor=!pt.walkOutKnown;
  /* A leg with nothing to time prints no Time, on planTimes' own test -- the one Full trip time's N/A reads --
     rather than "≥0.0hr" beside a tile that says N/A. */
  const upTimed=pt.approachTimed||pt.climbTimed||pt.climbToStartH>0;
  /* Down the way you came up: a Gain on the way up always has its Drop, whether or not a distance is on file
     (198 out-and-backs printed the one without the other). A loop or point-to-point has neither. */
  const downDrop: LegStat|null=dropFt&&(legKm||(outBack&&legGainFt))?["Drop","↓ "+uElev(dropFt)]:null;
  const legs: Leg[]=pt.publishedIsWholeDay
    ?[["CAR TO CAR",[hasKm?["Distance",fmtLegKm(outBack&&!whole?km*2:km)]:null,gainFt?["Gain","↑ "+uElev(gainFt)]:null,upLoss?["Loss on the way in",upLoss[1]]:null,downGain?["Regain on the way out",downGain[1]]:null,pt.anyTimed?["Time",fmtLegHrs(pt.tripH,upFloor||downFloor)]:null]]]
    /* A leg that starts or ends at CAMP (upFromCamp / downToCamp) prints its time only: the stored gain,
       distance, loss and regain are measured from the TRAILHEAD, and would read as the camp leg's own. */
    :[[(pt.upFromCamp?"CAMP":"TRAILHEAD")+" TO "+top.toUpperCase(),pt.upFromCamp?[upTimed?["Time",fmtLegHrs(pt.totalH,upFloor)]:null]:[legKm?["Distance","~"+fmtLegKm(legKm)]:null,legGainFt?["Gain","↑ "+uElev(legGainFt)]:null,upLoss,upTimed?["Time",fmtLegHrs(pt.totalH,upFloor)]:null]],
      [top.toUpperCase()+(pt.downToCamp?" TO CAMP":" TO TRAILHEAD"),pt.downToCamp?[pt.descentTimed?["Time",fmtLegHrs(pt.downH,downFloor)]:null]:[legKm?["Distance","~"+fmtLegKm(legKm)]:null,downDrop,downGain,pt.descentTimed?["Time",fmtLegHrs(pt.downH,downFloor)]:null]]];
  const shown=legs.map(function(l): [string, LegStat[]] {return [l[0],l[1].filter(function(s): s is LegStat {return s!==null;})];}).filter(function(l){return l[1].length;});
  const down=shown.find(function(l){return l[0].startsWith(top.toUpperCase()+" TO ");})||null;
  const days=itinDayCount(route);
  const note=(""
    +(whole&&gainFt&&!pt.publishedIsWholeDay?" The whole outing gains "+uElev(gainFt)+".":"")
    +(!pt.publishedIsWholeDay&&hasKm&&!legKm?" This route does not come back the way it goes: "+fmtLegKm(km)+" for the whole outing.":"")
    +(days>1?" Usually done over "+days+" days — the Trip plan below splits it by day.":"")).trim();
  return {shown,down,note};
}
/** TRAILHEAD TO SUMMIT · SUMMIT TO TRAILHEAD (owner, 2026-10-21): the two legs a party plans the day by, under
   the trailhead card, so the drive, the coordinates and how long it is from the car to the top and back sit
   together. Laid out the way The Mountaineers' route pages print their trip profile — one row per leg, each
   with its time, gain and distance. The times come from planTimes() at the pace, pack, party and departure
   the climber set in Full trip time (passed in as `calc`), so this card, the Descent section and Full trip
   time are one estimate and cannot disagree. A stored leg wins there and here alike. It sits OUTSIDE
   TrailheadCard on purpose: that card carries no stat tiles (check:trailhead-directions section 7).
   GAIN only where the stored gain is the whole climb to the top — the rule TECH STATS labels it by — and
   DISTANCE per leg only on a route that comes back the way it went; a loop or point-to-point gives the
   whole outing once instead of inventing a split.
 *
 * Reads `C` at render time. Moved verbatim from RouteDetail.jsx; only the types were added.
 */
export default function SummitLegsCard({route,calc}: SummitLegsCardProps){
  const {shown,note}=summitLegs(route,calc);
  if(!shown.length)return null;
  /* One grid for the two legs, so a stat sits exactly over its pair. Only columns some leg fills are drawn, and
     a leg with no number for one shows a dash there: the gap reads as "not known", never as a shifted column. */
  const cols=shown.length>1?COLUMNS.filter(function(c){return shown.some(function(l){return l[1].some(function(s){return c.includes(s[0]);});});}):null;
  return <div style={{background:C.surface,borderRadius:12,padding:"4px 12px 12px",border:"1px solid "+C.border,marginBottom:12}}>
    {cols?<div data-leg-grid="1" style={{display:"grid",gridTemplateColumns:"max-content ".repeat(cols.length-1)+"minmax(max-content,1fr)",columnGap:"clamp(8px,4vw,24px)"}}>
      {shown.map(function(l,i){return <Fragment key={l[0]}>
        <div style={{...SUB_LABEL,gridColumn:"1 / -1",padding:"8px 0 4px",marginTop:i===0?0:8,borderTop:i===0?"none":"1px solid "+C.borderLight}}>{l[0]}</div>
        {cols.map(function(c){const s=l[1].find(function(x){return c.includes(x[0]);});return <LegStatCell key={c[0]} label={s?s[0]:c[Math.min(i,c.length-1)]} value={s?s[1]:"—"}/>;})}
      </Fragment>;})}
    </div>
    :shown.map(function(l){return <div key={l[0]} style={{padding:"8px 0"}}>
      <div style={{...SUB_LABEL,marginBottom:4}}>{l[0]}</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"4px 18px"}}>{l[1].map(function(s){return <LegStatCell key={s[0]} label={s[0]} value={s[1]}/>;})}</div>
    </div>;})}
    <div style={{fontSize:11.5,color:C.textMuted,lineHeight:1.45,marginTop:4}}>{note}</div>
  </div>;
}
