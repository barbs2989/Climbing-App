import { C, catOf } from "../../ClimbMatchCore.jsx";
import { EMPTY_ARR } from "../../lib/emptyArr.js";
import { NEIGHBOUR_FADE } from "../../lib/neighbourFade.js";
import type { NeighbourRow } from "./WallNeighbours.tsx";

export interface BoulderNeighboursProps {
  rows?: NeighbourRow[] | null;
  routeId: string;
  /** The problem's own area (its boulder, or a sector). */
  areaName?: string | null;
  onOpen?: ((row: NeighbourRow) => void) | null;
}

const BOULDER_GROUP_RX=/\b(sector|area|boulders|blocs|field|circuit|zone|cluster|garden|park|woods|forest|hill|ridge|canyon|gulch|trail|valley)s?\b/i;

/** ON THIS BOULDER (owner's note, 2026-10-23): a boulder carries several problems and variations, so a problem page
   steps to the others on the same boulder — never "next door" or left/right, which is the wall's language. The boulder
   is the problem's own area, as Mountain Project files it ("Routes in Solitary Boulder"); an area whose NAME says it is
   a group of boulders (a sector, a field) reads "in this area" instead, so the card never calls a sector a boulder.
   Mountain Project's stored order goes first, then problems with none by name, the crag list's own convention.
 *
 * Reads `C` at render time. Moved verbatim from RouteDetail.jsx; only the types were added.
 */
export default function BoulderNeighbours({rows,routeId,areaName,onOpen}: BoulderNeighboursProps){const probs=(rows||EMPTY_ARR).filter(function(r){return catOf(r)==="bouldering";}).slice().sort(function(a,b){if(a.sort_order!=null&&b.sort_order!=null)return a.sort_order-b.sort_order;if(a.sort_order!=null)return -1;if(b.sort_order!=null)return 1;return String(a.name||"").localeCompare(String(b.name||""));});const i=probs.findIndex(function(r){return r.id===routeId;});if(i<0||probs.length<2)return null;const prev=probs[i-1],next=probs[i+1];
  const group=!areaName||BOULDER_GROUP_RX.test(areaName),where=group?"in this area":"on this boulder";
  /* The SAME thin strip as NEXT DOOR on a sport or trad climb (owner, 2026-12-09: "needs to look like how sport, trad
     routes. it's way too large"): one row, no card, no heading above it. Only the words differ. */
  /* The names are faded, as on Mountain Project, so this climb stays the one that stands out (lib/neighbourFade.js). */
  const one={overflowWrap:"anywhere",lineHeight:1.25} as const;
  const nameOf=function(r: NeighbourRow){return (r.name||"").trim()||"Unnamed problem";};
  const btn=function(r: NeighbourRow,side: "prev" | "next"){const L=side==="prev";return <button key={side} onClick={function(){if(onOpen)onOpen(r);}} aria-label={"Open "+nameOf(r)+(r.grade?", "+r.grade:"")+", the "+(L?"previous":"next")+" problem "+where} style={{minWidth:0,minHeight:40,display:"flex",alignItems:"center",justifyContent:L?"flex-start":"flex-end",gap:8,background:"transparent",border:"none",padding:L?"4px 6px 4px 10px":"4px 10px 4px 6px",cursor:"pointer",textAlign:L?"left":"right",color:C.text}}>{L?<span aria-hidden="true" style={{fontSize:16,fontWeight:700,color:C.blue,flexShrink:0}}>‹</span>:null}<span style={{minWidth:0,opacity:NEIGHBOUR_FADE,display:"flex",flexDirection:"column",alignItems:L?"flex-start":"flex-end"}}><span style={{...one,maxWidth:"100%",fontSize:13,fontWeight:500,color:C.text}}>{nameOf(r)}</span>{r.grade?<span style={{...one,maxWidth:"100%",fontSize:11.5,color:C.text}}>{r.grade}</span>:null}</span>{L?null:<span aria-hidden="true" style={{fontSize:16,fontWeight:700,color:C.blue,flexShrink:0}}>›</span>}</button>;};
  const edge=function(t: string,L: boolean){return <div style={{alignSelf:"center",padding:"0 12px",fontSize:11.5,color:C.text,opacity:NEIGHBOUR_FADE,textAlign:L?"left":"right"}}>{t}</div>;};
  return <nav aria-label={group?"Problems in this area":"Problems on this boulder"} data-cm-next-door="" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto minmax(0,1fr)",alignItems:"center",background:C.surface,borderBottom:"1px solid "+C.border}}>{prev?btn(prev,"prev"):edge("First",true)}<div style={{textAlign:"center",padding:"0 4px",lineHeight:1.15}}><div style={{fontSize:10,fontWeight:800,letterSpacing:0.5,color:C.label}}>{group?"IN THIS AREA":"ON THIS BOULDER"}</div><div style={{fontSize:11,color:C.textSub}} title={"Problem "+(i+1)+" of "+probs.length+(areaName?(group?" in ":" on ")+areaName:" "+where)}>{(i+1)+" of "+probs.length}</div></div>{next?btn(next,"next"):edge("Last",false)}</nav>;}
