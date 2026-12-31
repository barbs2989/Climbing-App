import type { AreaRow } from "../types/app.ts";
import { useState, type CSSProperties } from "react";
import { C, hlMatch } from "../../ClimbMatchCore.jsx";
import { dbRouteToCamel, useAreaChildren, useAreaNamesByIds, useAreaRoutes, useAreaSearch, useAreaTrailsByIds, useCatalogAreaSearch, useCountries, useDeviceSearch, useRouteSearch, useStates, useSubtreeRoutes } from "../../lib/db.js";
import { countryOfArea } from "../../lib/countries.js";
import { searchTokens } from "../../lib/search";
import AreaRowArrow from "./AreaRowArrow.tsx";
import { displayGrade } from "../../lib/grade.js";
import { areaWhere, routePlaceDb } from "../../lib/areaBrowserShared.js";
import SearchModeHint, { AREAS_PLACEHOLDER, ROUTES_PLACEHOLDER, RoutesInsteadHint, AreasInsteadHint } from "./SearchModeHint.tsx";
import { clickable } from "../../lib/clickable";
import { POP_BACK } from "../../lib/popupChrome.js";
import DbCountryAreaHits from "./DbCountryAreaHits.tsx";
import LoadingRows from "./LoadingRows.tsx";
import EmptyState from "./EmptyState.tsx";

/** An `areas` row as the drill-down stacks them: a country, a state, a crag — or a search hit. */
export type PickArea = Pick<AreaRow, "id" | "name" | "area_type" | "route_count" | "parent_name">;
/** A whole-catalog area hit (`useCatalogAreaSearch`): a PickArea plus the names from its state down to its parent. */
interface CatalogHit extends PickArea { trail?: ReadonlyArray<string> | null; path?: string | null; /** A device hit's place, already written out ("Liberty Bell Group, Washington"). */ where?: string | null }
/** A `routes` row as `useAreaRoutes({full:true})` and `useSubtreeRoutes` return it; `dbRouteToCamel` takes the whole row. */
export interface PickRouteRow {
  id: string | number;
  name: string;
  [k: string]: unknown;
}
/** The route handed back, in `dbRouteToCamel` shape; only these two fields are promised to the caller. */
export interface PickedRoute {
  id: string | number;
  name: string;
}
export interface DbClimbPickerProps {
  onPickRoute: (route: PickedRoute) => void;
  /** Routes already picked: each row draws a tick box, and the "Log →" hint is dropped. */
  selectedIds?: ReadonlyArray<string | number> | null;
  /** A Details button on each route row that opens it without picking it. */
  onViewRoute?: (route: PickedRoute) => void;
  /** Open the drill-down AT this place (a search hit the climber tapped); its first ← goes to `onExit`. */
  start?: PickArea | null;
  onExit?: () => void;
  /** The row hint when nothing is selected; "Log →" when unset. */
  pickLabel?: string;
}

