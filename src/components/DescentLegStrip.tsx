import { C, SUB_LABEL } from "../../ClimbMatchCore.jsx";
import type { planTimes } from "../../lib/planTimes.js";
import type { tripLegGeometry } from "../../lib/tripLegs.js";
import { summitLegs, LegStatCell } from "./SummitLegsCard.tsx";

export interface DescentLegStripProps {
  route: Parameters<typeof tripLegGeometry>[0];
  /** The Full trip time settings (pace, pack, party, departure). */
  calc: Parameters<typeof planTimes>[1];
}

/** THE DESCENT'S OWN LEG, at the top of the DESCENT section: the way down exactly as SummitLegsCard prints it
   under GETTING THERE, heading and stats alike, because it IS that leg (summitLegs().down). It used to build
   its own and always say SUMMIT TO TRAILHEAD, over a leg the card above called TOP OF THE CLIMB TO TRAILHEAD or
   SUMMIT TO CAMP. A leg that is only a time to the trailhead (a loop or point-to-point, which has no split to
   print) is left to the trip profile above. Renders nothing when there is no leg.
 *
 * Reads `C` at render time.
 */
export default function DescentLegStrip({route,calc}: DescentLegStripProps){
  const {down}=summitLegs(route,calc);
  if(!down||(!/ TO CAMP$/.test(down[0])&&!down[1].some(function(s){return s[0]==="Distance"||s[0]==="Drop";})))return null;
  return <div style={{background:C.surface,borderRadius:12,padding:"8px 12px",marginBottom:8,border:"1px solid "+C.border}}>
    <div style={{...SUB_LABEL,marginBottom:4}}>{down[0]}</div>
    <div style={{display:"flex",flexWrap:"wrap",gap:"4px 16px"}}>{down[1].map(function(s){return <LegStatCell key={s[0]} label={s[0]} value={s[1]}/>;})}</div>
  </div>;
}
