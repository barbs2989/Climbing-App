import { C, photoAlt } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable";
import { useImgAspect, TOPO_IMG } from "../../lib/topoMarks.jsx";
import MediaImg from "./MediaImg.tsx";
import TopoLineOverlay, { type TopoLine } from "./TopoLineOverlay.tsx";
import TopoNeighbourLines, { type TopoNeighbour } from "./TopoNeighbourLines.tsx";

/** A topo photo as the strip lists it. */
export interface TopoThumbPhoto {
  url: string;
  alt?: string | null;
  /** Its drawn lines; the first is the one shown. */
  lines: TopoLine[];
  /** The other climbs drawn on the same photo (0578), faint under this route's line. */
  neighbours?: TopoNeighbour[] | null;
}
export interface TopoThumbProps {
  p: TopoThumbPhoto;
  onOpen: () => void;
  /** What a screen reader hears for the tile; the strip's own wording when unset. */
  label?: string | null;
}

/** One topo in the strip: the photo at its own shape, the other climbs on it faintly, its first line drawn over them, how many lines, and the line's label. Reads `C` at render time. Moved verbatim from RouteDetail.jsx; only the types were added. */
export default function TopoThumb({p,onOpen,label}: TopoThumbProps){
  const [ar,arOnLoad]=useImgAspect();
  const canonical=p.lines[0];const others=p.neighbours||[];
  return <div {...clickable(onOpen)} aria-label={(label||(canonical?"Open topo photo":"Open topo photo — no line drawn yet"))+(p.alt?": "+p.alt:"")} style={{flexShrink:0,width:132,aspectRatio:ar||"1 / 1",position:"relative",borderRadius:12,overflow:"hidden",border:"1px solid "+C.border,cursor:"pointer",background:C.card}}>
    <MediaImg loading="lazy" decoding="async" src={p.url} alt={photoAlt(p.alt,"Topo photo")} onLoad={arOnLoad} style={TOPO_IMG}/>
    <TopoNeighbourLines lines={others} lineW={1}/>
    {canonical?<TopoLineOverlay points={canonical.points} variants={canonical.variants} pins={canonical.pins} pinSize={12}/>:null}
    {/* A photo with other climbs on it is not blank: they show, and only a bare photo is veiled. */}
    {(!canonical&&!others.length)?<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(0,0,0,0.45)",color:C.onSolid,fontSize:11,fontWeight:700,textAlign:"center",padding:8}}>No line drawn</div>:null}
    {p.lines.length>1?<span style={{position:"absolute",top:5,right:5,background:"rgba(0,0,0,0.65)",color:C.onSolid,fontSize:10,fontWeight:700,borderRadius:12,padding:"2px 8px"}}>{p.lines.length+" lines"}</span>:null}
    {canonical&&canonical.label?<span style={{position:"absolute",left:5,right:5,bottom:5,background:"rgba(0,0,0,0.65)",color:C.onSolid,fontSize:10,fontWeight:700,borderRadius:8,padding:"2px 8px",overflowWrap:"anywhere"}}>{canonical.label}</span>:null}
  </div>;
}
