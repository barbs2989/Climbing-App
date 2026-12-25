import { photoAlt } from "../../ClimbMatchCore.jsx";
import { useImgAspect, TOPO_IMG } from "../../lib/topoMarks.jsx";
import MediaImg from "./MediaImg.tsx";
import TopoLineOverlay from "./TopoLineOverlay.tsx";
import TopoNeighbourLines from "./TopoNeighbourLines.tsx";
import type { TopoThumbPhoto } from "./TopoThumb.tsx";

export interface TopoSlideProps {
  p: TopoThumbPhoto;
  /** The slide's height in px; the photo is fitted inside it, never cropped. */
  height: number;
  /** Where it sits in the carousel, for its accessible name. */
  i: number;
  n: number;
  /** On show or next to it: load now rather than when scrolled to. */
  near: boolean;
  onOpen: () => void;
}

/**
 * One topo in the route page's carousel: the photo as large as the slide allows, with this climb's line, its markers
 * and the other climbs on the same photo drawn over it. The inner box takes the photo's own aspect, because a stored
 * point is a percentage of its CONTAINER (see `useImgAspect`): a letterboxed frame would shift every line.
 */
export default function TopoSlide({p,height,i,n,near,onOpen}: TopoSlideProps){
  const [ar,arOnLoad]=useImgAspect();
  const line=p.lines[0];const others=p.neighbours||[];
  const wh=ar?ar.split("/").map(Number):null;const r=wh&&wh[1]?wh[0]/wh[1]:null;
  return <button onClick={onOpen} aria-label={"Open topo "+(i+1)+" of "+n+(line?"":", no line drawn yet")+(p.alt?": "+p.alt:"")} style={{display:"flex",alignItems:"center",justifyContent:"center",width:"100%",height:"100%",padding:0,border:"none",background:"#000",cursor:"zoom-in"}}>
    <span style={{position:"relative",display:"block",width:r?"min(100%, "+Math.round(height*r)+"px)":"100%",...(r?{aspectRatio:String(r)}:{height:"100%"})}}>
      <MediaImg loading={near?"eager":"lazy"} decoding="async" thumb={520} src={p.url} alt={photoAlt(p.alt,"Topo photo")} onLoad={arOnLoad} style={TOPO_IMG}/>
      {/* Lines wait for the photo's shape: drawn on the unsized box they would sit off the rock for a moment. */}
      {r?<TopoNeighbourLines lines={others} lineW={1.4} lettered/>:null}
      {r&&line?<TopoLineOverlay points={line.points} variants={line.variants} pins={line.pins} pinSize={16}/>:null}
    </span>
    {(!line&&!others.length)?<span style={{position:"absolute",left:10,bottom:10,background:"rgba(0,0,0,0.66)",color:"#fff",fontSize:12,fontWeight:700,padding:"4px 12px",borderRadius:12}}>No line drawn yet</span>:null}
    {p.lines.length>1?<span style={{position:"absolute",left:10,top:10,background:"rgba(0,0,0,0.66)",color:"#fff",fontSize:12,fontWeight:700,padding:"4px 12px",borderRadius:12}}>{p.lines.length+" lines"}</span>:null}
  </button>;
}
