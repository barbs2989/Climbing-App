import type { Climb, LogEntry } from "../types/app.ts";
import PopupFrame from "./PopupFrame.tsx";
import LoadingRows from "./LoadingRows.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { C, CAT, ME, MOUNTAINS, MeH, catOf, uElev, useBadges, useCuratedLists } from "../../ClimbMatchCore.jsx";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { isCompletedTick } from "../../lib/ticks.js";
import { clickable } from "../../lib/clickable";
import ActionIcon from "./ActionIcon.tsx";
import BadgeGrid, { type Badge } from "./BadgeGrid.tsx";
import TrophyLedge from "./TrophyLedge.tsx";
import Chevron from "./Chevron.tsx";
import DiscIcon from "./DiscIcon.tsx";
import YearChallenges from "./YearChallenges.tsx";
import ListPage, { ListPageEmpty } from "./ListPage.tsx";
import type { CuratedList } from "./TrackedLists.tsx";
import { knotHead } from "../../lib/accents.js";
import ListSkyline from "./ListSkyline.tsx";

/** A climb log as the Logbook holds them (yours), or as a profile sheet hands another climber's; a route's own `activity` rows share the shape, with `user`. */
export interface ChallengeLog extends Pick<LogEntry, "user" | "date" | "tickType" | "text" | "avatar" | "stars" | "gpxName"> {
  routeId?: string | number | null;
  condTags?: ReadonlyArray<string> | null;
  partners?: unknown;
  cond?: unknown;
  photos?: unknown;
  photoAlts?: unknown;
}
/** A route in a list's roster — or a PEAK posing as one (`_peak`, with `ft`), or a roster entry the catalog lacks (`_noOpen`). */
export interface ListRoute extends Pick<Climb, "name" | "grade" | "mountainId"> {
  id: string;
  driveMinSLC?: number | null;
  activity?: ReadonlyArray<ChallengeLog> | null;
  _peak?: boolean;
  _noOpen?: boolean;
  /** Why a roster entry has no catalog row yet: its read is still out, or failed. */
  _wait?: "loading" | "failed" | null;
  /** A climb the list names that nobody may climb (Shiprock, Mount Bross): drawn in its place, never counted. The words say why. */
  _closed?: string | null;
  /** The list's own numbering ("12. Mount Rose"). */
  _n?: number | string | null;
  _sub?: string | null;
  ft?: number | null;
  [k: string]: unknown;
}
/** What the Report button hands `onOpenReport`: the row's log, with the route and its mountain attached. */
export interface ChallengeAscent extends Pick<LogEntry, "user" | "avatar" | "date" | "tickType" | "stars" | "text" | "gpxName"> {
  route: ListRoute;
  mtn: unknown;
  condTags?: ReadonlyArray<string> | null;
  partners?: unknown;
  cond?: unknown;
  photos?: unknown;
  photoAlts?: unknown;
}
/** A curated list with a roster of routes (or peaks). */
export interface RosterList extends CuratedList {
  scope: string;
  quiver?: false | null;
  routes: ListRoute[];
  /** A peak list supplies its own test; a route list counts `got(id)`. */
  doneBy?: ((r: ListRoute) => boolean) | null;
  /** The list's advertised total where the catalog holds fewer. */
  total?: number | null;
  /** The climbs the list names that are closed: drawn on its page in their place, outside `routes` and `total`. */
  closed?: ListRoute[] | null;
  /** The list's whole length, closed climbs included: the figure printed after the slash. */
  of?: number | null;
  blurb?: string | null;
}
/** The one list with no roster: send a route in every discipline. */
export interface QuiverList extends CuratedList {
  scope: string;
  quiver: true;
  routes?: undefined;
  doneBy?: undefined;
  closed?: undefined;
  of?: undefined;
  total?: number | null;
  blurb?: string | null;
}
export type ChallengeList = RosterList | QuiverList;
/** The slice of `useCuratedLists`' result this component reads. */
interface ChallengeLists { rosters: "ready" | "loading" | "failed"; lists: ChallengeList[]; got: (id: string) => boolean; discsSent: string[]; allDiscs: string[] }
/** `useBadges` marks a list's finisher badge, and whether that list is started. */
export interface ChallengeBadge extends Badge { list?: boolean; started?: boolean }
/** The stamp App sets when the Menu's "Climbing lists" tile asks the lists to open (a time), or a Home list row does (the time and the list's `key`). */
export type ListsAtStamp = number | { at: number; key?: string | null };
export interface ChallengesProps {
  hideBadges?: boolean;
  /** false: the caller drew the heading itself (the Logbook on the website). */
  titled?: boolean;
  catchTotal?: number | null;
  logs: ReadonlyArray<ChallengeLog>;
  /** "Conditions only" reports, which App keeps apart from logs. */
  condReports?: ReadonlyArray<{ routeId?: string | null; date?: string | null }> | null;
  onOpen?: (r: ListRoute) => void;
  /** Whose: the Logbook passes ME.name; a profile sheet passes the climber's public name. */
  who?: string | null;
  /** A profile sheet says outright whether these are yours. */
  self?: boolean | null;
  onOpenReport?: (asc: ChallengeAscent) => void;
  givenVouches?: ReadonlyArray<unknown> | null;
  routeById?: ((id: string | number) => ListRoute | null | undefined) | null;
  /** A peak objective is an AREA id: the caller jumps to the area browser. */
  onOpenArea?: (areaId: string, name?: string | null) => void;
  listsAt?: ListsAtStamp | null;
  /** The list keys Home follows; the switch is drawn only with `onToggleTrack`. */
  tracked?: ReadonlyArray<string> | null;
  onToggleTrack?: (key: string) => void;
}

