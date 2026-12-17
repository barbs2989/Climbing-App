import { C, MOUNTAINS } from "../../ClimbMatchCore.jsx";
import { useCatalogAreaSearch } from "../../lib/db.js";
import { USE_DB } from "../../lib/supabase.js";

/** One catalog area the search found (`searchCatalogAreas`' row), or a seed area on the demo path. */
export interface AreaHit {
  id: string;
  name: string;
  area_type?: string | null;
  /** The places above it, outermost first ("Washington", "North Cascades"); the row prints the last two. */
  trail?: ReadonlyArray<string> | null;
}
/** The slice of a `useCatalogAreaSearch` result this component reads. */
interface AreaSearchQuery { data?: { rows?: AreaHit[]; fuzzy?: boolean } | null; isError?: boolean; isPending?: boolean; }

export interface AreaNameSearchProps {
  query: string;
  setQuery: (q: string) => void;
  onPick: (hit: AreaHit) => void;
  placeholder?: string;
  /** A reason a hit cannot be picked here ("Too broad"), printed in place of its type; null when it can. */
  refuse?: (hit: AreaHit) => string | null;
}

/* AREA BY NAME: the search box of Partners › By Area (owner 2026-12-16: "make the ui all consistent for finding a partner or
   crew by area and route. I like how partners looks"). One component so Crews › Find, + Create a crew › By Area and Start a crew
   at an area ask for a place in the same box, with the same rows: any crag, canyon, range or state in the catalog, every state,
   its place above it, its type. A failed read says so; nothing found says how to search instead. The demo path searches the seed tree. */
export default function AreaNameSearch({ query, setQuery, onPick, placeholder = "Search any crag, canyon, range or state", refuse }: AreaNameSearchProps) {
  const q = query.trim();
  const search: AreaSearchQuery = useCatalogAreaSearch(USE_DB ? query : "", 20);
  const seedHits: AreaHit[] = !USE_DB && q ? MOUNTAINS.filter(m => (m.name || "").toLowerCase().includes(q.toLowerCase())).slice(0, 20).map(m => ({ id: m.id, name: m.name, area_type: m.areaType || null, trail: [((MOUNTAINS.find(x => x.id === m.parentId) || {}) as { name?: string }).name || ""].filter(Boolean) })) : [];
  const hits: AreaHit[] = USE_DB ? ((search.data && search.data.rows) || []) : seedHits;
  return <div><input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search for a crag, canyon or range" placeholder={placeholder} style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:13}}/>{q?(USE_DB&&search.isError?<div style={{fontSize:12,color:C.amber,marginTop:6}}>Couldn’t search areas right now.</div>:!hits.length?<div style={{fontSize:12,color:C.textMuted,marginTop:6,lineHeight:1.5}}>{USE_DB&&search.isPending?"Searching…":"Nothing in the catalog is named “"+q+"”. Try part of the name, or the full name instead of a nickname."}</div>:<div style={{marginTop:6,maxHeight:200,overflowY:"auto",overscrollBehavior:"contain"}}>{search.data&&search.data.fuzzy?<div style={{fontSize:12,color:C.textMuted,marginBottom:5}}>{"No exact match for “"+q+"” — closest names:"}</div>:null}{hits.map(a=>{const no=refuse?refuse(a):null;return <button key={a.id} type="button" disabled={!!no} onClick={()=>onPick(a)} style={{display:"flex",alignItems:"center",gap:8,width:"100%",textAlign:"left",padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.card,color:no?C.textMuted:C.text,cursor:no?"default":"pointer",opacity:no?0.6:1,marginBottom:5}}><span style={{flex:1,minWidth:0,fontSize:13,fontWeight:700,overflowWrap:"anywhere"}}>{a.name}{a.trail&&a.trail.length?<span style={{fontWeight:500,color:C.textMuted}}>{" · "+a.trail.slice(-2).join(" › ")}</span>:null}</span><span style={{fontSize:11,fontWeight:700,color:C.textMuted,flexShrink:0}}>{no||a.area_type||""}</span></button>;})}</div>):null}</div>;
}
