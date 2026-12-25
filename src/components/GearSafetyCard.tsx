import { C } from "../../ClimbMatchCore.jsx";
import { gearSafetyFacts } from "../../lib/rack";
import CardHead from "./CardHead.tsx";

/** The route fields the card reads (gearSafetyFacts reads the rack columns too). */
export interface GearSafetyRoute {
  discipline?: string | null;
  bolts?: number | string | null;
  anchor?: string | null;
  fixedGear?: string | null;
}

/** GEAR & SAFETY off the crags (alpine, ice, mixed, mountaineering, scrambling, and a sport or trad line on a peak): what
 * is already on the climb and how it protects, under the RACK card that says what to carry. A crag route draws the same
 * facts in TechStats' GEAR & SAFETY section. Draws nothing when the route states none of them.
 */
export default function GearSafetyCard({route}: {route: GearSafetyRoute}){
  const f=gearSafetyFacts(route);
  const rows: [string,string][]=([["Bolts",f.bolts?String(f.bolts):""],["Anchor",f.anchor],["Fixed gear",f.fixed],["Protection notes",f.notes]] as [string,string][]).filter(function(r){return !!r[1];});
  if(!rows.length)return null;
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:`1px solid ${C.border}`,marginTop:12}}>
    <CardHead style={{marginBottom:3}}>GEAR & SAFETY</CardHead>
    {rows.map(function(r){return <div key={r[0]} style={{display:"flex",gap:12,fontSize:12.5,lineHeight:1.55,marginTop:6}}><div style={{width:112,flexShrink:0,color:C.textMuted}}>{r[0]}</div><div style={{color:C.textSub,overflowWrap:"anywhere",minWidth:0}}>{r[1]}</div></div>;})}
  </div>;
}
