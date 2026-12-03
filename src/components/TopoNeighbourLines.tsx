import { TOPO_NEIGHBOUR } from "../../lib/topoMarks.jsx";
import TopoStroke from "./TopoStroke.tsx";
import type { TopoPoint } from "./TopoLineOverlay.tsx";

/** Another climb's line on a shared topo photo (0568), as the route page draws and names it. */
export interface TopoNeighbour {
  routeId: string;
  name: string;
  /** Its place on this photo, counted left to right at the base of each line (1-based). */
  n: number;
  /** What the photo and its key print for it: a LETTER (A, B, C...), never a number, so it cannot be read as one of this route's numbered belays (code review of #4174). */
  tag: string;
  points: TopoPoint[];
}
export interface TopoNeighbourLinesProps {
  lines?: TopoNeighbour[] | null;
  /** Draw each line's number at its base, to match the key under the enlarged topo. */
  numbered?: boolean;
  /** Line width in px (default 1.4). */
  lineW?: number;
}

/** The lowest point of a line: where the climb starts, and where a guidebook topo puts its number. */
export function topoBase(points: TopoPoint[]): TopoPoint {
  return points.reduce(function(a,p){return p.y>a.y?p:a;},points[0]);
}

/** A `topo_lines` row as the neighbour list reads it, with its route's name embedded (lib/db-photos `TOPO_SELECT`). */
export interface TopoNeighbourSource {
  route_id?: string | number | null;
  created_at?: string | null;
  moderation?: string | null;
  points?: TopoPoint[] | null;
  routes?: {name?: string | null} | null;
}

/**
 * The other climbs on a photo, for the page of `routeId`: each one's NEWEST visible line (as this route's own first
 * line is its newest), counted left to right by where it starts, as a printed wall topo counts its lines, and LETTERED.
 */
export function topoNeighbours(lines: TopoNeighbourSource[] | null | undefined, routeId: string | number): TopoNeighbour[] {
  const latest: Record<string, TopoNeighbourSource> = {};
  (lines||[]).forEach(function(l){
    if(l.route_id==null||String(l.route_id)===String(routeId))return;
    if(l.moderation&&l.moderation!=="visible")return;
    if(!l.points||l.points.length<2)return;
    const k=String(l.route_id);const cur=latest[k];
    if(!cur||(l.created_at||"")>(cur.created_at||""))latest[k]=l;
  });
  return Object.keys(latest).map(function(k){const l=latest[k];return {routeId:k,name:(l.routes&&l.routes.name)||"Another climb",n:0,tag:"",points:l.points as TopoPoint[]};})
    .sort(function(a,b){return topoBase(a.points).x-topoBase(b.points).x;})
    .map(function(o,i){return Object.assign(o,{n:i+1,tag:i<26?String.fromCharCode(65+i):String(i+1)});});
}

/**
 * The OTHER climbs drawn on a shared topo photo: thin pale lines under this route's red one, each lettered at its
 * base when `numbered`. Fills its container, which must be the painted photo (see `useImgAspect`). Decorative: the
 * key under the enlarged topo names every letter.
 */
export default function TopoNeighbourLines({lines,numbered,lineW}: TopoNeighbourLinesProps){
  const ls=(lines||[]).filter(function(l){return l.points&&l.points.length>=2;});
  if(!ls.length)return null;
  const lw=lineW||1.4;
  return <>
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}}>
      {ls.map(function(l){return <TopoStroke key={l.routeId} points={l.points} color={TOPO_NEIGHBOUR} w={lw}/>;})}
    </svg>
    {numbered?ls.map(function(l){const b=topoBase(l.points);return <span key={"n"+l.routeId} aria-hidden="true" style={{position:"absolute",left:b.x+"%",top:b.y+"%",transform:"translate(-50%,-50%)",display:"inline-flex",alignItems:"center",justifyContent:"center",minWidth:16,height:16,padding:"0 4px",borderRadius:8,background:TOPO_NEIGHBOUR,color:"#111",border:"1px solid #111",fontSize:10,fontWeight:800,lineHeight:1,boxSizing:"border-box",pointerEvents:"none"}}>{l.tag}</span>;}):null}
  </>;
}
