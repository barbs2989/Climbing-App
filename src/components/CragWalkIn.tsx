import { C, renderProse } from "../../ClimbMatchCore.jsx";
import EditIconButton from "./EditIconButton.tsx";
import { walkInOf } from "../../lib/areaInherit.js";

/** The crag's own walk-in, as the area row stores it. */
export interface CragWalkInArea {
  approach?: string | null;
  /** Filed on a WALL with no walk-in of its own: the nearest crag above it that has one (lib/areaInherit.js). */
  upWalkIn?: { name?: string | null; approach?: string; approachMin?: number | null } | null;
  /** Minutes on foot; drawn only when it is a number of zero or more. */
  approachMin?: number | string | null;
}
export interface CragWalkInProps {
  /** The route; its crag is read from `_dbArea`. Nothing renders without a walk-in text. */
  route?: { _dbArea?: (CragWalkInArea & { name?: string | null }) | null } | null;
  /** The climb's OWN approach paragraph, when it says something the crag's walk-in does not (RoutePlanTab drops a repeat). */
  own?: string | null;
  /** Opens the editor at the climb's own paragraph. */
  onEditOwn?: (() => void) | null;
}

/**
 * The crag's walk-in as an APPROACH CARD: the same card a mountain route's way in gets (ApproachVariants), so the
 * APPROACH section has one look on every discipline (owner note 2026-12-25, Zig Zag on Mount Erie: "looks like an
 * alpine approach ... I like what we did but I haven't seen that section on other trad routes"). Top to bottom, as on
 * that card: the name, the time on foot, the walk, then the climb's own paragraph. Until then it was a box headed
 * WALK-IN with a plain paragraph, and a climb that stored a paragraph of its own drew a second, unnamed box under it.
 * Reads `C` at render time.
 */
export default function CragWalkIn({route,own,onEditOwn}: CragWalkInProps){const w=walkInOf(route);if(!w)return null;const t=w.approach;
  /* A wall with no walk-in of its own shows its crag's, and says whose it is (lib/areaInherit.js). A wall WITH
     its own walk-in under a crag that has one shows the crag's first, then the wall's leg (w.first). */
  const f=w.first;
  const mins=w.approachMin!=null?Math.round(w.approachMin):null;
  const fm=f&&f.approachMin!=null?Math.round(f.approachMin):null;
  /* The facts line gives the whole walk's minutes: both legs when both are known, one leg alone when it is the only one shown. */
  const m=f?(mins!=null&&fm!=null?mins+fm:null):mins;
  const place=w.from||w.wall||(route&&route._dbArea&&route._dbArea.name)||"the crag";
  const P={fontSize:12.5,color:C.textSub,lineHeight:1.6};
  const leg=function(label: string,legMin: number | null){return <div style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:12,fontWeight:700,color:C.text,margin:"0 0 3px"}}><span>{label}</span>{legMin!=null?<span style={{fontWeight:400,color:C.textMuted}}>{"about "+legMin+" min"}</span>:null}</div>;};
  return <div data-approach-card="walk" style={{background:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${C.border}`}}>
    <div style={{fontSize:13.5,fontWeight:800,color:C.text,wordBreak:"break-word",marginBottom:6}}>{"Walk in to "+place}</div>
    {m!=null||w.from?<div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",marginBottom:7,fontSize:11.5,color:C.textSub}}>{m!=null?<span>{"about "+m+" min on foot"}</span>:null}{w.from?<span style={{color:C.textMuted}}>Shared by every climb there</span>:null}</div>:null}
    {f?<>{leg("To "+f.name,fm)}<div style={{marginBottom:10}}>{renderProse(f.approach,P)}</div>{leg("Then to "+(w.wall||"this wall"),mins)}</>:null}
    {renderProse(t,P)}
    {own?<div style={{marginTop:9}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:4}}><div style={{fontSize:9.5,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.5}}>This climb</div>{onEditOwn?<EditIconButton onClick={onEditOwn} title="Edit this climb's approach"/>:null}</div>{renderProse(own,{fontSize:13,color:C.textSub,lineHeight:1.7})}</div>:null}
  </div>;}