let _listsAtSeen: ListsAtStamp | null=null;
export default function Challenges({hideBadges,titled,logs,condReports,onOpen,who,self,onOpenReport,givenVouches,routeById,onOpenArea,listsAt,tracked,onToggleTrack}: ChallengesProps){
  /* Whose challenges these are. The Logbook passes who={ME.name}; a profile sheet passes `self` itself, because a signed-in climber's sheet names them by pubName(), which is not ME.name. */
  const mine=self!=null?!!self:who===ME.name;
  const [showLocked,setShowLocked]=useState(false);/* BADGES show the earned ones; the rest sit behind a dropdown (owner, 2026-12-25). */
  const [open,setOpen]=useState<string | null>(null);/* A LIST OPENS AS ITS OWN PAGE (owner 2026-11-19): it unfolded inside its card, fifty to a hundred rows deep, with one Hide completed box. The page searches it, sorts it and shows All / To do / Done. */const [listShow,setListShow]=useState("all");const [listSort,setListSort]=useState("list");const [lq,setLq]=useState("");const [showLists,setShowLists]=useState(false);/* ONE TAP TO A LIST (owner, 2026-12-25: "it should go directly to that list. I shouldn't have to click twice"): a list opened from its chip here, or from its row on Home, is `direct` -- its page closes back to where the tap was made, not onto the browser of every list. */const [direct,setDirect]=useState(false);const [scopeF,setScopeF]=useState("All");const [listsSort,setListsSort]=useState("type");
  /* The Menu's "Climbing lists" tile opens the curated lists directly: a new stamp opens them, whether or not this tab was already showing. */
  useEffect(()=>{/* A stamp opens the lists ONCE: this component remounts every time the Logbook tab is opened, and the stamp outlives it in App, so without the check the dialog reopened on every later visit. */if(listsAt&&listsAt!==_listsAtSeen){_listsAtSeen=listsAt;setScopeF("All");setShowLists(true);/* Home's tracked-list rows hand the list they name, so it opens expanded. */if(typeof listsAt==="object"&&listsAt.key){setLq("");setListShow("all");setOpen(listsAt.key);setDirect(true);}else setDirect(false);}},[listsAt]);const LDESC: Record<string, string>={classics:"The best-loved climbs in your home state, in every discipline.",quiver:"Finish at least one climb in every discipline. Alpine, mountaineering and scrambling count once you log the summit.",bulgers:"Washington's 100 highest peaks — a serious, decades-long mountaineering tick list.",co14:"Colorado's ranked peaks over 14,000 feet — the most popular high-altitude list in the US. The standard list counts 53. Mount Bross, number 22, is shown but cannot be ticked: its summit is privately owned and closed to the public, so the list is complete at 52.",co_cent:"Colorado's hundred highest ranked summits: the fourteeners and the next forty-seven thirteeners, a long step beyond the 14ers. Mount Bross, number 22, is shown but cannot be ticked: its summit is privately owned and closed to the public, so the list is complete at 99.",sps:"The Sierra Club's list of 247 Sierra Nevada summits, from the desert peaks above Walker Pass to Mount Rose above Lake Tahoe, numbered as the list numbers them. Most are cross-country scrambles; a few, such as Clarence King and Starr King, need a rope.",id12:"The nine Idaho peaks over 12,000 feet: Borah, Leatherman, Church, Diamond, Breitenbach, Lost River Peak, Mount Idaho, Donaldson and Hyndman. Eight stand in the Lost River Range, Hyndman in the Pioneers. Most are Class 3 scrambles.",ne4k:"The 67 summits of 4,000 feet or more in New Hampshire (48), Maine (14) and Vermont (5), the list hikers have worked through since the 1930s. Mount Abraham counts twice, once in Maine and once in Vermont.",adk46:"The 46 High Peaks of New York's Adirondacks, the list climbers have worked through since the 1920s. About twenty are reached by unmarked herd paths rather than trails.",cascade:"The major volcanoes of the Cascade Range, from Mount Baker in the north to Lassen Peak in the south.",ca14:"California's fifteen peaks over 14,000 feet, from Mount Whitney, the highest in the lower 48, to Mount Shasta. Twelve stand well clear of their neighbours; Starlight, Polemonium and Thunderbolt are summits on the Palisades crest that climbers count as well.",fifty:"Steck & Roper's legendary Fifty Classic Climbs of North America — a benchmark for all-around mountaineers. The climbs are in the book's own order, which runs north to south from Alaska to California and does not rank them. Number 36, Shiprock, is shown but cannot be ticked: the Navajo Nation has banned climbing on it since 1970, so the list is complete at 49.",desert:"The iconic sandstone towers of Moab and Castle Valley, including Castleton and the Fisher Towers."};
  const {lists,got,discsSent,allDiscs,rosters}: ChallengeLists=useCuratedLists(logs,routeById);
  /* The peak lists and the Fifty Classics load on their own; until they do they are missing here, and this says why. */
  const listsNote=rosters==="ready"?null:rosters==="loading"?<LoadingRows C={C} label="Loading the lists…"/>:<div style={{fontSize:13,color:C.amber,lineHeight:1.5,marginBottom:12}}>{"Couldn’t load every list. Close the app and open it again to try once more."}</div>;
  /* A peak objective carries an AREA id, so got() never matches it: a list row is done by its list's own test, which Hide done and the done-last sort read too. */
  const isOn=(L: ChallengeList,r: ListRoute): boolean=>L.doneBy?L.doneBy(r):got(r.id);
  const allBadges: ChallengeBadge[]=useBadges(logs,routeById);
  /* Yours: every badge, so you can see what is next -- a list's finisher once you have started that list, or every list would add a grey badge. Another climber's: what they EARNED, since a badge their logs cannot show (a first ascent their log row does not carry) must not read as one they lack. */
  const badges=mine?allBadges.filter(b=>b.got||!b.list||b.started):allBadges.filter(b=>b.got);
  /* ORDER (owner 2026-12-25, "sorting and viewing"): earned badges newest first, as the trophy case shows them; the ones to go, nearest first, so the next badge leads and a ladder's far tiers trail. Both sorts are stable. */
  const earned=badges.filter(b=>b.got).sort((a,b)=>String(b.on||"").localeCompare(String(a.on||"")));const locked=badges.filter(b=>!b.got).sort((a,b)=>(b.tgt?Math.min(b.cur,b.tgt)/b.tgt:0)-(a.tgt?Math.min(a.cur,a.tgt)/a.tgt:0));
  /* A list's progress, read by its chip, its card and the browser's sort alike. */
  const progOf=(L: ChallengeList)=>{const t=L.total||(L.quiver?allDiscs.length:L.routes.length);const d=L.quiver?discsSent.length:L.routes.filter(L.doneBy||(r=>got(r.id))).length;return t?d/t:0;};
  const byListSort=(a: ChallengeList,b: ChallengeList)=>listsSort==="progress"?progOf(b)-progOf(a):listsSort==="name"?a.label.localeCompare(b.label,undefined,{sensitivity:"base",numeric:true}):0;
  /* Only the scopes a list on screen has: a "Global" chip with no list behind it opened an empty page. */const SCOPES=["Anywhere","State","Regional","National"].filter(sc=>lists.some(L=>L.scope===sc));const LTYPE: Record<string, string>={desert:"peak",bulgers:"peak",co14:"peak",co_cent:"peak",adk46:"peak",ne4k:"peak",id12:"peak",sps:"peak",cascade:"peak",ca14:"peak"};const typeOf=(L: ChallengeList)=>LTYPE[L.key]||"route";const TYPES: [string, string][]=[["peak","Peak lists"],["route","Route ticklists"]];/* Sorted by progress or name, the lists are one run with no type headings. */const ALL_TYPES: [string, string][]=[["all",""]];const inType=(L: ChallengeList,ty: string)=>ty==="all"||typeOf(L)===ty;
  const showYear=mine||logs.length>0;
  return <div style={{marginBottom:16}}>{/* On the website the Logbook's own header draws this heading, so it passes titled={false}; a phone hides that header. */}{/* ONE heading row (owner, 2026-12-25): "Challenges & Lists" sat right above "Your challenges · 2026". */}{titled===false?null:<MeH>{"Challenges & Lists"+(showYear?" · "+new Date().getFullYear():"")}</MeH>}{/* ANOTHER CLIMBER'S CHALLENGES too, not only yours (Strava shows a profile's challenge trophies, Peakbagger a climber's list progress). Theirs are built from the logs their trip-report visibility lets you read, so the block is drawn only once there is one. The vouch and catch rows are YOURS alone: nothing here can read another climber's given vouches or catch ledger, and a row nobody measured must not read as 0 -- so they appear only where the caller passed them. */}{showYear?<YearChallenges mine={mine} logs={logs} condReports={condReports} givenVouches={givenVouches} routeById={routeById}/>:null}<div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,margin:"20px 2px 12px"}}>{"Curated lists"}</div>{listsNote}<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>{lists.map(L=>{const t=L.total||(L.quiver?allDiscs.length:L.routes.length);const d=L.quiver?discsSent.length:L.routes.filter(L.doneBy||(r=>got(r.id))).length;/* A peak list supplies its own test: `got(id)` matches a LOGGED ROUTE id, and a peak
   objective carries an AREA id, so the default would count zero forever. */const cpl=t&&d>=t;/* Was `if(!d) return null` — a list you have not started was hidden, so the tick-list
   only appeared once you no longer needed telling it existed. Show it when it HAS
   members; still hide the ones the catalog cannot populate at all, which would
   otherwise be a row of permanent 0-of-N chips. */if(!d&&!L.quiver&&!L.routes.length)return null;/* ONLY THE LISTS IN PROGRESS get a chip, and it opens ITS list (owner, 2026-12-25): sixteen chips filled the screen, and each opened the browser of every list, where the list had to be tapped a second time. The rest are behind the one button below. */if(!d)return null;return <span key={L.key} data-list-chip={L.key} {...clickable(()=>{setScopeF("All");setLq("");setListShow("all");setShowLists(true);setOpen(L.key);setDirect(true);})} style={{display:"inline-flex",alignItems:"center",gap:4,minHeight:36,boxSizing:"border-box",fontSize:12,fontWeight:600,padding:"8px 12px",borderRadius:20,cursor:"pointer",background:cpl?`${L.col}1a`:C.surface,color:cpl?L.col:C.textSub,border:`1px solid ${cpl?L.col:C.border}`}}><><ActionIcon name={L.icon||"target"} size={12} color={cpl?L.col:C.textSub}/>{" "+L.label+" "+d+"/"+(L.of||t)}</></span>;})}</div><button onClick={()=>{setScopeF("All");setDirect(false);setShowLists(true);}} style={{width:"100%",padding:"8px",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:4}}>{"Browse all "+lists.length+" curated lists →"}</button>{showLists?createPortal(<PopupFrame C={C} kind="column" z={97000} role="dialog" aria-modal="true" aria-label="Challenges and lists"><div style={{display:"flex",alignItems:"center",gap:12,padding:"16px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}><div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,flex:1,...knotHead(C.brand)}}>Challenges & Lists</div><button onClick={()=>{setShowLists(false);setDirect(false);}} style={POP_CLOSE} aria-label="Close">✕</button></div><div style={{display:"flex",gap:8,flexWrap:"wrap",padding:"12px 16px",borderBottom:`1px solid ${C.borderLight}`,flexShrink:0}}>{["All"].concat(SCOPES).map(sc=>{const on=scopeF===sc;return <span key={sc} {...clickable(()=>setScopeF(sc))} style={{fontSize:12,fontWeight:700,padding:"8px 12px",borderRadius:20,cursor:"pointer",whiteSpace:"nowrap",background:on?"transparent":C.surface,color:on?C.text:C.textSub,border:`1px solid ${on?C.brand:C.border}`}}>{sc}</span>;})}</div><div style={{minHeight:0,flex:1,overflowY:"auto",overscrollBehavior:"contain",WebkitOverflowScrolling:"touch",padding:"12px 16px 40px"}}>{listsNote}<label style={{display:"flex",alignItems:"center",gap:8,fontSize:13,fontWeight:700,color:C.textSub}}>Sort<select aria-label="Sort the lists" value={listsSort} onChange={e=>setListsSort(e.target.value)} style={{flex:1,minWidth:0,height:44,boxSizing:"border-box",borderRadius:12,border:"1px solid "+C.field,background:C.surface,color:C.text,fontFamily:"inherit",padding:"0 12px",fontSize:13,cursor:"pointer"}}><option value="type">By type</option><option value="progress">Most progress first</option><option value="name">Name (A to Z)</option></select></label>{(listsSort==="type"?TYPES:ALL_TYPES).map(TY=>lists.some(L=>inType(L,TY[0])&&(scopeF==="All"||L.scope===scopeF))?<div key={TY[0]} style={{marginBottom:8,marginTop:TY[1]?0:12}}>{TY[1]?<div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,margin:"20px 2px 8px"}}>{TY[1]}</div>:null}<div style={{display:"flex",flexDirection:"column",gap:8}}>
    {lists.filter(L=>inType(L,TY[0])&&(scopeF==="All"||L.scope===scopeF)).sort(byListSort).map(L=>{const inCat=L.quiver?0:L.routes.length;const d=L.quiver?discsSent.length:L.routes.filter(L.doneBy||(r=>got(r.id))).length;/* A peak list supplies its own test: `got(id)` matches a LOGGED ROUTE id, and a peak
   objective carries an AREA id, so the default would count zero forever. */const t=L.total||(L.quiver?allDiscs.length:L.routes.length);const pct=t?Math.round(d/t*100):0;const cpl=t&&d>=t;const isOpen=open===L.key;const extra=L.total?L.total-inCat:0;
      return <div key={L.key} style={{borderBottom:`1px solid ${cpl?L.col:C.borderLight}`}}>
        <div {...clickable(()=>{setLq("");setListShow("all");setDirect(false);setOpen(L.key);})} aria-haspopup="dialog" style={{minHeight:44,boxSizing:"border-box",padding:"12px 0",cursor:"pointer"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><span style={{fontSize:18,display:"inline-flex"}}><ActionIcon name={L.icon||"target"} size={17} color={L.col}/></span><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700}}>{L.label}</div>{L.blurb?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{L.blurb}</div>:null}</div><span style={{fontSize:12,fontWeight:700,color:cpl?L.col:C.textMuted}}>{cpl?"✓ Complete":d+" / "+(L.of||t)}</span><span aria-hidden="true" style={{marginLeft:8,display:"flex"}}><Chevron size={14} color={C.textMuted}/></span></div>
          <div style={{height:8,background:C.surface,borderRadius:5,overflow:"hidden"}}><div style={{width:Math.max(pct,3)+"%",height:"100%",background:L.col,borderRadius:4}}/></div></div>
        {isOpen?<ListPage zIndex={97010} title={L.label+" · "+(cpl?"complete":d+" / "+(L.of||t))} onClose={()=>{setOpen(null);if(direct){setDirect(false);setShowLists(false);}}} search={L.quiver?undefined:{value:lq,onChange:setLq,label:"Search this list",placeholder:"Search this list by name"}} sort={L.quiver?undefined:{value:listSort,onChange:setListSort,label:"Sort this list",options:[["list","List order"],["todo","To do first"],["name","Name (A to Z)"]]}} filter={!L.quiver&&L.routes.some(r=>isOn(L,r))&&L.routes.some(r=>!isOn(L,r))?{value:listShow,onChange:setListShow,label:"Show",options:[["all","All"],["todo","To do"],["done","Done"]]}:undefined}>{/* A PEAK LIST opens on its skyline (ListSkyline): a peak per summit, inked in once it is stood on. A route ticklist has no heights to draw. */}{!L.quiver&&L.routes.length>1&&L.routes.every(r=>r._peak)?<ListSkyline peaks={L.routes.map(r=>({id:r.id,name:r.name,ft:r.ft,on:isOn(L,r)}))} finished={!!cpl} mine={mine}/>:null}{LDESC[L.key]?<div style={{fontSize:12,color:C.textSub,lineHeight:1.55,padding:"8px 8px 4px"}}>{LDESC[L.key]}</div>:null}{/* SHOW ON HOME: which lists Home follows. Every list counts every log either way -- this only decides what Home shows (Strava shows the challenges you joined; theCrag lets you star a list). Drawn only where the caller can save the choice: your own Logbook, signed in. */}{mine&&onToggleTrack?(()=>{const on=(tracked||[]).indexOf(L.key)>=0;return <button onClick={e=>{e.stopPropagation();onToggleTrack(L.key);}} role="switch" aria-checked={on} aria-label={"Show "+L.label+" on Home"} style={{display:"flex",alignItems:"center",gap:8,margin:"4px 8px 8px",padding:"8px 12px",borderRadius:8,border:"1px solid "+(on?L.col:C.border),background:on?L.col+"1a":C.surface,color:on?L.col:C.textSub,fontSize:13,fontWeight:700,cursor:"pointer"}}><ActionIcon name="home" size={14} color={on?L.col:C.textSub}/>{on?"Showing on Home":"Show on Home"}</button>;})():null}
          {L.quiver?<div style={{display:"flex",gap:8,flexWrap:"wrap",padding:"8px 0"}}>{allDiscs.map(dc=>{const on=discsSent.includes(dc);const ct=CAT[dc]||{};return <span key={dc} style={{fontSize:12,fontWeight:600,padding:"4px 8px",borderRadius:20,border:`1px solid ${on?L.col:C.border}`,color:on?L.col:C.textMuted,background:on?`${L.col}1a`:"transparent"}}><span style={{display:"inline-flex",alignItems:"center",gap:4}}><DiscIcon d={dc} size={12}/>{(ct.label||dc)+(on?" ✓":"")}</span></span>;})}</div>
          :<div>{L.routes.length?(function(){const ql=lq.trim().toLowerCase();/* A closed climb is drawn where the list numbers it; it is neither to do nor done, so only All shows it. */const _withClosed=(L.closed&&L.closed.length?L.routes.concat(L.closed):L.routes.slice());if(L.closed&&L.closed.length)_withClosed.sort((a,b)=>(Number(a._n)||0)-(Number(b._n)||0));const shownRows=_withClosed.sort((a,b)=>listSort==="name"?String(a.name||"").localeCompare(String(b.name||""),undefined,{sensitivity:"base",numeric:true}):listSort==="list"?0:((isOn(L,a)?1:0)-(isOn(L,b)?1:0))||((a.driveMinSLC||999)-(b.driveMinSLC||999))).filter(r=>(r._closed?listShow==="all":listShow==="todo"?!isOn(L,r):listShow==="done"?isOn(L,r):true)&&(!ql||(String(r.name||"")+" "+(r._sub||"")).toLowerCase().includes(ql)));return shownRows.length?shownRows.map((r,i)=>{const on=!r._closed&&isOn(L,r);const ct=CAT[catOf(r)]||{};const aa=(r.activity||[]).find(x=>x.user===who)||(logs?logs.find(l=>l.routeId===r.id&&isCompletedTick(l.tickType,l.stars))||null:null);const asc=on&&aa?{route:r,mtn:MOUNTAINS.find(m=>m.id===r.mountainId)||r._dbArea||{},user:who,avatar:aa.avatar,date:aa.date,tickType:aa.tickType,stars:aa.stars,condTags:aa.condTags,text:aa.text,partners:aa.partners,cond:aa.cond,photos:aa.photos,photoAlts:aa.photoAlts,gpxName:aa.gpxName}:null;const _canOpen=r._noOpen?false:r._peak?!!onOpenArea:((asc&&onOpenReport)||onOpen);return <div key={r.id} data-list-row="" {...(_canOpen?clickable((e: { stopPropagation(): void })=>{e.stopPropagation();if(r._peak){if(onOpenArea)onOpenArea(r.id,r.name);return;}if(onOpen){onOpen(r);}else if(asc&&onOpenReport){onOpenReport(asc);}}):{})} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",marginBottom:8,borderRadius:12,border:`1px solid ${C.border}`,/* Each climb is its own bordered box, the shade alternating row by row so the eye can follow one climb across (owner, 2026-12-02). surface/rowAlt are 1.3:1 apart (surface/card was 1.07:1, too faint to see); muted text stays >=4.97:1 on both. */background:i%2?C.rowAlt:C.surface,cursor:_canOpen?"pointer":"default"}}><span style={{width:18,height:18,borderRadius:9,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,background:on?L.col:"transparent",color:on?C.bg:C.textMuted,border:on?"none":`1px solid ${C.border}`}}>{on?"✓":""}</span>{/* The name owns the row and may wrap; the facts on the right may wrap too, capped at 45%, so neither can run under the other on a narrow phone. A missing grade is left out, never printed as "null". */}<span style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><span style={{display:"block",fontSize:14,fontWeight:700,color:on?C.text:C.textSub,lineHeight:1.3}}>{r._n?<span style={{color:C.textMuted,fontWeight:600}}>{/* A rank reads "12. "; an SPS region.peak code already has its dot, so "1.2 Owens Peak". */String(r._n).indexOf(".")>=0?r._n+" ":r._n+". "}</span>:null}{r.name}</span>{r._sub?<span style={{display:"block",fontSize:12,color:C.textMuted,lineHeight:1.35,marginTop:1}}>{r._sub}</span>:null}{r._closed?<span style={{display:"block",fontSize:12,color:C.amber,lineHeight:1.35,marginTop:1}}>{r._closed+" · not counted"}</span>:null}</span><span style={{fontSize:12,color:C.textMuted,flexShrink:1,minWidth:0,maxWidth:"45%",textAlign:"right",lineHeight:1.35}}>{r._closed?"Closed":r._peak?uElev(r.ft):r._noOpen?(r._wait==="loading"?"Loading…":r._wait==="failed"?"Couldn’t load":"Not in the catalog yet"):<><span style={{display:"inline-block",verticalAlign:-1,marginRight:4}}><DiscIcon d={catOf(r)} size={11}/></span>{[ct.label||catOf(r),r.grade].filter(Boolean).join(" · ")}</>}</span>{asc&&onOpenReport?<button onClick={e=>{e.stopPropagation();onOpenReport(asc);}} title="View trip report" style={{flexShrink:0,border:`1px solid ${C.border}`,background:C.surface,color:C.blue,borderRadius:8,padding:"3px 8px",fontSize:12,fontWeight:700,cursor:"pointer"}}>Report</button>:null}{_canOpen?<span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>:null}</div>;}):<ListPageEmpty>Nothing on this list matches.</ListPageEmpty>;})():null}{/* Only for a gap the catalog really can close. A list whose remaining objective can NEVER be
             added — Colorado's Mount Bross, whose summit is closed to the public — must not advertise a
             total it cannot reach: `cpl` is `d>=t`, so the card could never read Complete, and this line
             promised the peak was on its way. Such a list carries the achievable total and states the
             exclusion in LDESC instead. */}
          {extra>0?<div style={{fontSize:12,color:C.textMuted,padding:"8px 8px 4px",lineHeight:1.4}}>{"+ "+extra+" more on the full list — fills in as the catalog grows."}</div>:null}</div>}</ListPage>:null}
      </div>;})}</div></div>:null)}</div></PopupFrame>,document.body):null}
    {hideBadges||!badges.length?null:<><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,margin:"20px 2px 16px"}}>{"Badges"+(mine?" · "+badges.filter(b=>b.got).length+" earned":"")}</div>{earned.length?<TrophyLedge badges={earned}/>:null}{badges.some(b=>!b.got)?<><button onClick={()=>setShowLocked(!showLocked)} aria-expanded={showLocked} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",minHeight:44,boxSizing:"border-box",marginTop:12,marginBottom:showLocked?16:0,padding:"8px 0",background:"none",border:"none",borderRadius:0,color:C.textSub,fontSize:13,fontWeight:600,cursor:"pointer",borderBottom:"1px solid "+C.borderLight}}><span>{"Not earned yet · "+badges.filter(b=>!b.got).length}</span><Chevron size={14} color={C.textMuted} open={showLocked}/></button>{showLocked?<BadgeGrid badges={locked}/>:null}</>:null}</>}</div>;
}