/** THE CLIMB PICKER for the log form, the lists manager and the partner search: search every area, or drill country → state → crag → climb; a tapped climb comes back as a `dbRouteToCamel` row. */
export default function DbClimbPicker({onPickRoute,selectedIds,onViewRoute,start,onExit,pickLabel}: DbClimbPickerProps){
  /* `start` opens the drill-down AT a place (a search hit the climber tapped), and `onExit` is
     where its first ← goes: back to the results they tapped it from, not to the country list. */
  const [pStack,setPStack]=useState<PickArea[]>(start?[start]:[]);const [pq,setPq]=useState("");
  /* AREAS | ROUTES, AS EVERY OTHER CLIMB SEARCH HAS IT (owner, 2026-12-16: "for logging a past climb, you should be able
     to search by routes too. Make it the same ui and ux as the areas and routes search bars"). The box at the top searched
     areas only ("Open one to search its climbs by name"), so a climber who knew the climb had to know its crag first. The
     switch, the placeholders, the "Looking for a peak or crag?" row and the empty-state hints are the area page's and the
     Climbs tab's (DbSearchSplit, DownloadedSearch). It opens on Routes: what this picker hands back is a climb. */
  const [mode,setMode]=useState<"areas"|"routes">("routes");const onRoutes=mode==="routes";
  const pArea=pStack.length?pStack[pStack.length-1]:null;
  /* COUNTRY FIRST. The root used to be useStates() — every child of every root in one
     alphabetical list, so British Columbia sat between Arkansas and California — and the root
     search was scoped to the literal "usa", so no Canadian crag could be found from here at all.
     The root now lists the countries, and a country is an ordinary level of the drill-down
     (country → state/province → …). useStates is kept ONLY as the offline fallback: useCountries
     has none, and a downloaded state must stay reachable with no signal. */
  const countriesQ=useCountries();
  const statesQ=useStates();
  const countries: PickArea[]=(countriesQ.data||[]).filter(function(c: PickArea){return (c.route_count||0)>0;});
  const childrenQ=useAreaChildren(pArea?pArea.id:null,{enabled:!!pArea});
  const routesQ=useAreaRoutes(pArea?pArea.id:null,{full:true});/* full rows: a picked route goes to the log form, not through openRoute's hydration */
  const atCountry=!!pArea&&pArea.area_type==="country";
  /* THE ROOT SEARCHES THE WHOLE CATALOG IN ONE ASK (2026-11-18). It used to run `areas_in_subtree` once per
     country, and over the `usa` root that hits the 3 s statement timeout: "north cascades", "liberty bell" and
     "index" all came back 57014, drawn as "Couldn't run that search — check your connection" on a working
     connection. useCatalogAreaSearch reads the name index directly, as Add a climb's picker has since
     2026-10-22. It has no device fallback, so when it FAILS (no signal) the per-country search, which does
     read a downloaded state, still runs below. Off once you are inside an area. */
  /* INSIDE A COUNTRY TOO (2026-11-18): tapping United States and then searching still ran `areas_in_subtree` over
     `usa`, the same timeout. The catalog ask runs there as well and only that country's hits are kept, here in the
     browser: limiting it on the server (`path <@ usa`) is itself slow ("index" 57014, "mount" 2.7 s, as anon).
     Forty are asked for so a short list survives the filter; a common word in the smaller country may still need
     another word typed. The subtree search stays for every level below a country, and for a country when the
     catalog ask failed. */
  const catQ=useCatalogAreaSearch(!pArea||atCountry?pq:"",atCountry?40:20);
  const catUnavailable=catQ.isError;
  const countryCat=atCountry&&!catUnavailable;
  /* NO SIGNAL (2026-11-18). When the catalog ask fails, the fallback was `areas_in_subtree`'s device copy over a
     COUNTRY, and a phone stores states, not countries: with Washington downloaded and the network cut, "liberty
     bell" answered "Couldn't run that search" for both countries. The fallback is now the search over everything
     downloaded (useDeviceSearch, the phone Climbs tab's own), asked only once the catalog ask has failed. The
     per-country search still follows it when the device has no match either. */
  const devQ=useDeviceSearch("areas",catUnavailable&&(!pArea||atCountry)?pq:"","",20);
  const devRows: CatalogHit[]=(devQ.data&&devQ.data.rows)||[];
  const areaSearchQ=useAreaSearch(pArea&&!countryCat?pArea.id:null,pq);
  const shortQ=searchTokens(pq).join("").length<2;
  /* Where an area hit is, as every climb search writes it: at most the two levels above it, then the state. `trail` runs state → parent. */
  const catWhere=function(a: CatalogHit){const t=a.trail||[],st=t[0]||"",up=t.slice(1).slice(-2).join(" › ");return up&&st?up+", "+st:up||st;};
  /* Route search is scoped to an area on purpose, and the null root is not a tidy-up: at
     root_id "usa" `routes_in_subtree` exceeds the 3s anon statement_timeout every time —
     measured at 3.1s/3.8s/6.7s, always 57014, never a result. This hook took `scopeId`,
     which is "usa" until you pick a state, so the picker fired a guaranteed-failing query
     on mount (q null, so it was asking for "the first 40 routes in the United States") and
     again on every keystroke. Nothing showed, because its output only renders inside the
     pArea branch. Areas ARE searchable nationwide — `areas_in_subtree` over 47k rows
     answers in ~0.5s — so that is what the root offers. A COUNTRY is the same case as the old
     root (it IS a root), so route search stays off there too and only areas are searched. */
  const routeSearchQ=useSubtreeRoutes(onRoutes&&pq.trim()&&pArea&&!atCountry?pArea.id:null,{q:pq.trim()||undefined,pageSize:40});
  /* ...and AT THE ROOT AND A COUNTRY the Routes box asks the whole catalog's climb-name search (useRouteSearch, the partner
     search's and the website header's), which reads the name index rather than a subtree and so does not hit that timeout.
     A country keeps only its own climbs, by the first label of each row's area path. With no signal it falls back, at the
     root only, to the climbs downloaded on this device (the device rows carry no path to keep a country's by). */
  const routeCatQ=useRouteSearch(onRoutes&&(!pArea||atCountry)?pq:"",40);
  const routeCatUnavailable=routeCatQ.isError;
  const devRouteQ=useDeviceSearch("routes",onRoutes&&!pArea&&routeCatUnavailable?pq:"","",40);
  const devRouteRows: PickRouteRow[]=(devRouteQ.data&&devRouteQ.data.rows)||[];
  const catRouteRows: PickRouteRow[]=((routeCatQ.data||[]) as PickRouteRow[]).filter(function(r){const a=r._dbArea as {path?: string}|undefined;return !atCountry||!pArea||String((a&&a.path)||"").split(".")[0]===pArea.id;});
  /* WHERE EACH SEARCH HIT IS (owner, 2026-11-18: "we need to give enough info so they know what they are looking at
     exactly"). A hit read only its name and grade, so two "Beckey Route"s under one range were one climb listed twice,
     and picking the wrong one logged the wrong climb. Each hit now names its wall and the levels down to it from the
     area being searched. The browse list below needs none: every climb in it is on the area in the header. */
  const hitAreaIds=[...new Set((routeSearchQ.data||[]).map(function(r: PickRouteRow){return r.area_id?String(r.area_id):"";}).filter(Boolean))];
  const hitNamesQ=useAreaNamesByIds(hitAreaIds);const hitTrailsQ=useAreaTrailsByIds(hitAreaIds);
  const hitWhere=function(r: PickRouteRow){return r.area_id&&pArea?areaWhere(String(r.area_id),hitNamesQ.data,hitTrailsQ.data,pArea.id):null;};
  /* The area hits under the box once you are inside a place: a country's come from the catalog ask, kept to that country by the first id of each path. */
  const inAreaHits: CatalogHit[]=!pArea?[]:countryCat?((catQ.data&&catQ.data.rows)||[]).filter(function(a: CatalogHit){return String(a.path||"").split(".")[0]===pArea.id;}):(atCountry&&devRows.some(function(a){return String(a.path||"").split(".")[0]===pArea.id;}))?devRows.filter(function(a){return String(a.path||"").split(".")[0]===pArea.id;}):(areaSearchQ.data||[]);
  const up=function(){if(pStack.length===1&&onExit){onExit();return;}setPStack(function(s){return s.slice(0,-1);});setPq("");};
  /* A country's children are its STATES, and someone logging a past climb is looking for one they
     already know by name — so they are alphabetical here, not most-climbed first (the order
     useAreaChildren returns, which the Climbs browser keeps). */
  const kids: PickArea[]=(childrenQ.data||[]).filter(function(c: PickArea){return (c.route_count||0)>0;}).sort(atCountry?function(a: PickArea,b: PickArea){return String(a.name||"").localeCompare(String(b.name||""));}:function(){return 0;});
  const here: PickRouteRow[]=routesQ.data||[];
  const rowStyle: CSSProperties={display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"12px 12px",borderRadius:12,marginBottom:8,background:C.card,border:"1px solid "+C.border,cursor:"pointer"};
  const climbRow: CSSProperties={display:"flex",alignItems:"center",gap:12,padding:"8px 4px",cursor:"pointer",borderBottom:"1px solid "+C.borderLight};
  /* `camel`: a row the catalog search already handed back in dbRouteToCamel shape, passed on as it is. */
  const climbRowItem=function(r: PickRouteRow,where?: string|null,camel?: boolean){const on=selectedIds?selectedIds.indexOf(r.id)>=0:false;/* A subtree-search row carries no area embed, so the place printed on the row goes with the climb: the log form says which climb of that name was picked. */const pick=function(){return camel?{...r,id:r.id,name:r.name}:where?{...dbRouteToCamel(r),areaName:where}:dbRouteToCamel(r);};return <div key={r.id} {...clickable(function(){onPickRoute(pick());})} style={climbRow}>{selectedIds?<span style={{width:18,height:18,borderRadius:4,border:"1.5px solid "+(on?C.blue:C.border),background:on?C.actionSolid:"transparent",color:C.onSolid,fontSize:12,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{on?"✓":""}</span>:null}<div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{pq.trim()?hlMatch(r.name,pq.trim()):r.name}</div><div style={{fontSize:11,color:C.textMuted,overflowWrap:"anywhere"}}>{[displayGrade(r),where].filter(Boolean).join(" · ")}</div></div>{onViewRoute?<button onClick={function(e){e.stopPropagation();onViewRoute(pick());}} style={{flexShrink:0,fontSize:11,fontWeight:700,color:C.text,background:"transparent",border:"1px solid "+C.border,borderRadius:8,padding:"3px 8px",cursor:"pointer",marginRight:selectedIds?8:0}}>{"Details"}</button>:null}{!selectedIds?<span style={{color:C.blue,fontSize:12,fontWeight:700,flexShrink:0}}>{pickLabel||"Log →"}</span>:null}</div>;};
  /* The switch and box, drawn as DownloadedSearch draws them; the box keeps its words across the switch. */
  const tabStyle=function(on: boolean): CSSProperties{return {flex:1,minHeight:40,padding:"8px 0",textAlign:"center",fontSize:13,fontWeight:700,cursor:"pointer",borderRadius:8,border:"none",background:on?C.actionSolid:"transparent",color:on?C.onSolid:C.textSub};};
  const searchBar=<div><div style={{display:"flex",gap:4,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:3,marginBottom:8}}><button type="button" onClick={function(){setMode("areas");}} aria-pressed={!onRoutes} style={tabStyle(!onRoutes)}>Areas</button><button type="button" onClick={function(){setMode("routes");}} aria-pressed={onRoutes} style={tabStyle(onRoutes)}>Routes</button></div><input aria-label={(onRoutes?"Search routes":"Search areas, crags, peaks")+(pArea?" in "+pArea.name:"")} value={pq} onChange={function(e){setPq(e.target.value);}} placeholder={onRoutes?ROUTES_PLACEHOLDER:AREAS_PLACEHOLDER} style={{width:"100%",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,boxSizing:"border-box",outline:"none",marginBottom:8}}/></div>;
  const msg=function(text: string,color?: string){return <div style={{fontSize:13,color:color||C.textMuted,padding:"12px 4px",textAlign:"center"}}>{text}</div>;};
  if(!pArea){
    /* Until now the only way in was to scroll fifty states and drill state → region → crag →
       route. If you knew you wanted Liberty Bell you still had to know it was in Washington.
       Searching areas from here answers that directly, and jumping to a match puts you in the
       drill-down with its climbs already listed. `areas_in_subtree` takes ONE root, so the
       search runs once per country and each country's hits are listed under its own name. */
    const _q=pq.trim();
    let _multi=countries.length>1;
    const _countryRow=function(c: PickArea){return <div key={c.id} {...clickable(function(){setPStack([c]);setPq("");})} style={rowStyle}><span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text}}>{c.name}</span><span style={{fontSize:12,color:C.textMuted,flexShrink:0,whiteSpace:"nowrap"}}>{(c.route_count||0).toLocaleString()+((c.route_count||0)===1?" climb ›":" climbs ›")}</span></div>;};
    /* The countries read failed (it has no offline fallback) but the states read did not: list
       the states as before rather than show nothing with a downloaded state in IndexedDB. */
    const _offlineStates=!!countriesQ.error&&(statesQ.data||[]).length>0;
    /* ...and search those states' countries, read off their paths, so offline search still runs. */
    const _searchRoots: PickArea[]=_offlineStates?Object.keys((statesQ.data||[]).reduce(function(m: Record<string, 1>,st: PickArea){const c=countryOfArea(st);if(c)m[c]=1;return m;},{})).map(function(id){return {id:id,name:id};}):countries;
    _multi=_searchRoots.length>1;
    const _catRows: CatalogHit[]=(catQ.data&&catQ.data.rows)||[];
    const _short=shortQ;
    const _catWhere=catWhere;
    const _areaHitRow=function(a: CatalogHit,w: string){return <div key={a.id} {...clickable(function(){setPStack([a]);setPq("");})} aria-label={"View "+a.name+(w?" in "+w:"")} style={climbRow}><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{a.name}</div><div style={{fontSize:11,color:C.textMuted,overflowWrap:"anywhere"}}>{[w,(a.route_count||0)>0?(a.route_count||0).toLocaleString()+" climb"+(a.route_count!==1?"s":""):null].filter(Boolean).join(" · ")}</div></div><AreaRowArrow C={C} /></div>;};
    /* ROUTES AT THE ROOT: the whole catalog by a climb's own name, each row saying where it is (routePlaceDb, the
       partner search's place line). The areas the same words name ride above it, one tap from Areas. */
    const _rootRoutes=<div>{!catUnavailable&&catQ.data&&!_short?<SearchModeHint C={C} q={_q} areas={_catRows} total={catQ.data.total||_catRows.length} onSearchAreas={function(){setMode("areas");}}/>:null}{routeCatUnavailable?(devRouteRows.length?<div><div style={{fontSize:12,color:C.textMuted,padding:"2px 4px 4px"}}>Couldn’t reach the catalog. Showing what’s downloaded on this device:</div>{devRouteRows.map(function(r){return climbRowItem(r,(r.areaName as string|null)||null,true);})}</div>:devRouteQ.isLoading?msg("Searching…"):msg("Couldn't search routes — check your connection.",C.red)):_short?msg("Keep typing…"):(routeCatQ.isLoading||!routeCatQ.data)?msg("Searching…"):!catRouteRows.length?<EmptyState C={C} icon="search" action={_catRows.length?undefined:<AreasInsteadHint C={C} onSearchAreas={function(){setMode("areas");}}/>}>No routes match.</EmptyState>:<div style={{opacity:routeCatQ.isPlaceholderData?0.5:1}} aria-busy={routeCatQ.isPlaceholderData||undefined}>{catRouteRows.map(function(r){return climbRowItem(r,routePlaceDb(r),true);})}</div>}</div>;
    return <div>{searchBar}{_q&&onRoutes?_rootRoutes:_q?<div>{catQ.isError&&devRows.length?<div><div style={{fontSize:12,color:C.textMuted,padding:"2px 4px 4px"}}>Couldn’t reach the catalog. Showing what’s downloaded on this device:</div>{devRows.map(function(a){return _areaHitRow(a,a.where||"");})}</div>:catQ.isError?<>{_searchRoots.map(function(c){return <DbCountryAreaHits key={c.id} country={c} q={pq} showName={_multi} rowStyle={climbRow} onOpen={function(a){setPStack([a]);setPq("");}}/>;})}{countriesQ.isLoading?<div style={{fontSize:13,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>Searching…</div>:null}{(countriesQ.error&&!_offlineStates)?<div style={{fontSize:13,color:C.red,padding:"12px 4px",textAlign:"center"}}>Couldn't run that search — check your connection.</div>:null}</>:_short?<div style={{fontSize:13,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>Keep typing…</div>:(catQ.isLoading||!catQ.data)?<div style={{fontSize:13,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>Searching…</div>:!_catRows.length?<EmptyState C={C} icon="search" action={<RoutesInsteadHint C={C} onSearchRoutes={function(){setMode("routes");}}/>}>{"No area matches “"+_q+"”."}</EmptyState>:<div style={{opacity:catQ.isPlaceholderData?0.5:1}} aria-busy={catQ.isPlaceholderData||undefined}>{catQ.data.fuzzy?<div style={{fontSize:12,color:C.textMuted,padding:"2px 4px 4px"}}>{"Nothing matches “"+_q+"” exactly. Closest names:"}</div>:null}{_catRows.map(function(a){return _areaHitRow(a,_catWhere(a));})}{(catQ.data.total||0)>_catRows.length?<div style={{fontSize:12,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>{"Closest "+_catRows.length+" of "+(catQ.data.total||0).toLocaleString()+" — keep typing to narrow."}</div>:null}</div>}</div>:<div><div style={{fontSize:12,color:C.textMuted,marginBottom:8,lineHeight:1.5}}>{_offlineStates?"Or pick a state to drill into its crags & climbs.":"Or pick a country to drill into its crags & climbs."}</div>{countriesQ.isLoading?<LoadingRows C={C} label="Loading countries…" style={{padding:"12px 4px"}}/>:null}{(countriesQ.error&&!_offlineStates)?<div style={{fontSize:13,color:C.red,padding:"12px 4px",textAlign:"center"}}>Couldn't load countries — check your connection.</div>:null}{_offlineStates?(statesQ.data||[]).map(function(st: PickArea){return <div key={st.id} {...clickable(function(){setPStack([st]);setPq("");})} style={rowStyle}><span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text}}>{st.name}</span><span style={{fontSize:12,color:C.textMuted,flexShrink:0,whiteSpace:"nowrap"}}>{(st.route_count||0)+((st.route_count||0)===1?" climb ›":" climbs ›")}</span></div>;}):countries.map(_countryRow)}</div>}</div>;
  }
  /* ROUTES INSIDE A PLACE: its own subtree below a country, the catalog search kept to the country at one. A failed
     read says so, never "No routes match". */
  const _countryRoutes=atCountry;const _rq=_countryRoutes?routeCatQ:routeSearchQ;const _rRows: PickRouteRow[]=_countryRoutes?catRouteRows:(routeSearchQ.data||[]);
  const _areaRoutes=<div>{!areaSearchQ.error&&!(countryCat&&shortQ)?<SearchModeHint C={C} q={pq} areas={inAreaHits} total={countryCat&&catQ.data?Math.max(catQ.data.total||0,inAreaHits.length):inAreaHits.length} onSearchAreas={function(){setMode("areas");}}/>:null}{_rq.error?msg("Couldn't search routes — try again in a moment.",C.amber):_countryRoutes&&shortQ?msg("Keep typing…"):(_rq.isLoading||!_rq.data)?msg("Searching…"):!_rRows.length?<EmptyState C={C} icon="search" action={inAreaHits.length?undefined:<AreasInsteadHint C={C} onSearchAreas={function(){setMode("areas");}}/>}>No routes match.</EmptyState>:<div style={{opacity:_rq.isPlaceholderData?0.5:1}} aria-busy={_rq.isPlaceholderData||undefined}>{_rRows.map(function(r){return _countryRoutes?climbRowItem(r,routePlaceDb(r),true):climbRowItem(r,hitWhere(r));})}</div>}</div>;
  return <div><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><button onClick={up} aria-label={pStack.length===1?(onExit?"Back to results":"Back to countries"):((pStack[pStack.length-2]&&"Back to "+pStack[pStack.length-2].name)||"Back")} title={pStack.length===1?(onExit?"Back to results":"Back to countries"):((pStack[pStack.length-2]&&"Back to "+pStack[pStack.length-2].name)||"Back")} style={POP_BACK}>{"←"}</button><span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{pArea.name}</span></div>{searchBar}{pq.trim()&&onRoutes?_areaRoutes:pq.trim()?<div>{inAreaHits.map(function(a: CatalogHit){return <div key={a.id} {...clickable(function(){setPStack(function(s){return s.concat(a);});setPq("");})} style={climbRow}><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{a.name}</div><div style={{fontSize:11,color:C.textMuted,overflowWrap:"anywhere"}}>{a.trail?catWhere(a):(a.where||a.parent_name||"")}</div></div>{(a.route_count||0)>0?<span style={{fontSize:12,color:C.textMuted,flexShrink:0,whiteSpace:"nowrap"}}>{a.route_count+" ›"}</span>:null}</div>;})}{/* A country's list is the catalog's closest matches with the other country's taken out, so it can be short of what exists: say so rather than let three rows read as all of them. */}{countryCat&&catQ.data&&(catQ.data.total||0)>inAreaHits.length&&!shortQ?<div style={{fontSize:12,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>{"Not every match in "+pArea.name+" is shown — keep typing to narrow."}</div>:null}{!inAreaHits.length?(countryCat&&shortQ?<div style={{fontSize:13,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>Keep typing…</div>:countryCat&&(catQ.isLoading||!catQ.data)?<div style={{fontSize:13,color:C.textMuted,padding:"12px 4px",textAlign:"center"}}>Searching…</div>:areaSearchQ.error?<div style={{fontSize:13,color:C.amber,padding:"12px 4px",textAlign:"center"}}>Couldn’t search — try again in a moment.</div>:<EmptyState C={C} icon="search" action={<RoutesInsteadHint C={C} onSearchRoutes={function(){setMode("routes");}}/>}>No areas match.</EmptyState>):null}{/* Same reasoning as the browse branch below, which already had it: both search queries yield [] on failure, so without this a failed read asserts that the climber’s search found nothing. Combining the two is right HERE and only here -- one sentence is drawn from both, so either failing makes the result set incomplete; everywhere else a flag keys on ONE query. `.error` rather than `.isError` to match the neighbour rather than introduce a second idiom two lines away. */}</div>:<div>{kids.map(function(ch){return <div key={ch.id} {...clickable(function(){setPStack(function(s){return s.concat(ch);});setPq("");})} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"12px 4px",cursor:"pointer",borderBottom:"1px solid "+C.borderLight}}><span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text}}>{ch.name}</span><span style={{fontSize:12,color:C.textMuted,flexShrink:0,whiteSpace:"nowrap"}}>{(ch.route_count||0)+" ›"}</span></div>;})}{here.map(function(r){return climbRowItem(r);})}{!kids.length&&!here.length?((childrenQ.error||routesQ.error)?<div style={{fontSize:13,color:C.amber,padding:"12px 4px",textAlign:"center"}}>Couldn’t load this area.</div>:<EmptyState C={C} icon="info">Nothing here yet.</EmptyState>):null}{/* the error branch is not decoration: both queries yield [] on failure, so without it a failed read asserted "Nothing here yet." about an area that may hold hundreds of climbs */}</div>}</div>;
}
