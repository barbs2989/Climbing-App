import type { Climb } from "../types/app.ts";
import { useState } from "react";
import { C, MOUNTAINS, ROUTES, catOf, fuzzyMatchAny, routePlace } from "../../ClimbMatchCore.jsx";
import { ROUTE_PICK_LIM, useRouteSearch } from "../../lib/db.js";
import { USE_DB } from "../../lib/supabase.js";
import { clickable } from "../../lib/clickable";
import DiscIcon from "./DiscIcon.tsx";
import PlaceMatches, { type PlaceHit } from "./PlaceMatches.tsx";
import ClimbBrowseByArea from "./ClimbBrowseByArea.tsx";
import type { PickedRoute } from "./DbClimbPicker.tsx";

/** A climb as this search hands it back: a seed route or a `dbRouteToCamel` row. */
export interface FoundClimb extends Pick<Climb, "id" | "name" | "grade" | "mountainId"> { _dbArea?: { name?: string } | null; _placeHint?: string | null; }
/** The slice of a `useRouteSearch` result this component reads. */
interface RouteSearchQuery { data?: FoundClimb[] | null; isFetching?: boolean; isError?: boolean; }

export interface ClimbNameSearchProps {
  onPick: (route: FoundClimb) => void;
  /** Climbs that already have an active crew of yours: listed, but not offered again (as the saved list does). */
  formedIds?: ReadonlyArray<string>;
  /** A line under the empty box. */
  hint?: string;
}

/* A CLIMB BY NAME, OR BY BROWSING: Partners › By Route's box (owner 2026-12-16: crews by route "don't have the hierarchy selection
   like find partners does"). The same box, the same Places a name also matches (each opens the drill-down AT that place), the
   same climb rows, and the same Browse by area (country → state → crag → climb). Rows are kept only when the climb's own name, or
   the peak or crag it is on, answers the query -- the catalog search also expands a matched AREA to every route under it. */
export default function ClimbNameSearch({ onPick, formedIds, hint = "Type a route’s name, or the peak or crag it’s on — or browse to it." }: ClimbNameSearchProps) {
  const [query, setQuery] = useState(""), [browse, setBrowse] = useState(false), [openPlace, setOpenPlace] = useState<PlaceHit | null>(null);
  const q = query.trim().toLowerCase();
  const seed: [FoundClimb, { name?: string }][] = q ? ROUTES.map(r => [r as FoundClimb, (MOUNTAINS.find(m => m.id === r.mountainId) || {}) as { name?: string }] as [FoundClimb, { name?: string }]).filter(p => fuzzyMatchAny(q, p[0].name, p[1].name)) : [];
  const db: RouteSearchQuery = useRouteSearch(USE_DB ? q : "", ROUTE_PICK_LIM);
  const matches = [...seed, ...(db.data || []).filter(d => !seed.some(p => p[0].id === d.id)).map(d => [d, (MOUNTAINS.find(m => m.id === d.mountainId) || d._dbArea || {}) as { name?: string }] as [FoundClimb, { name?: string }]).filter(p => fuzzyMatchAny(q, p[0].name, p[1].name, p[0]._placeHint))];
  const formed = new Set((formedIds || []).map(String));
  const pick = (r: FoundClimb | PickedRoute) => { setBrowse(false); setOpenPlace(null); onPick(r as FoundClimb); };
  const row = (r: FoundClimb) => { const off = formed.has(String(r.id)); return <div key={r.id} {...(off ? {} : clickable(() => pick(r)))} aria-disabled={off || undefined} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 12px",marginBottom:6,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,cursor:off?"default":"pointer",opacity:off?0.6:1}}><span style={{fontSize:17,flexShrink:0}}><DiscIcon d={catOf(r)} size={18}/></span><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{r.name}</div><div style={{fontSize:12,color:C.textSub}}>{[r.grade,routePlace(r)].filter(Boolean).join(" · ")}</div></div>{off?<span style={{fontSize:11.5,color:C.textMuted,flexShrink:0}}>Crew formed</span>:null}</div>; };
  return <div><input aria-label="Search routes by name" value={query} onChange={e => { setQuery(e.target.value); setOpenPlace(null); }} placeholder="Search routes by name or peak…" style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${C.field}`,background:C.surface,color:C.text,fontSize:14,outline:"none",boxSizing:"border-box"}}/>{!q?<div><div style={{marginTop:8,fontSize:12,color:C.textMuted,lineHeight:1.5}}>{hint}</div>{USE_DB?<ClimbBrowseByArea open={browse} setOpen={setBrowse} onPickRoute={pick}/>:null}</div>:<><PlaceMatches q={q} open={openPlace} setOpen={setOpenPlace} onPickRoute={pick}/>{openPlace?null:matches.length?<div style={{marginTop:8,maxHeight:300,overflowY:"auto",overscrollBehavior:"contain"}}>{matches.slice(0,ROUTE_PICK_LIM).map(p=>row(p[0]))}{matches.length>ROUTE_PICK_LIM?<div style={{fontSize:12,color:C.textMuted,textAlign:"center",padding:"8px 0"}}>+{matches.length-ROUTE_PICK_LIM} more — keep typing to narrow</div>:null}{db.isFetching?<div style={{fontSize:11.5,color:C.textMuted,textAlign:"center",padding:"8px 0"}}>Searching the full catalog…</div>:db.isError?<div style={{fontSize:11.5,color:C.amber,textAlign:"center",padding:"8px 0"}}>Couldn’t search the full catalog — showing local results only</div>:null}</div>:<div style={{marginTop:10,fontSize:12,color:C.textMuted,textAlign:"center",padding:16}}>{db.isFetching?"Searching…":"No routes match that search."}</div>}</>}</div>;
}
