// Bands 1-2 of the app: constants, seed data, pure helpers, and presentational
// components — everything that used to sit above App in ClimbMatch.jsx (see
// CLAUDE.md). Mechanically extracted; module-level bindings that App reassigns
// are written through __set_* shims because ESM import bindings are read-only.
import { knotHead, noteBox } from "./lib/accents.js";
import { tx } from "./lib/tapWords.js";
import { SOLID_FILL } from "./lib/buttonStyles.js";
import { useState, useEffect, useRef, useMemo, useContext, lazy } from "react";
import { stateFromPath } from "./lib/stateSections.js";
import { placeLine, routePlaceDb } from "./lib/areaBrowserShared.js";
import { ConfidenceCtx, headKey, ConfChip, WaitingMark } from "./lib/confidence.jsx";
import { createPortal } from "react-dom";
import { HERO_BG, HERO_SHEEN } from "./lib/ScreenHero";
import { FONT_DISPLAY } from "./lib/fonts.js";
import { useCountyAt, climbPoint, sarFor, countyPlace } from "./lib/rescueCounty";
import { EditIconButton as AreaEditIconButton } from "./lib/areaChrome";
import { DISC_LABELS as DL, DISC_SHORT as DS } from "./lib/discLabels";
import { USE_DB } from "./lib/supabase";
import { exportedTrackNotes, waypointCaveat, recordedTrackPts } from "./lib/track";
import {usePartnerSignals,useVerifiedUsers,useRoutesWithLists,useStateClassics,useMyHomeStatePaths,useStates} from "./lib/db";
import {searchClean, searchNorm} from "./lib/search";
import { clickable } from "./lib/clickable"
import { routeInList, listPeaks, peakClimbed, FIFTY_CLASSICS, listNumberKey } from "./lib/lists";

import { splitParagraphs, seasonWindowMonths } from "./EnrichmentPanels";
import { renderToStaticMarkup } from "react-dom/server";
import { loadLeaflet, applyBaseLayer, BaseLayerToggle, pinHtml, useFollowMe, LocateButton } from "./lib/mapKit";
import { displayGrade, gradeSources, splitProtection, gradeNumFor, gradeSystemForDiscipline } from "./lib/grade";
import { isNoRackClass } from "./lib/rack.js";
import { useRecentRouteIds } from "./lib/recent";
import { POP_BACK, POP_CLOSE, POP_REMOVE, POP_CHIP_X } from "./lib/popupChrome.js";
import { fromThumb } from "./lib/photoThumb";
import Lbl from "./src/components/Lbl.tsx";
import Pill from "./src/components/Pill.tsx";
import ActionIcon from "./src/components/ActionIcon.tsx";
import DiscIcon from "./src/components/DiscIcon.tsx";
import Av from "./src/components/Av.tsx";
import CardHead from "./src/components/CardHead.tsx";
import Chevron from "./src/components/Chevron.tsx";
import EmptyState from "./src/components/EmptyState.tsx";
import { parkingOf } from "./lib/areaInherit.js";
import { headerValue } from "./lib/headerValue.js";
import { safeHref } from "./lib/safeUrl.js";
import { iceCragShaped } from "./lib/iceKind.js";
const DbAreaBrowser = lazy(() => import("./lib/DbAreaBrowser"));

let _enrichmentDbCache = null;
const _loadEnrichmentDb = async () => {
  if (!_enrichmentDbCache) {
    _enrichmentDbCache = await import("./enrichment-db");
  }
  return _enrichmentDbCache;
};
let enrichedRoutes = {}, getEnrichment = () => null, determineTier = () => null;
const useEnrichmentDb = () => {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    _loadEnrichmentDb().then(m => {
      // undefined while main.jsx reloads for a deploy that removed this chunk (lib/chunkReload.js):
      // Vite resolves the import to nothing then. Filed to app_errors 2026-11-25 as "reading 'enrichedRoutes'".
      if (!m) { _enrichmentDbCache = null; return; }
      enrichedRoutes = m.enrichedRoutes;
      getEnrichment = m.getEnrichment;
      determineTier = m.determineTier;
      setLoaded(true);
    });
  }, []);
  return loaded;
};
const enrichRoute = (route) => {
  if (!route || !route.id) return route;
  const enrichData = getEnrichment(route.id);
  let out = enrichData ? { ...route, ...enrichData } : route;
  // Backend (DB-sourced) routes already carry elevation/prominence/first-ascent/best-season
  // in real columns (see lib/db.js's _dbArea embed + dbRouteToCamel) — synthesize the
  // PeakMetadataPanel shape from them instead of requiring a separate hand-seeded entry.
  // Only do this for actual peak/summit areas — a crag or wall isn't a "peak" and
  // shouldn't get a PEAK panel just because its area row happens to carry elevation data.
  const isPeakArea = out._dbArea ? out._dbArea.areaType === "peak" : ["mountaineering", "alpine", "scrambling"].includes(out.discipline);
  if (!out.peakMetadata && isPeakArea && (out._dbArea || out.fa)) {
    const a = out._dbArea || {};
    // area.region is frequently just a leftover state-name placeholder ("Washington")
    // rather than a real range/sub-area name — when so, fall back to the parent area's
    // name, which is reliably a proper range or sub-region (e.g. "Stuart-Enchantments",
    // "Cascade River / Eldorado / Forbidden") even though region wasn't backfilled.
    const ownRegion = (a.region && a.region !== "Washington") ? a.region : null;
    const parentRegion = (a.parentName && a.parentName !== "Washington") ? a.parentName : null;
    out = { ...out, peakMetadata: {
      elevation: a.elevation ?? null,
      prominence: a.prominence ?? null,
      range: ownRegion || parentRegion || null,
      geology: a.blurb || null,
      firstAscent: out.fa ? { date: null, climbers: [], notes: out.fa } : null,
    } };
  }
  if (!out.seasonalGuidance && out.bestSeason) {
    out = { ...out, seasonalGuidance: { optimalWindow: out.bestSeason } };
  }
  return out;
};
// `teal` and `orange` were the only chip colours with no matching *Bg fill. A chip does
// `C[color+"Bg"] || C.surface`, so the Cascade-volcano and desert-tower tags rendered as a
// GREY chip with coloured text beside properly tinted siblings - 178 routes reach one of
// those two. The tints follow the family: same hue, S ~60-65%, L ~11%, and darker than the
// matching *Dim, which is a border colour rather than a fill.
//
// SECTION: THE PALETTE AND DISCIPLINE LABELS.
// `C` is the one colour palette the whole app draws with (all styling is inline, there are no CSS files).
// `DISC` / `CAT` give each climbing discipline its label and colours.
//
const C={bg:"#12110f",surface:"#1a1916",card:"#221f1b",rowAlt:"#332f29",border:"#514a41",borderHi:"#635b50",borderLight:"#433e37",field:"#776e62",text:"#f1ede6",textSub:"#c9c1b5",textMuted:"#a69d90",label:"#ff8a3d",brand:"#ff8a3d",blue:"#62aee8",actionSolid:"#b45309",bubbleMine:"#2a74de",actionEdge:"#7a3606",blueChip:"#22343f",greenChip:"#27401d",redSolid:"#c8452f",blueDim:"#3d5a6b",blueBg:"#18262e",green:"#84b972",greenBg:"#1c2717",greenDim:"#3a5a2a",amber:"#d9b44a",amberBg:"#2b2410",red:"#e8605c",redBg:"#2e1713",teal:"#2cc9b8",tealDim:"#0c3b35",tealBg:"#0b2d29",orange:"#f0883e",orangeBg:"#2e190a",pink:"#ff77c8",yellow:"#f2d669",lime:"#8fd14f",cyan:"#22c1e0",indigo:"#7d7cf5",magenta:"#e05fd8",brown:"#b5794a",onSolid:"#fff",onBright:"#04110a",scrim:"rgba(0,0,0,0.6)",scrimStrong:"rgba(0,0,0,0.88)"};
/** @type {import("react").CSSProperties} */
const SZ2={fontSize:14,fontWeight:700,overflowWrap:"anywhere"};
const SZ3={display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12};

const SZ5={display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0,cursor:"pointer"};
/** @type {import("react").CSSProperties} */
const SZ6={minWidth:0,overflowWrap:"anywhere"};
/** @type {string|undefined} */ let DLOCALE=undefined;
const DISC={rock:{label:"Rock",color:"#2f81f7",bg:"#2f81f722"},scrambling:{label:"Scrambling",color:"#e3a008",bg:"#e3a00822"},alpine:{label:"Alpine",color:"#56d4dd",bg:"#56d4dd22"},mountaineering:{label:"Mountaineering",color:"#f85149",bg:"#f8514922"},hiking:{label:"Hiking",color:"#b07d3a",bg:"#b07d3a22"},bouldering:{label:"Bouldering",color:"#d9b38c",bg:"#d9b38c22"},ice:{label:"Ice",color:"#79c0ff",bg:"#79c0ff22"},mixed:{label:"Mixed",color:"#f778ba",bg:"#f778ba22"},aid:{label:"Aid",color:"#9aa4b2",bg:"#9aa4b222"}};
/** @type {Record<string, {label: string, color: string, bg: string}>} — indexed by a discipline KEY (catOf(r), allDiscs) in Challenges.tsx; typed here so the lookup needs no cast. */
const CAT={...DISC,trad:{label:"Trad",color:"#f0883e",bg:"#f0883e22"},sport:{label:"Sport",color:"#39d353",bg:"#39d35322"},toprope:{label:DL.toprope,color:"#2f81f7",bg:"#2f81f722"}};
let UNITS="imperial";
/* Set from App whenever the real Supabase session changes. Seed climbing history is authored
   by NAME (`ROUTES[].activity[].user`), not by id, so it can only be attributed safely to a
   SEED identity — and ME keeps `id:0` even when signed in, so an id test alone cannot tell
   your demo self from your real account. See seedHistoryFor(). */
/** @type {string|null} */ let DB_UID=null;
/* The mirror of seedHistoryFor(): resolve the AUTHOR of a seed activity row. Eight places used
   to write `a.user===ME.name?ME:CLIMBERS.find(…)`, which reads a display name as an identity
   claim. Seed `activity` never contains a real account's own entries — those live in `logs` —
   so once you are signed in that first branch can only ever be a FALSE match, and it fires
   whenever your profile name happens to equal a seed reporter's. It is not just a label: this
   decides whose verified tick and level a report carries. Falling through to CLIMBERS is the right answer
   there, because the row really is the seed climber's. */
export const seedAuthor=n=>(n===ME.name&&!DB_UID)?ME:(CLIMBERS.find(c=>c.name===n)||null);
/* REAL AUTHORS. A DB report carries its author's uuid as `_authorId`, and every reader below used to ask only
   seedAuthor(name) -- so a real reporter was never counted as verified and never had a level. This map
   is filled by useRealAuthors() (one partner_signals + one verified_user_ids read for the reports on screen), and the
   helpers take the row's `_authorId` beside its name. An id with no entry yet is UNKNOWN. */
let REAL_AUTHORS={};
/* Years climbing from the year a climber started (profiles.climbing_since, 0299). undefined when they never said. */
export function yearsSince(y){var n=Number(y);if(!n)return undefined;return Math.max(0,new Date().getFullYear()-n);}
export function realAuthor(aid){return (aid&&REAL_AUTHORS[aid])||null;}
/* Returns a version string: put it in the deps of any memo that reads the helpers above, or it keeps the answer it
   computed before the authors landed. */
export function useRealAuthors(ids){var u=Array.from(new Set((ids||[]).filter(function(id){return typeof id==="string";}))).sort();var key=u.join(",");var sq=usePartnerSignals(u,u.length>0);var vq=useVerifiedUsers(u);
  return useMemo(function(){var n=0;u.forEach(function(id){var sg=sq.data&&sq.data[id];var v=vq.data?vq.data.has(id):undefined;if(!sg&&v===undefined)return;REAL_AUTHORS[id]=Object.assign({},REAL_AUTHORS[id],sg?{level:sg.level,years:yearsSince(sg.since)}:{},v!==undefined?{verified:v}:{});n++;});return key+"#"+n;},[key,sq.data,vq.data]);} // eslint-disable-line react-hooks/exhaustive-deps -- u is rebuilt every render; its content is exactly `key`, so key stands in for it
let RESPONSE_RATES={};
/* THE PACE THE CLIMBER SET, pushed in from App. `mySpeedFtHr` is App state; the sign-in
   reset clears ME.hikingSpeedFtHr and NOTHING writes it back, so compat() and the "Speed
   match" toggle -- both of which read ME -- saw no pace however many times a real account
   set one. Signed OUT the demo ME carries a seeded pace, so both worked; only a real
   account was affected. Same App->core bridge as RESPONSE_RATES, and the same id-keyed
   supplement shape, rather than extending the ME.* sync hack CLAUDE.md
   says not to extend. */
let MY_PACE=null;
function __set_MY_PACE(v){MY_PACE=v;}
/* ME.id is 0 signed in or out, so this supplements the ONE climber it can be about and
   leaves every other climber's own recorded pace alone. */
function paceOf(c){var own=Number(c&&c.hikingSpeedFtHr)||0;if(own)return own;return (c&&c.id===0)?(Number(MY_PACE)||0):0;}
const RESPONSE_GRACE_MS=24*60*60*1000;
function computeResponseRates(msgs,crewMsgs,crews){function rateFor(threads,triggerFn,replyFn){var total=0,responded=0;threads.forEach(function(arr){var lastIdx=-1;arr.forEach(function(m,i){if(triggerFn(m))lastIdx=i;});if(lastIdx<0)return;var replied=arr.slice(lastIdx+1).some(replyFn);if(!replied){var _t=arr[lastIdx]&&arr[lastIdx].ts;if(!_t||(Date.now()-_t)<RESPONSE_GRACE_MS)return;}total++;if(replied)responded++;});return total?Math.round(responded/total*100):null;}var mine=function(m){return m.from==="me";};var rates={};var allThreads=Object.keys(msgs||{}).map(function(k){return msgs[k];}).concat(Object.keys(crewMsgs||{}).map(function(k){return crewMsgs[k];}));var meRate=rateFor(allThreads,function(m){return !mine(m);},mine);if(meRate!=null)rates[0]=meRate;var ids=new Set();Object.keys(msgs||{}).forEach(function(k){ids.add(Number(k));});(crews||[]).forEach(function(cr){(cr.members||[]).forEach(function(m){if(m.climberId!==0)ids.add(m.climberId);});});ids.forEach(function(id){var threads=[];if(msgs&&msgs[id])threads.push(msgs[id]);(crews||[]).forEach(function(cr){if((cr.members||[]).some(function(m){return m.climberId===id;})&&crewMsgs&&crewMsgs[cr.id])threads.push(crewMsgs[cr.id]);});var r=rateFor(threads,mine,function(m){return m.from===id;});if(r!=null)rates[id]=r;});return rates;}
function protOf(r){if(!r)return null;var c=catOf(r);return (c==="trad"||c==="sport")?c:null;}
const _GRADE_SCALE_ORDER={sport:0,trad:0,rock:0,bouldering:1,ice:2,mixed:3,aid:4,mountaineering:5,alpine:5,scrambling:6,hiking:6};
function gradeVal(r){var c=catOf(r);var gl=ADDR_GRADES[c]||ADDR_YDS;var i=gl.indexOf(r&&r.grade);if(i<0)return Number.MAX_SAFE_INTEGER;var so=_GRADE_SCALE_ORDER[c];return (so!=null?so:9)*1000+i;}
function avgStars(r){var a=((r&&r.activity)||[]).filter(function(x){return x&&x.stars>0;});return a.length?Math.round(a.reduce(function(s,x){return s+(x.stars||0);},0)/a.length):Math.round((r&&r.stars)||0);}
/* ONE mapping from `vouches` rows to the cards VouchCard renders. It lived inline in FullProfile,
   which resolves `_realId` from a uuid -- and ME.id is 0 signed in or out, so a climber's OWN
   profile skipped the whole enrichment and listed `ME.vouches`, which is []. The count on the
   Profile tab reads the real total, so a second copy of this transform in App would be the
   four-grade-parsers shape: two implementations that agree today and drift later. */
/* ONE date formatter, and it is HARDENED rather than moved verbatim.
   Three surfaces rendered `{x.date}` RAW -- an ISO "2026-06-17" -- so they ignored the climber's
   own dateFmt preference entirely (lib/date-pref.js exists because a stored choice was being lost
   "on every date in the app"). The app formats dates through DLOCALE in 19 other places, so these
   were the outliers, and RouteDetail already carried exactly this helper twenty lines from one of
   them.
   THE `T12:00:00` IS LOAD-BEARING: `new Date("2026-06-17")` parses as UTC MIDNIGHT, which renders
   as the 16th anywhere west of Greenwich. Every existing copy appends it for that reason.
   AND THE OLD CATCH WAS DEAD, measured rather than read: `toLocaleDateString` on an Invalid Date
   RETURNS "Invalid Date" instead of throwing, so `catch(e){return d||"";}` could never fire for the
   malformed inputs it was written for. Its single caller guarded `t.date` at the CALL SITE, so
   nothing was on screen -- but a vouch built from a row with no `created_at` carries `date: ""`,
   and adding callers without hardening this would have put "Invalid Date" in front of a climber.
   Falsy in, empty out; unparseable in, the input back unchanged. */
export function shortDate(d){
  if(!d)return "";
  var raw=String(d);
  var dt=new Date(raw.indexOf("T")>=0?raw:raw+"T12:00:00");
  if(isNaN(dt.getTime()))return raw;
  try{return dt.toLocaleDateString(DLOCALE,{month:"short",day:"numeric",year:"numeric"});}catch(e){return raw;}
}
/* `vouches.reason` holds what the voucher SAID as JSON ({ratings, skills, text, practicedOn, wouldClimbAgain}; older ones also a typed `route`/`routeId`, no longer shown: the climb is the row's own, 0640);
   an old or one-tap vouch holds plain words, or nothing. Every reader goes through this one parser: the
   "vouched for you" notification printed the column raw, so a climber read `"{"route":"Coleman–Deming…`. */
export function parseVouchReason(reason){
  if(reason==null||reason==="")return {};
  try{var p=JSON.parse(reason);if(p&&typeof p==="object"&&!Array.isArray(p))return p;}catch(e){/* plain words, not JSON */}
  return {text:String(reason)};
}
export function vouchRowsFrom(rows,authors){
  return (rows||[]).map(function(row){
    var parsed=parseVouchReason(row.reason);
    var a=(authors||[]).find(function(x){return x.id===row.from_id;});
    /* pubName, not the raw name: a vouch names the person who GAVE it, and FullProfile builds
       another climber's vouch rows with this — so a bare `.name` published every voucher's real
       name on somebody else's profile, whatever their own "Show my real name publicly" setting
       said. The friends list and crew roster were unified on this gate when 0175 made the
       setting real; this surface was missed. The missing-author fallback is unchanged. */return {id:row.id,fromId:row.from_id,hidden:row.hidden===true,from:a?pubNameRow(a):"A ClimbMatch member",avatar:a&&a.avatar,/* THE CLIMB THE VOUCH RESTS ON (0640), from the database: the log or crew trip the two share, never the name the voucher once typed. Its month, not its day -- a vouch can rest on a log its reader cannot open. */route:row.climb_name||"",routeId:typeof row.climb_route_id==="string"&&row.climb_route_id?row.climb_route_id:undefined,climbMonth:typeof row.climb_month==="string"&&/^\d{4}-\d{2}/.test(row.climb_month)?row.climb_month.slice(0,7):undefined,/* the day it was given WHERE THE READER IS: the first ten characters of created_at are the UTC day, which is tomorrow for a vouch given on a North American evening */date:row.created_at?localYmd(new Date(row.created_at)):"",ratings:parsed.ratings||{},skills:liveSkills(parsed.skills),text:parsed.text||"",practicedOn:typeof parsed.practicedOn==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(parsed.practicedOn)?parsed.practicedOn:undefined,wouldClimbAgain:parsed.wouldClimbAgain===true/* only an explicit YES: a one-tap vouch never asks, and `!==false` printed "Would climb again" under every one of them */};
  });
}
//
// SECTION: UNIT FORMATTERS.
// Everything shown to a climber goes through these (feet or metres, F or C, miles or km) so one Settings
// choice changes every screen. `uImp()` asks whether the climber reads imperial.
//
const uImp=()=>UNITS!=="metric";
const uRateN=v=>uImp()?Math.round(v):Math.round(v/3.28084);
const uRateUnit=()=>uImp()?"ft/hr":"m/hr";
const uRate=v=>uRateN(v).toLocaleString()+" "+uRateUnit();

const NOVAL="—";
const _uNum=v=>(v===null||v===undefined||v===""||isNaN(+v))?null:+v;
const intOnly=v=>String(v==null?"":v).replace(/[^0-9.]/g,"").split(".")[0];
const uElev=ft=>{const n=_uNum(ft);return n===null?NOVAL:(uImp()?Math.round(n).toLocaleString()+" ft":Math.round(n/3.28084).toLocaleString()+" m");};
/* One decimal in BOTH units, and two under 1 so a short walk-in is not rounded to "0.1 mi". Metric
   used to print the raw number, so a doubled or converted distance read "7.564 km" or "9.65604 km". */
const uDist=km=>{const n=_uNum(km);if(n===null)return NOVAL;const v=uImp()?n*0.621371:n;return (v>0&&v<1?String(Math.round(v*100)/100):v.toFixed(1))+(uImp()?" mi":" km");};

/* WEATHER UNITS. The forecast is FETCHED in imperial and stays that way internally --
   temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch -- and these convert
   once, at the point of display. Fetching in the climber's own units instead would look
   simpler and is wrong twice over: wxTempColor's 85/70/50/32 and wxWindColor's 30/15 are
   calibrated in F and mph, and the response is cached per coordinate, so the unit setting
   would leak into the cache key.

   uTempDelta exists because a DIFFERENCE is not a temperature: converting one uses the SCALE
   only and never the 32-degree offset, and the forecast panel prints two of them where it
   compares providers. Getting that wrong turns a 4-degree disagreement into -18. */
const uTempN=f=>{const n=_uNum(f);return n===null?null:(uImp()?Math.round(n):Math.round((n-32)*5/9));};
const uTemp=f=>{const n=uTempN(f);return n===null?NOVAL:n+"\u00b0";};
const uTempDelta=d=>{const n=_uNum(d);return n===null?null:(uImp()?Math.round(n):Math.round(n*5/9));};
const uWindN=mph=>{const n=_uNum(mph);return n===null?null:(uImp()?Math.round(n):Math.round(n*1.60934));};
const uWind=mph=>{const n=uWindN(mph);return n===null?NOVAL:n+(uImp()?" mph":" km/h");};
/* A real but tiny amount (a 0.1 mm drizzle the score counts as rain) must not round to "0.00\"", which reads as none. */
const uPrecip=inch=>{const n=_uNum(inch);if(n===null)return NOVAL;if(uImp())return n>0&&n<0.005?"under 0.01\"":n.toFixed(2)+"\"";const mm=n*25.4;return mm>0&&mm<0.05?"under 0.1 mm":mm.toFixed(1)+" mm";};
/* The forecast is a PROVIDER reading; the two below are a CLIMBER's own. uTempU keeps the
   scale letter because its chip is labelled only "Temp" -- dropping it would lose something
   the imperial reader has today. uTempIn is the INVERSE, and the only one of these that runs
   on a WRITE: `climb_logs.temp_f` stays canonical Fahrenheit, so a metric climber types 10
   and the column stores 50. Round-tripping is exact over -40..60C, and an imperial value a
   metric climber re-saves untouched moves by at most 1F -- measured, not assumed. */
const uTempU=f=>{const n=uTempN(f);return n===null?NOVAL:n+"\u00b0"+(uImp()?"F":"C");};
const uTempIn=v=>{const n=_uNum(v);return n===null?null:(uImp()?n:Math.round(n*9/5+32));};
const uElevN=ft=>{const n=_uNum(ft);return n===null?null:Math.round(uImp()?n:n/3.28084);};
const uElevIn=v=>{const n=_uNum(v);return n===null?null:Math.round(uImp()?n:n*3.28084);};
/* The LENGTH pair, and it is the MIRROR of the two above: a pitch length's canonical unit is
   METRES where an elevation's is feet. N: canonical -> what a draft box shows. In: what was typed
   -> canonical. Measured before relying on it: every length 1-200 m round-trips m->ft->m exactly,
   so a box seeded from a stored length and saved untouched cannot drift, which is why the pitch
   editor needs no `_orig` guard where itinStoreVal does. */
const uLenUnit=()=>uImp()?"ft":"m";
const uLenN=m=>{const n=_uNum(m);return n===null?null:Math.round(uImp()?n*3.28084:n);};
const uLenIn=v=>{const n=_uNum(v);return n===null?null:Math.round(uImp()?n/3.28084:n);};
const uElevUnit=()=>uImp()?"ft":"m";
const uDistMiN=mi=>{const n=_uNum(mi);return n===null?null:Math.round((uImp()?n:n*1.60934)*100)/100;};
const uDistMiIn=v=>{const n=_uNum(v);return n===null?null:Math.round((uImp()?n:n/1.60934)*100)/100;};
const uDistMiUnit=()=>uImp()?"mi":"km"; const uDistMiUnitLong=()=>uImp()?"miles":"kilometres";
/* A ROUTE-LENGTH BUCKET IS ONE DEFINITION, RENDERED IN THE CLIMBER'S UNITS.
   Two things were wrong and one map fixes both.
   (1) THE LABELS WERE HAND-COPIED INTO TWO PLACES -- the filter chips and the applied-filter
       chip -- which is how a vocabulary drifts. They are derived here now.
   (2) A LABEL CLAIMED A ROUTE ITS OWN FILTER PUTS IN THE NEXT BUCKET. passesFilters tests
       `ft<=200`, `ft>=201&&ft<600`, `ft>=600&&ft<1500`, `ft>=1500` -- so a 600 ft route is in
       the THIRD bucket while the second was labelled "201-600 ft". The bounds below are the
       predicate's own, so a label cannot disagree with it again.
   Feet are the authored unit (`routeFt`), so metric is converted at DISPLAY like every other
   number here. Two adjacent metric labels can therefore share a rounded endpoint (61 m, 183 m):
   that is rounding, not an overlap -- the bounds the filter applies are still exact feet. */
const ROUTE_LENGTHS=[["any",null,null],["u200",null,200],["200",201,599],["600",600,1499],["1500",1500,null]];
const routeLengthLabel=k=>{const b=ROUTE_LENGTHS.find(x=>x[0]===k);if(!b)return "Length";if(k==="any")return "Any";const u=uElevUnit();return b[1]==null?(uElevN(b[2])+" "+u+" or less"):b[2]==null?(uElevN(b[1])+"+ "+u):(uElevN(b[1])+"–"+uElevN(b[2])+" "+u);};
const uMassN=lb=>{const n=_uNum(lb);return n===null?null:Math.round(uImp()?n:n*0.4536);};
const uMassIn=v=>{const n=_uNum(v);return n===null?null:Math.round(uImp()?n:n/0.4536);};
const uMassUnit=()=>uImp()?"lb":"kg";
const uSnowfall=inch=>{const n=_uNum(inch);return n===null?NOVAL:(uImp()?n.toFixed(1)+"\"":(n*2.54).toFixed(1)+" cm");};

/* Under 1 km, two decimals, as uDist does: a 0.05 mi scramble-off printed "0.1 km" in metric while the same figure read "0.05 mi" in imperial. */
const uDistMi=mi=>{const n=_uNum(mi);if(n===null)return NOVAL;const k=n*1.60934;return uImp()?(Math.round(n*100)/100)+" mi":(k>0&&k<1?String(Math.round(k*100)/100):k.toFixed(1))+" km";};
/* A distance that is ALREADY approximate (partner search rounds to 5 mi) is shown whole: "16.1 km" would print a precision the number does not have. */
const uApproxDist=mi=>{const n=_uNum(mi);return n===null?NOVAL:(uImp()?Math.round(n)+" mi":Math.round(n*1.60934)+" km");};

const gainCoversWholeOuting=route=>{if(!route)return false;const g=route.gainFt!=null?route.gainFt:(route.gainM!=null?Math.round(route.gainM*3.28084):null);const l=route.lossFt!=null?route.lossFt:(route.lossM!=null?Math.round(route.lossM*3.28084):null);return g>0&&l>0&&Math.abs(l-g)/g<=0.03;};
/* A gain the route's OWN PINS say is impossible.

   A party standing on the summit having started at the trailhead has gained at least
   summit - trailhead. So a `gain_ft` below that cannot be the trailhead-to-summit figure, and
   the number is not decoration: dbRouteToCamel maps it to gainM, scarfHrs() turns it into the
   approach estimate, and that feeds Est. summit, Est. return and the After-dark warning.
   Measured on the live catalog: 87 WA routes, median 0.44 hr understated, worst 3.59 hr
   (Rainier's Tahoma Glacier stores 5,007 ft against 11,506 ft between its own two pins).

   ONE-SIDED, like the audit it mirrors. Too little gain is impossible; too much is not, because
   a real route rolls over bumps its endpoints cannot see.

   IT REPORTS, IT DOES NOT SUBSTITUTE. Which record is wrong is not decidable here - the row may
   be measuring from a high camp it simply never recorded - and TECH STATS renders `gain_ft`, so
   quietly feeding a different number to the planner would put two answers on one screen. The
   caller states both and says which one the estimate used.

   The 300 ft slack is the audit's own, not a fresh threshold: the shortfall distribution is
   continuous (p50 805 ft, p90 2,774, max 6,499) with no void to cut at, so a magnitude bar here
   would be fitted to the answer. */
const _wpElevFt=w=>{if(!w)return null;return _uNum(w.elev);};
const gainBelowOwnPins=route=>{
  if(!route)return null;
  const gm=route.gainFt!=null?_uNum(route.gainFt):null;
  const g=gm!==null?gm:(route.gainM!=null&&_uNum(route.gainM)!==null?Math.round(_uNum(route.gainM)*3.28084):null);
  if(g===null||!(g>0))return null;
  const wps=Array.isArray(route.waypoints)?route.waypoints:null;
  if(!wps||!wps.length)return null;
  const ty=w=>String((w&&w.type)||"").toLowerCase();
  const th=wps.filter(w=>ty(w).indexOf("trailhead")>=0).map(_wpElevFt).filter(n=>n!==null);
  const su=wps.filter(w=>ty(w).indexOf("summit")>=0).map(_wpElevFt).filter(n=>n!==null);
  if(!th.length||!su.length)return null;
  const top=Math.max.apply(null,su),bottom=Math.min.apply(null,th);
  const rise=top-bottom;
  /* CREDIT THE CLIMBING FIRST. `scarfHrs` is the HIKE leg and `techHrs` the climbing leg, so
     `gain_ft` is the APPROACH gain — trailhead to the base — not trailhead to summit. Subtracting
     the vertical the app itself attributes to the pitches (count x 35 m, its own default) is what
     keeps this from accusing a correct value: wa_liberty_traverse is 26 pitches over a 2,520 ft
     rise, so the walk accounts for NONE of it and its stored 2,001 ft is entirely plausible.
     Measured: this is the difference between 87 routes flagged and 51, and all 36 it removes are
     ones where the pitch count alone could explain the gap. A route with no pitch count subtracts
     nothing, which matches what the app credits it for time. */
  const _p=_uNum(route.pitches);
  const climbFt=(_p&&_p>0)?_p*35*3.28084:0;
  const walkRise=rise-climbFt;
  if(!(rise>0)||!(walkRise>0)||g>=walkRise-300)return null;
  /* A row that RECORDS something at the height the stored gain implies is using the documented
     convention - measured from a high camp or the base of the climb - and is not wrong.
     AND A CAMP IS RECORDED IN EITHER OF TWO COLUMNS. This looked only at `waypoints`, so a route
     whose high camp lives in `bivy` - which is where most of them live - got a caveat calling its
     correct gain impossible. 12 of the 49 routes that fire were that, a quarter of them, and the
     worst was wa_mount_rainier_tahoma_glacier: the caveat claimed it short by 6,499 ft while the
     row records a camp at 9,440 ft, 41 ft from the implied start. wa_south_ridge_6 matched to the
     FOOT. A false warning is how a real one stops being read, so the same question is asked of
     both stores - the same pair `campSites()` already merges for the CAMPING panel. */
  const implied=top-g;
  const _camps=Array.isArray(route.bivy)?route.bivy:[];
  const recorded=wps.concat(_camps).map(_wpElevFt).filter(n=>n!==null).some(n=>Math.abs(n-implied)<=300);
  if(recorded)return null;
  /* riseFt is the WALKING rise the sentence is about, not the whole-outing rise — quoting the
     latter beside a claim about the approach would overstate by the climbing vertical. */
  return {gainFt:g,riseFt:Math.round(walkRise),shortFt:Math.round(walkRise-g),climbFt:Math.round(climbFt)};
};
const routeAscentFt=route=>{if(route.gainFt!=null&&route.gainFt>0)return route.gainFt;const itin=(route.itinerary&&route.itinerary.days&&route.itinerary.days.length)?route.itinerary.days.reduce((a,d)=>a+(d.gainFt||0),0):0;return itin||route.gainFt||null;};
const uMass=lb=>uImp()?lb+" lb":Math.round(lb*0.4536)+" kg";
/* "Trad that climbs a peak is ALPINE" — a user decision, applied here so every reader agrees. A 20-pitch line on an 8,322 ft Picket summit is filed trad by convention, and treating it as a crag route hid its camps, waypoints and alpine advice. The signal is the area it is filed on being typed a PEAK (climbsAPeak), deliberately the only one: a pitch- or gain-threshold is a heuristic one more adjective defeats. The 132 DB rows this reached were also rewritten to discipline alpine, so the area browser labels, filters and search agree; this rule keeps any NEW trad-on-a-peak row alpine too. *//* THE CRAG FAMILY — the disciplines whose partners and crews are found by AREA, not by route (owner decision
   2026-10-15; 0300/0302). One list: RouteDetail (the Plan-tab gate), the Partners tab, the crews seam and
   check:partner-areas all import it, and the guard holds it equal to the SQL CHECK and the match rule. */
const CRAG_CATS=["trad","sport","toprope","aid","bouldering"];/* BASE OF THE CLIMB (the check-in panel and its spots on the route map) is for these lines only (owner, 2026-11-13: "only have that for sport, trad, and top rope routes. Remove for all other route disciplines"). catOf() reads a trad line that climbs a peak as alpine, so that one has none either. */const BASE_CHECKIN_CATS=["sport","trad","toprope"];
/* Two listed-area paths overlap when one is the other or sits inside it — the client-side form of the
   ltree `<@`/`@>` reach partners_in_area uses (0300). Paths are dotted ltree text ("usa.utah.ut_wasatch_range"). */
function areaPathsOverlap(ps,qs){if(!Array.isArray(ps)||!Array.isArray(qs))return false;for(var i=0;i<ps.length;i++){var p=ps[i];if(!p)continue;for(var j=0;j<qs.length;j++){var q=qs[j];if(!q)continue;if(p===q||p.indexOf(q+".")===0||q.indexOf(p+".")===0)return true;}}return false;}
//
// SECTION: DISCIPLINE CATEGORIES.
// `catOf` turns a route into its category (sport, trad, alpine...) and `tripOf` into the trip kind used by
// the planner, so the rest of the app never re-derives either.
//
function catOf(r){const d=r.discipline==="rock"?(r.style||"Trad").toLowerCase():r.discipline;return d==="trad"&&climbsAPeak(r)?"alpine":(d==="mountaineering"||d==="scrambling")&&hasFifthClassGrade(r)?"alpine":d;}/* "Mountaineering is ONLY a walk-up" — a user rule (2026-10-08): a peak route whose own grade carries a YDS 5.x has rock-climbing pitches and is ALPINE, whatever the row says. The same holds for SCRAMBLING (2026-10-24): Monte Cristo's 5.6 chimney is a roped pitch, and The Mountaineers list it as a Basic Alpine Climb, not a scramble. The 5.x must sit in a grade field (distances such as "5.2 miles" are not grades); prose is NOT read here, only researched rows are relabelled for that. */function hasFifthClassGrade(r){if(!r)return false;return [r.grade,r.rockGrade,r.alpineGrade].some(function(g){return typeof g==="string"&&/(?<![\d.])5\.\d{1,2}[abcd]?[+-]?(?![\d])(?!\s*(?:mi\b|miles?\b|km\b|hrs?\b|hours?\b))/i.test(g);});}function climbsAPeak(route){if(!route)return false;const seed=(typeof MOUNTAINS!=="undefined"&&Array.isArray(MOUNTAINS))?MOUNTAINS.find(function(m){return m&&m.id===route.mountainId;}):null;const a=seed||route._dbArea||{};return String(a.areaType||"").toLowerCase()==="peak";}
/* THE ROUTE PAGE LAYOUT: does this route take the CRAG page (Overview is what the climb IS; its Plan tab walks the way in, in PLAN_ORDER.crag, since 2026-12-02)? The crag disciplines, plus waterfall ice and crag mixed (lib/iceKind.js, the same test the Conditions tab reads; owner, 2026-12-02). Alpine ice and alpine mixed keep the alpine page. */function cragShaped(r){const c=catOf(r);return CRAG_CATS.includes(c)||iceCragShaped(r,c);}
/* The route's disciplines, its PRIMARY (catOf) always first. The list used to win outright, so a row whose primary had been corrected kept its stale list: Monte Cristo, re-filed alpine, still showed only "Scrambling". A 5.x route is never also a scramble; "scramble" is an old spelling of the chip key. */function rDiscs(r){const c=catOf(r),five=hasFifthClassGrade(r);return [c].concat((r.disciplines||[]).map(function(d){return d==="scramble"?"scrambling":d;})).filter(function(d,i,a){return a.indexOf(d)===i&&!(five&&(d==="scrambling"||d==="mountaineering"));});}
/* The chain of columns a grade can come from lives in lib/grade.js now, as `gradeSources`. This
   was a hand-copy of it — the area browser held the other one — and the two agreed on all 8,365
   WA rows, which is what a hand-copy looks like before it drifts. Behaviour is unchanged here:
   the same list in the same order, first non-empty wins. Its only consumer is now
   scripts/oneoff/probe-crux-grade-tile.mjs, which uses it to argue about what the chain WOULD
   have chosen for the crux tile — kept for that rather than removed, since the argument is the
   reason cruxGrade() exists. */
function gradeLabelRaw(r){return gradeSources(r)[0]||"";}
/* NOT shortGrade(gradeLabelRaw(r)) any more: that showed the first column with ANYTHING in it,
   and on 30 routes that column is an `alpine_grade` holding a bare NCCS roman numeral — a
   COMMITMENT grade, not a difficulty. Slesse's NE Buttress read "V" in this pill while the CRUX
   GRADE tile below it read "5.9 A2". See displayGrade() in lib/grade.js. */
function gradeLabel(r){return displayGrade(r);}
/* A grade the scale does not LIST still has a place on it. The lookup was an exact indexOf, so
   "5.10b/c", "5.12a/b", "V-easy" and "WI5-" (about 1 climb in 12 of a live crag's pool, 2026-11-19)
   came back -1 and were scored as a climb of unknown grade: never suggested ahead of a graded one.
   Such a grade now lands on the listed grade nearest its number (gradeNumFor, the one parser), and
   only when the text is written in this discipline's own system: an "AI3" is not a "Class 3". */
var _GV_NUMS={};
var _GV_RX={yds:/5\.\d/,v:/\bV\s*-?\s*(\d|B|easy)/i,wi:/\bWI\s*\d/i,m:/\bM\s*\d/i,aid:/\b[AC]\d/i,"class":/\bclass\s*\d/i};
//
// SECTION: GRADE MATH AND CLIMB SUGGESTIONS.
// Places a grade on its discipline's ladder, then builds a profile from what a climber has logged
// (recent climbs count more) and uses it to rank "more like this" climbs for the suggestion rows.
//
function _gradeIdx(gl,g,d){var i=gl.indexOf(g);if(i>=0)return i;var rx=_GV_RX[gradeSystemForDiscipline(d)||"yds"];if(!g||!rx||!rx.test(g))return -1;var n=gradeNumFor(g,d);if(n==null)return -1;var nums=_GV_NUMS[d]||(_GV_NUMS[d]=gl.map(function(x){return rx.test(x)?gradeNumFor(x,d):null;}));var best=-1,bd=Infinity;for(var k=0;k<nums.length;k++){if(nums[k]==null)continue;var dd=Math.abs(nums[k]-n);if(dd<bd){bd=dd;best=k;}}return bd<=1?best:-1;}
function routeGradeVal(r){var d=catOf(r);var gl=ADDR_GRADES[d]||ADDR_YDS;var i=_gradeIdx(gl,splitProtection(gradeLabel(r)).grade,d);return i<0?-1:i/gl.length;}
function suggGainFt(r){return r.gainFt!=null?r.gainFt:(r.gain_ft!=null?r.gain_ft:null);}
/* One climber's grade/gain centre for ONE discipline. Split out because three callers now
   accumulate the same shape from different evidence: completed logs, and climbs merely
   opened (lib/recent.js). */
/* `w` is how much this climb counts (1 when not given: a page view has no age worth weighing). */
function _suggAccum(byDisc,r,w){if(!r)return;var d=catOf(r);if(!d)return;if(w==null)w=1;var b=byDisc[d]||(byDisc[d]={n:0,wn:0,gSum:0,gN:0,aSum:0,aN:0});b.n++;b.wn+=w;var gv=routeGradeVal(r);if(gv>=0){b.gSum+=gv*w;b.gN+=w;}var af=suggGainFt(r);if(af){b.aSum+=af*w;b.aN+=w;}}
/* WHAT YOU CLIMB NOW OUTWEIGHS WHAT YOU CLIMBED THEN (2026-11-23). The centre was the plain mean of
   every completed log, so a 5.6 from six years ago pulled a 5.11 climber's suggestions down as hard
   as last month's climb pulled them up. A log's weight now halves every two years (this year 1, two
   years back 0.5, four 0.25), never below 0.15 so an old logbook still counts for something. A log
   with no readable date is treated as two years old. The same weight orders the disciplines, so the
   one you have been climbing lately leads. */
var SUGGEST_HALF_LIFE_YEARS=2;
function suggestLogWeight(date,now){var t=date?new Date(date).getTime():NaN;if(!isFinite(t))return 0.5;var yrs=Math.max(0,((now==null?Date.now():now)-t)/31557600000);return Math.max(0.15,Math.pow(0.5,yrs/SUGGEST_HALF_LIFE_YEARS));}
function _suggShape(d,b,src){return {disc:d,src:src,n:b.n,gradeVal:b.gN?b.gSum/b.gN:null,avgGainFt:b.aN?b.aSum/b.aN:null};}
/* Returns EVERY logged discipline, not just the busiest one.
   It used to end `…sort(by count)[0]` and throw the rest away, so a climber who logs 6 sport
   and 5 alpine got sport-only suggestions and the alpine half of their logbook was invisible
   — and a couple of new logs could flip the whole feed. Worse, the DB reader filtered at the
   QUERY (`useSubtreeRoutes({disc})`), so the other disciplines were never even fetched and no
   amount of client-side ranking could have recovered them.
   `disc`/`gradeVal`/`avgGainFt` still describe the top discipline so existing readers are
   unaffected; `discs` is the new, complete answer. */
function suggestionProfile(logs,routeById,now){
  var byDisc={};
  (logs||[]).forEach(function(l){if(!routeCompleted(l.routeId,logs))return;_suggAccum(byDisc,routeById(l.routeId),suggestLogWeight(l.date,now));});
  var order=Object.keys(byDisc).sort(function(x,y){return byDisc[y].wn-byDisc[x].wn||byDisc[y].n-byDisc[x].n;});
  if(!order.length)return null;
  var discs=order.map(function(d){return _suggShape(d,byDisc[d],"logged");});
  return {disc:discs[0].disc,gradeVal:discs[0].gradeVal,avgGainFt:discs[0].avgGainFt,discs:discs};
}
/* Three, because each slot costs a `useSubtreeRoutes` RPC on the DB path and the panel is one
   section of an area page. Raising this raises the query count on every area page. */
var SUGGEST_DISC_MAX=3;
/* The discipline slots to actually render: logged disciplines first, then any discipline the
   climber has only been BROWSING (lib/recent.js), which is what lets a feed react to what
   someone is researching before they have logged any of it.
   A discipline that is both logged and browsed keeps its `logged` slot and is never repeated
   — the two rows make different claims ("you've been climbing X" vs "you've been looking at
   X") and only one of them is true of a climb you have actually done. Logged always outranks
   browsed: a completed climb is a far stronger statement than a page view. */
/* `stated` is the THIRD source: the grades on the climber's own profile ({sport,trad,bouldering,alpine,ice,mixed}).
   A new account has an empty logbook, so until this was read the only personal rows a real new
   climber could get were from page views, and the experience they typed in at sign-up ranked nothing.
   A stated grade earns a slot only for a discipline with NO logged climbs (what you have climbed
   outranks what you said you climb), and it sits ahead of browsing: it is the climber's own
   statement, a page view is a guess. A browsed discipline that is also stated is the stated slot. */
/* `here` (2026-11-23): the disciplines this AREA has, or null when not known. With six stated grades and
   three slots, an ice climber who also gave sport, trad and boulder grades never reached their ice row,
   on an ice crag included. A slot for a discipline the area has no climb of is dropped BEFORE the cap, so
   the three slots go to rows that can list something. Alpine also matches mountaineering and scrambling:
   catOf files their 5th-class climbs as alpine. */
function _suggHere(d,here){if(!here)return true;if(here.indexOf(d)>=0)return true;return d==="alpine"&&(here.indexOf("mountaineering")>=0||here.indexOf("scrambling")>=0);}
/* The stated grade for one discipline as a place on that discipline's scale, or null. */
function _suggStatedVal(stated,d){var g=stated&&stated[d];if(typeof g!=="string"||!g||g==="N/A")return null;var gl=ADDR_GRADES[d];if(!gl)return null;var i=_gradeIdx(gl,splitProtection(g).grade,d);return i<0?null:i/gl.length;}
function suggestDiscSlots(profile,viewedRoutes,max,stated,here){
  var lim=max||SUGGEST_DISC_MAX;
  /* A LOGGED DISCIPLINE WITH NO READABLE GRADE BORROWS THE PROFILE'S (real-account test on the live site,
     2026-11-23). A climber whose one alpine log is Mount Baker's North Ridge, graded on the ice scale, has
     an alpine slot with no centre; with nothing to measure from, the ranking kept every alpine climb and
     offered 5.10d and 5.11- to a profile that says Alpine 5.6. The slot stays "logged" (they have climbed
     alpine); only its centre comes from what they stated. With neither, there is still no centre. */
  var logged=((profile&&profile.discs)||[]).map(function(s){if(s.gradeVal!=null)return s;var gv=_suggStatedVal(stated,s.disc);return gv==null?s:Object.assign({},s,{gradeVal:gv});});
  var seen={};logged.forEach(function(s){seen[s.disc]=1;});
  var said=[];
  ["sport","trad","bouldering","alpine","ice","mixed"].forEach(function(d){if(seen[d])return;var gv=_suggStatedVal(stated,d);if(gv==null)return;seen[d]=1;said.push({disc:d,src:"stated",n:0,gradeVal:gv,avgGainFt:null});});
  var byDisc={};
  (viewedRoutes||[]).forEach(function(r){_suggAccum(byDisc,r);});
  var viewed=Object.keys(byDisc).filter(function(d){return !seen[d];}).sort(function(x,y){return byDisc[y].n-byDisc[x].n;}).map(function(d){return _suggShape(d,byDisc[d],"viewed");});
  return logged.concat(said,viewed).filter(function(s){return _suggHere(s.disc,here);}).slice(0,lim);
}
/* HOW FAR FROM THE CLIMBER'S OWN GRADE A SUGGESTION MAY SIT. The ranking used to sort by grade
   distance and take the first five WHATEVER the distance, so at a crag whose easiest sport climb is
   5.12 a 5.8 climber was handed five 5.12s under "Because you've been climbing Sport". Now a climb
   is suggested only inside this window around the centre of what they have climbed: about a number
   grade below it and a little less above (on YDS, 5.10a reads 5.8 to 5.10+), never fewer than two
   steps of the scale either way so the short scales (WI, M, Class) keep a neighbour. Fractions of
   the scale's length, the unit routeGradeVal already speaks. */
var SUGGEST_UP=0.09,SUGGEST_DOWN=0.11;
function suggestWindow(d){var n=(ADDR_GRADES[d]||ADDR_YDS).length;return {up:Math.max(2,Math.round(SUGGEST_UP*n))/n,down:Math.max(2,Math.round(SUGGEST_DOWN*n))/n};}
/* THE POOL ONE SLOT IS RANKED FROM, as a routes_in_subtree filter. The pool was the area's first
   120 climbs BY NAME, shared by every slot: in a region of 8,000 climbs the "personal" rows were
   picked from names sorting before "Ai". Each slot now asks for its own discipline, inside its own
   grade window where the scale is one the database can range over, best-rated first. The bounds
   are the window's outer steps (rankSimilarRoutes makes the exact cut), so nothing in the window
   is missing from the pool. Alpine takes no grade range: its climbs are graded on three systems. */
var _SLOT_SYS={sport:"yds",trad:"yds",toprope:"yds",bouldering:"v",ice:"wi",mixed:"m"};
/* MEASURED NON-FINDING (2026-11-23): catOf files a trad climb on a peak as alpine, so in principle the
   alpine pool misses a peak's trad lines. In the catalog it is 4 routes of the 1,110 filed on the 535
   busiest peaks of six states: peak climbs are already stored as alpine. Not worth a second pool shape. */
function suggestSlotQuery(slot){
  var d=slot.disc,q={disc:d==="alpine"?"alpine,mountaineering,scrambling":d,sortBy:"stars_desc",pageSize:60};
  var sys=_SLOT_SYS[d];
  if(sys&&slot.gradeVal!=null){var gl=ADDR_GRADES[d]||ADDR_YDS,w=suggestWindow(d),n=gl.length;/* min and max over EVERY listed grade in the window, not its two ends: the lists are not in number order (5.10d is 10.9, the 5.10+ after it 10.75), and reading the ends left 5.10d out of a 5.10a climber's pool (check:suggestion-discs caught it). */var lo=null,hi=null;for(var k=Math.max(0,Math.floor((slot.gradeVal-w.down)*n+1e-6));k<=Math.min(n-1,Math.ceil((slot.gradeVal+w.up)*n-1e-6));k++){var gn=gradeNumFor(gl[k],d);if(gn==null)continue;if(lo==null||gn<lo)lo=gn;if(hi==null||gn>hi)hi=gn;}if(lo!=null&&hi!=null){q.gradeSys=sys;q.minGrade=lo;q.maxGrade=hi;}}
  return q;
}
/* A climb known to be GOOD outranks a no-name at the same distance: an area classic or a 3.5-star
   climb is worth about two and a half steps of grade, a 2.5-star one about one. Inside the window
   only: quality never pulls in a climb the window left out. */
function _suggQuality(r){var st=r.stars||0;return r.classic||st>=3.5?0.03:st>=2.5?0.015:0;}
/* A CLIMB WHERE A FALL IS LIKELY TO KILL IS NOT A SUGGESTION (owner, 2026-11-23, after a 5.7 trad
   climber was offered "The Asterisk 5.7 X"). X and R/X are left out of every ranked row, however
   near the grade and however classic; an R (serious, not usually fatal) stays but gives up what a
   classic gains, so it never leads on quality alone. The rating is read off the displayed grade, the
   one place it is stored. The climber can still find the climb: this is what we put in front of them. */
function suggestProt(r){return splitProtection(gradeLabel(r)).prot||"";}
function suggestTooBold(r){return /X/.test(suggestProt(r));}
function rankSimilarRoutes(candidates,profile,opts){if(!profile)return [];var limit=(opts&&opts.limit)||5;var w=suggestWindow(profile.disc);return candidates.filter(function(r){return catOf(r)===profile.disc&&!suggestTooBold(r);}).map(function(r){var gv=routeGradeVal(r);var known=profile.gradeVal!=null&&gv>=0;var delta=known?gv-profile.gradeVal:0;var gd=known?Math.abs(delta):0.5;var af=suggGainFt(r);var ad=(profile.avgGainFt!=null&&af)?Math.min(1,Math.abs(af-profile.avgGainFt)/Math.max(profile.avgGainFt,500)):0.5;/* A climb whose grade is not on this scale (an AI3 couloir, to a climber whose alpine logs are 5.6 rock) is not "near your grade": with a centre to measure from, it is left out, not kept as filler. */return {r:r,out:profile.gradeVal!=null&&(gv<0||delta>w.up+1e-9||delta<-w.down-1e-9),score:gd*0.65+ad*0.35-_suggQuality(r)+(suggestProt(r)==="R"?0.03:0)};}).filter(function(x){return !x.out;}).sort(function(x,y){return x.score-y.score;}).slice(0,limit).map(function(x){return x.r;});}


//
// SECTION: TRIP KINDS, VOUCHES, SKILLS AND TRIP-REPORT TAGS.
// The per-discipline trip defaults, the wording for vouches and skill levels, and the condition and
// hazard tag lists a trip report can carry.
//
const TRIP={
 bouldering:{tier:"Session",accent:"#d9b38c",modules:["meet"],why:"Short problems, no rope — spotters and crash pads. Just get everyone there."},
 sport:{tier:"Roped climb",accent:"#39d353",modules:["meet"],why:"Pre-bolted and roped. The trust that matters here is the belay, not a gear list."},
 trad:{tier:"Roped climb",accent:"#2f81f7",modules:["rack","meet"],why:"You place your own protection — belay trust, plus agreeing who carries the rack."},
 scrambling:{tier:"Day trip",accent:"#d29922",modules:["weather","meet"],why:"Mostly hands-on, unroped terrain. Watch exposure and check the weather."},
 hiking:{tier:"Day trip",accent:"#3fb950",modules:["weather","meet"],why:"A day on the trail — mind the forecast."},
 alpine:{tier:"Backcountry",accent:"#56d4dd",modules:["align","gear","weather","avalanche","float","meet"],why:"Long, committing terrain with real objective hazards — the full safety stack lives here."},
 mountaineering:{tier:"Backcountry",accent:"#39d353",modules:["align","gear","weather","avalanche","float","meet"],why:"Glaciers, altitude, avalanche terrain. Be self-sufficient and expect SAR delays — full stack."}
};
function tripOf(r){return TRIP[catOf(r)]||TRIP.scrambling;}
/* Skills a VOUCH can endorse. Grouped by what a partner actually trusts you with, so the form reads as
   short lists rather than one ragged run of chips (where "Ice axe self-arrest" landed alone on a row).
   Belaying is a SKILL here, not a 1-5 rating: "how good was their belay" was a rating nobody could give
   about a partner who only followed, while "solid lead belayer" is a claim the voucher can stand behind.
   `rappel` is RETIRED, not deleted: vouches already posted carry it, and VouchCard must still name it. */
/** @type {Record<string, {label: string}>} — indexed by a vouched skill key in FullProfile.tsx (and VouchCard.tsx); typed here so the lookup needs no cast. */
const SKILLS={leadbelay:{label:"Lead belay"},trbelay:{label:"Top-rope belay"},spotting:{label:"Spotting (bouldering)"},sportlead:{label:"Sport lead"},tradlead:{label:"Trad lead"},icelead:{label:"Ice lead"},anchors:{label:"Building anchors"},cleaning:{label:"Cleaning & lowering"},rappelling:{label:"Rappelling"},transitions:{label:"Multi-pitch transitions"},selfarrest:{label:"Ice axe self-arrest"},glacier:{label:"Roped glacier travel"},crevasse:{label:"Crevasse rescue"},navigation:{label:"Navigation & route-finding"},beacon:{label:"Avalanche rescue"},altitude:{label:"Altitude awareness"},rappel:{label:"Rappel & anchor competence"},softcatch:{label:"Soft catches (dynamic belay)"},belayabove:{label:"Belaying a second from above"},multipitch:{label:"Multi-pitch leading"},mixed:{label:"Mixed climbing"},aid:{label:"Aid climbing"},knots:{label:"Knots & tie-in"},gear:{label:"Placing gear (cams & nuts)"},ropemgmt:{label:"Rope management"},crampons:{label:"Cramponing"},snowanchors:{label:"Snow anchors"},iceanchors:{label:"Ice screws & V-threads"},belayescape:{label:"Escaping the belay"},assistrescue:{label:"Assisted rescue (raising, lowering past a knot)"},avyterrain:{label:"Avalanche terrain judgment"},weather:{label:"Weather judgment"},bigwall:{label:"Big wall (hauling & jugging)"},simul:{label:"Simul-climbing"},ascending:{label:"Ascending a rope"},counterbalance:{label:"Assisted (counterbalance) rappel"},scrambling:{label:"Exposed scrambling (3rd–4th class)"},bivy:{label:"Bivy & winter camping"},crack:{label:"Crack climbing (jamming)"},offwidth:{label:"Offwidth & chimney"},slab:{label:"Slab & friction"},steep:{label:"Steep & overhanging"},loadtransfer:{label:"Tying off a loaded belay (Munter-mule)"},haul:{label:"Hauling systems (3:1, 6:1)"},tandemrap:{label:"Tandem rappel with an injured partner"},twoperson:{label:"Two-person crevasse rescue"},retreat:{label:"Retreating mid-route (leaving gear)"},stuckrope:{label:"Recovering a stuck rope"},shortrope:{label:"Short-roping & short-pitching"},ropeteam:{label:"Rope-team setup (spacing, knots, coils)"}};
/* 2026-10-21, "research online for more skills they are solid on": the groups below offered 17 skills, now 32; the
   additions are what the climbing courses and certifications actually ASSESS by watching someone do it --
   the AMGA Single Pitch Instructor exam (belay takeovers and escapes, assisted raises, lowering, belaying
   from the top), The Mountaineers' basic alpine checks (knots, crampons, snow anchors, self-arrest,
   rappels), the CWA's belay standards (soft, controlled lead catches) and AIARE (terrain choices). A skill
   only a course can certify (first aid, say) belongs in the profile's certifications, not here. Keys are new, so
   no posted vouch changes meaning; a key is never renamed or reused.
   2026-10-22, "audit certifications and skills": +10 (Technique: crack, offwidth, slab, steep -- the
   movement skills a partner watches you climb; big wall, simul-climbing, ascending a rope, counterbalance
   rappel, exposed scrambling, bivy), now 42. */
/* "Partner checks" was a skill until 2026-10-21; the owner removed it. A profile or vouch that saved it still carries it, so every reader drops it through liveSkills() rather than printing it as an "other" skill. */const RETIRED_SKILLS=new Set(["Partner checks","partnercheck"]);const liveSkills=a=>(Array.isArray(a)?a:[]).filter(s=>!RETIRED_SKILLS.has(s));
/* 2026-11-14, "audit safety and skills" -> owner: "do what you recommend". A profile STORES skill LABELS (profiles.skills,
   0181) while a vouch stores KEYS, so renaming a label used to orphan every profile that had saved the old spelling:
   it fell into "Other skills" and stopped matching anything. SKILL_ALIASES is the rename ledger -- a label may be
   renamed ONLY by adding its old spelling here -- and also folds the retired `rappel` key into `rappelling`.
   skillKeyOf() resolves a key, a current label or an alias (case-insensitive) to
   one live key, or null for a free-text skill; profileSkills() is what every PROFILE reader runs (liveSkills, then
   each known skill printed under its CURRENT label, duplicates dropped). Vouches keep liveSkills: they stay keys. */
const SKILL_ALIASES={rappel:"rappelling","rappel & anchor competence":"rappelling"};
const _skillByLower=(()=>{let m=null;return ()=>{if(m)return m;m=new Map();Object.keys(SKILLS).forEach(k=>{m.set(k.toLowerCase(),k);m.set(SKILLS[k].label.toLowerCase(),k);});Object.keys(SKILL_ALIASES).forEach(a=>m.set(a,SKILL_ALIASES[a]));return m;};})();
/** @param {unknown} s @returns {string|null} */
const skillKeyOf=s=>{if(typeof s!=="string")return null;const k=_skillByLower().get(s.trim().toLowerCase());return k?(SKILL_ALIASES[k]||k):null;};
/** @param {unknown} a @returns {string[]} */
const profileSkills=a=>{const seen=new Set(),out=[];liveSkills(a).forEach(s=>{const k=skillKeyOf(s);const v=k?SKILLS[k].label:s;if(typeof v==="string"&&!seen.has(v)){seen.add(v);out.push(v);}});return out;};
/* The 2026-11-14 additions (+8, now 50) are the steps the AMGA Multi-Pitch Instructor / Rock Rescue drill and the
   AAI / ACC crevasse-rescue courses assess one by one, which "Assisted rescue" and "Crevasse rescue" had lumped
   together: tie off and transfer a load, unassisted haul systems, tandem rappel, stuck-rope recovery, mid-route retreat,
   short-roping, rope-team setup, and the two-person crevasse rescue the ACC calls the riskiest glacier team. */
const SKILL_GROUPS=[{label:"Belaying & spotting",keys:["leadbelay","trbelay","softcatch","belayabove","spotting"]},{label:"Leading",keys:["sportlead","tradlead","multipitch","icelead","mixed","aid"]},{label:"Technique",keys:["crack","offwidth","slab","steep"]},{label:"Ropework & gear",keys:["knots","gear","anchors","cleaning","rappelling","transitions","ropemgmt","simul","shortrope","bigwall"]},{label:"Snow, ice & glacier",keys:["selfarrest","crampons","snowanchors","iceanchors","glacier","ropeteam"]},{label:"Retreat",keys:["retreat","stuckrope"]},{label:"Rescue",keys:["belayescape","loadtransfer","assistrescue","haul","ascending","counterbalance","tandemrap","crevasse","twoperson"]},{label:"Backcountry",keys:["navigation","scrambling","avyterrain","beacon","weather","altitude","bivy"]}];
/* Certifications a climber can pick from while typing (EditProfileScreen). Free text still adds anything
   else: this is a catalogue to find the exact name, not a gate. Grouped the way the issuing bodies are --
   wilderness medicine (NOLS / SOLO / WMA / Red Cross / National Ski Patrol), avalanche (AIARE and the
   A3-recognised Level 1/2 + Rescue track, Avalanche Canada AST), climbing instruction (AMGA, PCGI, PCIA,
   ACMG, UK Mountain Training), guiding (AMGA, ACMG, IFMGA), rescue, gym and competition (USA Climbing),
   and the club courses with a named badge (The Mountaineers). Names are the issuers' own spellings. */
const CERT_GROUPS=[{label:"Wilderness medicine",items:["Wilderness First Aid (WFA)","Wilderness Advanced First Aid (WAFA)","Wilderness First Responder (WFR)","Wilderness EMT (WEMT)","Wilderness and Remote First Aid (Red Cross)","Mountaineering Oriented First Aid (MOFA)","Outdoor Emergency Care (OEC)","EMT","Paramedic","CPR / AED","Basic Life Support (BLS)"]},{label:"Avalanche",items:["AIARE 1","AIARE Avalanche Rescue","AIARE 2","AIARE Pro 1","AIARE Pro 2","Avalanche Level 1","Avalanche Level 2","Avalanche Rescue","Pro 1 Avalanche","Pro 2 Avalanche","Avalanche Canada AST 1","Avalanche Canada AST 2"]},{label:"Climbing instruction",items:["AMGA Climbing Wall Instructor (CWI)","AMGA Single Pitch Instructor (SPI)","PCGI Top Rope Guide (TRG)","PCGI Single Pitch Guide (SPG)","PCGI Lead Guide","PCGI Multi-Pitch Guide","PCIA Top Rope Climbing Instructor","PCIA Top Managed Climbing Instructor","PCIA Single Pitch Climbing Instructor","ACMG Climbing Gym Instructor","ACMG Top Rope Climbing Instructor","Mountain Training Climbing Wall Instructor","Mountain Training Rock Climbing Instructor","Mountain Training Mountain Leader","Mountain Training Winter Mountain Leader","Mountaineering and Climbing Instructor (MCI)"]},{label:"Mountain guiding",items:["AMGA Apprentice Rock Guide","AMGA Rock Guide","AMGA Apprentice Alpine Guide","AMGA Alpine Guide","AMGA Apprentice Ski Guide","AMGA Ski Guide","IFMGA Mountain Guide","ACMG Rock Guide","ACMG Alpine Guide","ACMG Ski Guide"]},{label:"Rescue",items:["Technical Rope Rescue – Operations","Technical Rope Rescue – Technician","Search and Rescue (SAR) team member","Swiftwater Rescue Technician","Wilderness Search and Rescue (SARTECH)"]},{label:"Gym & competition",items:["Top-rope belay check (gym)","Lead belay check (gym)","USA Climbing Routesetter Level 1","USA Climbing Routesetter Level 2","USA Climbing Coach Level 1","USA Climbing Coach Level 2"]},{label:"Clubs & courses",items:["Mountaineers Basic Alpine Climbing","Mountaineers Intermediate Alpine Climbing","Mountaineers Basic Glacier Travel","Mountaineers Winter Mountaineering & Advanced Crevasse Rescue","Leave No Trace Trainer","Leave No Trace Master Educator"]}];
/* Catalogue entries matching what is typed: every word of the query appears in the name, case-insensitive. */
function certMatches(q,have){var w=String(q||"").toLowerCase().split(/\s+/).filter(Boolean);if(!w.length)return [];var hv=new Set((have||[]).map(function(x){return String(x).toLowerCase();}));var out=[];CERT_GROUPS.forEach(function(g){g.items.forEach(function(it){var l=it.toLowerCase();if(!hv.has(l)&&w.every(function(t){return l.indexOf(t)>=0;}))out.push(it);});});return out;}
/* A climber's PROFILE grades (0237). Sport, trad and boulder keep their own columns; ice, mixed and aid
   have none, so their grade lives in `climb_grades` beside the LEAD/FOLLOW role for every roped
   discipline -- which is what a partner most needs to know, and what Mountain Project's partner finder
   asks. The ladders are what the editor's pickers offer, so a profile grade is a value, never prose.
   LEAD vs FOLLOW (competitor review batch C, item 20, owner 2026-11-05): a roped discipline's `grade` is
   the grade the climber LEADS (role "lead"), or the grade they FOLLOW when they only follow (role
   "follow"); a leader may also state the harder grade they will follow in `climb_grades[k].follow`.
   Nothing older changes meaning: a row with no `follow` reads exactly as it did. */
const _yds=["5.6","5.7","5.8","5.9"].concat([].concat.apply([],[10,11,12,13,14,15].map(function(n){return ["a","b","c","d"].map(function(l){return "5."+n+l;});})));
const PROFILE_GRADES=[{k:"sport",label:"Sport",col:"sportGrade",ladder:_yds,roped:true},{k:"trad",label:"Trad",col:"tradGrade",ladder:_yds,roped:true},{k:"boulder",label:"Boulder",col:"boulderGrade",ladder:["VB"].concat(Array.from({length:18},function(_,i){return "V"+i;})),roped:false},/* ALPINE (owner, 2026-11-23: "do the profile grade"): the hardest alpine ROCK grade climbed, 5.0 up. NO Class 3 or Class 4 on this ladder: Find partners compares lead grades as numbers (gradeNumFrom), where "Class 4" is 4 and "5.3" is 3, so a class on the ladder would rank above the 5th-class grades that are harder than it. No column: it lives in climb_grades.alpine like ice, mixed and aid, so nothing in the database changed. Asked only of a climber who lists Alpine. */{k:"alpine",label:"Alpine",ladder:["5.0","5.1","5.2","5.3","5.4","5.5"].concat(_yds),roped:true},{k:"ice",label:"Ice",ladder:["WI1","WI2","WI3","WI4","WI5","WI6","WI7"],roped:true},{k:"mixed",label:"Mixed",ladder:Array.from({length:14},function(_,i){return "M"+(i+1);}),roped:true},{k:"aid",label:"Aid",ladder:["C0","C1","C2","C3","C4","A0","A1","A2","A3","A4","A5"],roped:true}];
/* {label, grade, role, follow} for every discipline the climber has a grade or a role for, in ladder order. `follow` is the harder grade a LEADER will follow (empty for a follow-only climber, whose `grade` already is what they follow). */
function profileGradeRows(c){var cg=(c&&c.climbGrades)||{};return PROFILE_GRADES.map(function(g){var x=cg[g.k]||{};var grade=g.col?c&&c[g.col]:(x.grade||(c&&c[g.k+"Grade"]));if(grade==="N/A"||grade==="-")grade="";var follow=g.roped&&x.role!=="follow"&&x.follow&&x.follow!=="N/A"&&x.follow!=="-"?x.follow:"";return {k:g.k,label:g.label,grade:grade||"",role:g.roped?(x.role||""):"",follow:follow};}).filter(function(r){return r.grade||r.role||r.follow;});}
/* [discipline id, grade] for every profile grade, keyed the way DiscBadge and `disciplines` spell it (boulder -> bouldering), so a partner row shows an ice or mixed grade beside the sport one. */
function profileDiscGrades(c){return profileGradeRows(c).filter(function(g){return g.grade;}).map(function(g){return [g.k==="boulder"?"bouldering":g.k,g.grade];});}
/* A profile grade in words, each grade NAMED by its role (owner 2026-11-25: "leads · follows 5.10d" under a bare 5.10b left the lead grade unlabelled): "leads 5.10b, follows 5.11b", "follows 5.9, doesn’t lead", or the bare grade when no role is stated (a boulder grade, an older row). What ProfileGradeGrid speaks and the profile editor's summary prints. */
function gradeRoleText(g){if(!g)return "";if(g.role==="follow")return g.grade?"follows "+g.grade+", doesn’t lead":"follows";var a=g.grade?(g.role==="lead"||g.follow?"leads "+g.grade:g.grade):"";var b=g.follow?"follows "+g.follow:"";return [a,b].filter(Boolean).join(", ")||(g.role==="lead"?"leads":"");}
/* Belay devices a profile can list. `atc` and `grigri` are the keys the seed profiles already carry. */
const BELAY_DEVICES=[["atc","Tube (ATC)"],["grigri","GriGri"],["assisted","Assisted tube (Mega Jul, Smart)"],["guide","Guide mode (Reverso, ATC Guide)"],["munter","Munter hitch"]];
const BELAY_LEVELS=["Learning","Proficient","Expert"];
function belayLabel(k){var d=BELAY_DEVICES.find(function(x){return x[0]===k;});return d?d[1]:String(k).toUpperCase();}
/* A certification's expiry, stored as a DATE in `cert_expiry` (0237). Older certifications carry it
   welded into their text ("WFR · exp 6/27"); those have no date here and render as typed. */
function certExpiryInfo(iso){if(!iso||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return null;var d=new Date(iso+"T12:00:00");if(isNaN(d))return null;var expired=d<new Date();var m=d.toLocaleDateString(DLOCALE||undefined,{month:"short",year:"numeric"});return {expired:expired,label:(expired?"expired ":"expires ")+m};}
/* The 1-5 categories a vouch rates, in display order. ONE table for the form, the card and the profile
   summary, which kept three copies that had already drifted ("Gear prep" vs "Gear Prep"). Every one is
   OPTIONAL: a rating nobody gave is ABSENT from v.ratings, never a 0 and never a default 5. Retired
   keys are listed in VOUCH_RATINGS_RETIRED below so readers still label them. */
const VOUCH_RATINGS=[{k:"safety",label:"Safety & judgment",hint:"Checks, decisions, reading the conditions"},{k:"communication",label:"Communication",hint:"Clear calls, talks through the plan"},{k:"reliability",label:"Reliability",hint:"On time, did what they said they would"},{k:"preparation",label:"Preparation",hint:"Gear, food, water and beta sorted"},{k:"fitness",label:"Fitness & pace",hint:"Kept a pace that suited the objective"},{k:"teamwork",label:"Teamwork",hint:"Shared the load, steady under stress"}];
/* RETIRED categories keep their own key AND their own label, so an old vouch still says what its voucher was asked:
   "Punctuality" was not "Reliability", and "Gear prep" was not "Preparation". */
const VOUCH_RATINGS_RETIRED=[{k:"punctuality",label:"Punctuality"},{k:"gear",label:"Gear prep"},{k:"belay",label:"Belay"}];
/** @type {Record<string, string>} — built by reduce into {}, which infers no index; typed here so VouchCard.tsx can index it by key. */
const VOUCH_RATING_LABEL=VOUCH_RATINGS.concat(VOUCH_RATINGS_RETIRED).reduce(function(o,r){o[r.k]=r.label;return o;},{});
const VOUCH_RATING_ORDER=VOUCH_RATINGS.concat(VOUCH_RATINGS_RETIRED).map(function(r){return r.k;});
/* The ratings a vouch actually GAVE, in display order: only 1-5 values count, so an unrated category can
   never average in as a zero. null when it rated nothing -- the caller must not print a score for it. */
const vouchRatingRank=k=>{const i=VOUCH_RATING_ORDER.indexOf(k);return i<0?99:i;};
/** @returns {[string, number][]} — [rating key, 1–5], in display order; typed here so VouchCard.tsx reads pairs, not a loose array. */
const vouchRated=v=>{const r=(v&&v.ratings)||{};return Object.keys(r).filter(k=>Number(r[k])>=1&&Number(r[k])<=5).sort((a,b)=>vouchRatingRank(a)-vouchRatingRank(b)).map(k=>[k,Number(r[k])]);};
const vouchAvg=v=>{const xs=vouchRated(v);return xs.length?xs.reduce((s,x)=>s+x[1],0)/xs.length:null;};
/* VOUCH SORT (owner note 2026-11-25: "should you be able to sort the vouches they received?"). The four orders
   Airbnb gives a listing's reviews: Newest (the default), Oldest, Highest rated, Lowest rated. A vouch that rated
   nothing (an endorsement with no stars) has no place on a rating scale, so both rating sorts put it after the
   rated ones, newest first; ties fall back to newest, then to the order the list arrived in. Dates are YYYY-MM-DD. */
/** @template {{date?: string|null}} T @param {T[]} list @param {string} key @returns {T[]} */
const sortVouches=(list,key)=>{const d=v=>v.date||"";return (list||[]).map((v,i)=>({v,i})).sort((a,b)=>{const byNew=d(b.v).localeCompare(d(a.v))||a.i-b.i;if(key==="old")return d(a.v).localeCompare(d(b.v))||a.i-b.i;if(key!=="high"&&key!=="low")return byNew;const ra=vouchAvg(a.v),rb=vouchAvg(b.v);if(ra==null||rb==null)return ra==null&&rb==null?byNew:ra==null?1:-1;return (key==="high"?rb-ra:ra-rb)||byNew;}).map(x=>x.v);};
const TICKTYPES={roped:["Onsight","Flash","Redpoint","Pinkpoint","Lead","Follow","Top-rope","Hung","Fell","Attempt"],boulder:["Flash","Send","Repeat","Project"],walk:["Summit","Attempt","Turned around"]};
/* HOW YOU CLIMBED IT, for a past climb added by hand to the résumé, per discipline. It used to be one list for every discipline, so a scramble offered Lead and Top rope. Mountain Project's own tick styles (Lead / Onsight / Flash / Redpoint / Follow / TR / Solo on routes, Send / Flash on boulders) plus "Swapped leads", which is how a guide résumé (AMGA) records a shared lead. Completions only: a résumé lists climbs done, not attempts. Mountaineering is a walk-up or a glacier slog (the owner's rule, and catOf's), so like scrambling it offers no Lead or Follow, as the logbook's walk ticks do not. The first entry is the default. */
/** @type {Record<string, string[]>} — indexed by the discipline a climber picks in Resume.tsx's add-a-climb form; typed here so the lookup needs no cast. */
const RESUME_STYLES={sport:["Lead","Onsight","Flash","Redpoint","Pinkpoint","Follow","Top-rope"],trad:["Lead","Onsight","Flash","Redpoint","Pinkpoint","Follow","Top-rope","Solo"],bouldering:["Send","Flash"],alpine:["Lead","Swapped leads","Follow","Summit","Solo"],mountaineering:["Summit","Completed","Solo"],ice:["Lead","Swapped leads","Follow","Top-rope","Solo"],scrambling:["Summit","Completed","Solo"]};
const NONCOMPLETION_TICKS=["Attempt","Turned around","Fell","Hung"];
const OUTCOME_REASONS=["Conditions","Route-finding","Weather","Ran out of time","Fitness","Gear/equipment","Partner turned back","Other"];
function tickTypesFor(r){const c=catOf(r);if(c==="bouldering")return TICKTYPES.boulder;/* Each roped discipline offers only the words it can use. Alpine, ice and mixed may top out a peak, so Summit leads, and they take the style and fall words a rope team uses there. Onsight, Flash, Redpoint and Pinkpoint (a redpoint on gear or draws placed beforehand; theCrag audit, owner 2026-12-09) describe a pre-inspected crag climb, so they are not offered on alpine, ice, mixed, top rope or aid. Top rope has no lead or follow to record. Aid has no onsight or flash. */if(c==="alpine")return ["Summit","Turned around","Lead","Follow","Hung","Fell"];if(c==="ice"||c==="mixed")return ["Summit","Turned around","Lead","Follow","Top-rope","Hung","Fell"];if(c==="toprope")return ["Top-rope","Hung","Attempt"];if(c==="aid")return ["Lead","Follow","Top-rope","Hung","Fell","Attempt"];if(c==="sport"||c==="trad")return TICKTYPES.roped;return TICKTYPES.walk;}
/* A SUMMIT IS ITS OWN FLAG (0373). The style a climber used (Lead, Follow, Top-rope, Hung, Fell) and whether they reached the top are two facts. summitedLog() reads either one, so a Lead that topped out counts as a summit wherever a Summit tick did. */
const SUMMIT_STYLES=["Lead","Follow","Top-rope","Hung","Fell"];function summitedLog(l){return !!l&&(l.tickType==="Summit"||l.summited===true);}
const CONDITION_SETS={
rock:[{group:"Rock surface",tags:["Dry","Damp","Wet","Seeping","Greasy/humid"]},{group:"Rock quality",tags:["Solid","Some loose rock","Chossy/loose","Polished","Lichen/dirty"]},{group:"Sun & temps",tags:["Sunny/baking","Shady/cool","Perfect temps","Too cold","Too hot"]},{group:"Anchors & gear",tags:["Bolts/anchors good","Worn bolts","Missing hardware","Bring extra gear"]},{group:"Approach & access",tags:["Approach dry","Approach muddy","Approach snowy","Long approach"]},{group:"General",tags:["Quiet","Crowded","Buggy","Windy"]},{group:"Hazards",hazard:true,tags:["Rockfall observed","Loose blocks","Lightning/storms","Wasps/bees","Raptor closure"]}],
bouldering:[{group:"Rock surface",tags:["Dry","Damp","Humid/greasy","Perfect friction"]},{group:"Landing",tags:["Good landing","Uneven landing","Wet ground"]},{group:"Sun & temps",tags:["Sunny","Shady","Cold/crispy","Too warm"]},{group:"Approach & access",tags:["Approach dry","Approach muddy","Approach snowy"]},{group:"General",tags:["Quiet","Crowded","Buggy"]},{group:"Hazards",hazard:true,tags:["Bad landing zone","Wasps/bees","Rockfall observed"]}],
ice:[{group:"Formation",tags:["Fat/fully formed","Thin","Forming","Not in"]},{group:"Ice quality",tags:["Plastic/good","Brittle","Chandeliered","Dinner-plating","Hooked out","Aerated"]},{group:"Protection & structure",tags:["Takes screws well","Thin/unprotectable","Touching down","Free-standing pillar","Detached/dangerous"]},{group:"Bonding & water",tags:["Well-bonded","Detached/hollow","Delaminating","Dry","Running water/wet"]},{group:"Sun & temps",tags:["In the shade","Sun-affected","Good freeze","Warming/melting"]},{group:"Approach & access",tags:["Approach dry","Approach snowy","Skis/snowshoes useful","Avalanche-prone approach"]},{group:"Anchors",tags:["V-threads in place","Fixed anchors good","Anchors need backing up"]},{group:"Hazards",hazard:true,tags:["Icefall / falling ice","Avalanche above","Rockfall observed","Parties above"]}],
mixed:[{group:"Ice",tags:["Ice formed","Thin ice","Verglas","No ice"]},{group:"Rock",tags:["Dry rock","Snowed-up","Loose rock","Good hooks","Blown-out hooks"]},{group:"Protection",tags:["Good pro","Thin/runout","Mixed gear needed"]},{group:"Sun & temps",tags:["Good freeze","Warming","Shady","Sunny"]},{group:"Approach & access",tags:["Approach dry","Approach snowy","Avalanche-prone approach"]},{group:"Anchors",tags:["Fixed anchors good","Anchors need backing up","Anchor missing — bring gear"]},{group:"Hazards",hazard:true,tags:["Icefall / falling ice","Rockfall observed","Avalanche above","Parties above"]}],
aid:[{group:"Rock & placements",tags:["Solid placements","Expanding flakes","Loose rock","Hooking"]},{group:"Fixed gear",tags:["Fixed gear good","Manky fixed gear","Missing gear","Bolts spinning"]},{group:"Conditions",tags:["Dry","Wet/seeping","Hot/exposed","Shady"]},{group:"Approach & access",tags:["Approach dry","Approach snowy","Long approach"]},{group:"Hazards",hazard:true,tags:["Rockfall observed","Loose blocks"]}],
alpine:[{group:"Snow surface",tags:["Powder","Firm/névé","Crust","Breakable crust","Wet/slushy","Isothermal","Corn","Bare/melted out"]},{group:"Snow cover",tags:["Good coverage","Thin","Melted out","Bare scree/talus"]},{group:"Avalanche danger",tags:["Avy: Low","Avy: Moderate","Avy: Considerable","Avy: High","Avy: Extreme"]},{group:"Glacier",tags:["Dry glacier","Snow-covered","Crevasses opening","Bergschrund bridged","Bergschrund open","Bergschrund impassable"]},{group:"Freeze",tags:["Good overnight freeze","No freeze (soft)","Refreezing"]},{group:"Visibility & route-finding",tags:["Clear/good visibility","Whiteout","Tracks in to follow","Wanded"]},{group:"Water",tags:["Running water available","Snowmelt only","Dry — carry water"]},{group:"Rappel anchors",tags:["Rap anchors good","Some need new tat","Anchor missing — bring gear"]},{group:"Approach & access",tags:["Trail broken/packed","Skis/snowshoes useful"]},{group:"Hazards",hazard:true,tags:["Avalanche above","Recent avalanche","Wind slab / cracking","Serac fall","Icefall / falling ice","Rockfall observed","Loose rock","Crevasse fall","Thin snow bridges","Cornice fall / large cornices","Moats forming","Loose scree","Lightning/storms"]}],
scrambling:[{group:"Rock & terrain",tags:["Dry","Wet rock","Loose scree","Loose talus","Solid"]},{group:"Snow",tags:["Snow-free","Patchy snow","Snow on route","Icy patches"]},{group:"Sun & temps",tags:["Sunny","Shady","Hot","Cold/windy"]},{group:"Water",tags:["Running water available","Snowmelt only","Dry — carry water"]},{group:"Route-finding",tags:["Well cairned / easy to follow","Route-finding tricky"]},{group:"Approach & access",tags:["Long approach","Trail snow-free","Trail snowy"]},{group:"Hazards",hazard:true,tags:["Rockfall observed","Loose rock","Avalanche above","Exposed/icy moves","Lightning/storms"]}],
hiking:[{group:"Trail",tags:["Dry","Muddy","Snow-covered","Icy","Washed out","Overgrown","Downed trees"]},{group:"Water crossings",tags:["Easy/dry","Moderate","High/dangerous"]},{group:"Snow",tags:["None","Patchy","Continuous","Postholing"]},{group:"Water",tags:["Running water available","Dry — carry water"]},{group:"Access",tags:["Long drive","Permit needed"]},{group:"General",tags:["Quiet","Crowded","Buggy","Windy"]},{group:"Hazards",hazard:true,tags:["High water","Lightning/storms","Snow/ice on route"]}]
};
const HAZARD_TAGS=new Set(["Wasps/bees","Raptor closure","Parties above","Wind slab / cracking","Thin snow bridges","Loose rock","Rockfall observed","Loose blocks","Lightning/storms","Bad landing zone","Icefall / falling ice","Avalanche above","Recent avalanche","Serac fall","Crevasse fall","Cornice fall / large cornices","Moats forming","Loose scree","High water","Snow/ice on route","Exposed/icy moves","Avy: Considerable","Avy: High","Avy: Extreme"]);
const HAZARD_KEYWORD_RE=/rock\s*fall|rocks?\s+(coming|falling|dropping)|loose\s+(rock|block|scree|hold)|aval(anche)?\b|\bavy\b|crevasse|serac|cornice|ice\s*fall|falling\s+ice|lightning|thunderstorm|high\s+water|flash\s+flood|rockslide|landslide|wind\s*slab|whumph/i;
/* The keyword net is for a climber's OWN typed terms. It also caught two of the app's own chips:
   "Avy: Low" and "Avy: Moderate" match \bavy\b, so a report of LOW danger was filed under
   "Recent hazard reports". A danger rating below Considerable is a reading, not a hazard. */
const NOT_HAZARD_TAGS=new Set(["Avy: Low","Avy: Moderate","Avalanche-prone approach"]);
const isHazardTag=t=>!NOT_HAZARD_TAGS.has(t)&&(HAZARD_TAGS.has(t)||HAZARD_KEYWORD_RE.test(t));
/* ROAD TO THE TRAILHEAD — its own section of the log form. The road used to be one or two chips
   inside each discipline's "Approach & access" group, and WHICH ones depended on the discipline:
   a crag could say open or closed but never gated, and only alpine could say it took a 4WD. It is
   asked the same way everywhere now, because the drive does not care what you climb at the end.
   Stored in cond_tags, not in new columns: the three STATUS strings are exactly the old chips, so
   every report logged before this section existed reads the same way, and PATTERN_CHECKS'
   "Trailhead road" verdict keeps working untouched. The "Road: " prefix keeps a vehicle or issue
   tag readable wherever tags are printed raw. Only the free-text note needed a column (road_note). */
const ROAD_STATUS=[["Road/trailhead open","Open to the trailhead"],["Road/trailhead gated","Gated — walk or bike from the gate"],["Road/trailhead closed","Closed"]];
/* "Any car" is exclusive; high clearance and 4WD are NOT — a road can need both — so a report may
   carry either or both, and roadReportOf states them together. */
const ROAD_VEHICLE=[["Road: any car","Any car"],["Road: high clearance","High clearance"],["Road: 4WD needed","4WD needed"]];
const ROAD_ISSUES=[["Road: potholes","Potholes"],["Road: washboard","Washboard"],["Road: washout","Washout"],["Road: snow or ice","Snow or ice on the road"],["Road: downed trees","Downed trees"],["Road: construction","Construction"],["Road: parking full","Trailhead parking full"]];
/* Chips the form offered before this section, which map to no single answer above: the old alpine
   one said two things at once, and "Road rough" was briefly its own chip. A report that carries
   either still shows it, as what the climber said, and neither is offered for a new report. */
const ROAD_LEGACY=[["4WD/snow to trailhead","4WD or snow to the trailhead"],["Road rough — high clearance","Rough — high clearance"]];
const ROAD_LABEL=Object.fromEntries(ROAD_STATUS.concat(ROAD_VEHICLE,ROAD_ISSUES,ROAD_LEGACY));
const isRoadTag=t=>Object.prototype.hasOwnProperty.call(ROAD_LABEL,t);
/* What one report says about the road, or null when it says nothing. `tone` colours the status. */
function roadReportOf(a){if(!a)return null;const tags=a.condTags||[];const first=list=>list.find(p=>tags.indexOf(p[0])>=0)||null;const st=first(ROAD_STATUS);const _vs=ROAD_VEHICLE.filter(p=>tags.indexOf(p[0])>=0);const veh=_vs.length?[ROAD_VEHICLE[0][0],_vs.map(p=>p[1]).join(" and ")]:first(ROAD_LEGACY);const issues=ROAD_ISSUES.filter(p=>tags.indexOf(p[0])>=0).map(p=>p[1]);const note=a.roadNote?String(a.roadNote).trim():"";if(!st&&!veh&&!issues.length&&!note)return null;return {status:st?st[1]:null,tone:st?(st[0]===ROAD_STATUS[0][0]?"open":st[0]===ROAD_STATUS[1][0]?"gated":"closed"):null,vehicle:veh?veh[1]:null,issues,note};}

//
// SECTION: CONDITION TAGS AND SMALL TEXT HELPERS.
// How recent a report must be to count, the tag groups each discipline offers, `ago()` ("3 days ago"),
// and the helpers that list which facts a route is still missing.
//
const RECENT_DAYS=45;
function ago(d){if(!d)return "";const t=new Date(d).getTime();if(isNaN(t))return "";const days=Math.floor((Date.now()-t)/86400000);if(days<=0)return "today";if(days===1)return "1d ago";if(days<7)return days+"d ago";if(days<30)return Math.floor(days/7)+"w ago";if(days<365)return Math.floor(days/30)+"mo ago";return Math.floor(days/365)+"y ago";}
/* Whole LOCAL calendar days (audit of #4344): a date-only "2026-10-25" parsed as UTC midnight, so a report from exactly RECENT_DAYS days ago — or, on a US evening, one a day younger — fell outside the window the screen calls "the last 45 days". */function isRecent(d){if(!d)return false;const s=String(d);const t=/^\d{4}-\d{2}-\d{2}$/.test(s)?new Date(s+"T12:00:00"):new Date(s);if(isNaN(t.getTime()))return false;const day=new Date(t.getFullYear(),t.getMonth(),t.getDate()).getTime(),now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();return Math.round((today-day)/86400000)<=RECENT_DAYS;}





/* protection/anchors/crowds are the last three climb_logs columns that had a column and no
   question: protection_quality, anchor_quality and crowd_level have existed since 0037 and
   nothing has ever written them. They are also the answers a climber most wants from the last
   party — whether the pro is really there, whether the anchors are trustworthy, and whether
   they will be queueing — and none of them can be read off the catalog, only off a report. */
/* EVERY metric is a pick-list now, and none carries a free-text box. The box used to write the
   SAME key the chips wrote, so typing replaced the choice, and buildConsensus agrees by EXACT
   string -- "boot top", "Boot-top" and "boot-top, soft by noon" were three answers that could
   never agree, and a free-text metric's CONDITIONS NOW chip was effectively one report. Detail
   belongs in the trip report. Postholing is a SNOW observation (boot penetration) and lives on
   snowDepth; mud is a TRAIL observation -- the two were one question, "Mud / postholing".
   `freezing` is not here: it is an ELEVATION (freezingFt), typed in the climber's units. The
   old "Below route / At route level / Above route" chips wrote a string with no digit into the
   integer freezing_level_ft, so every one of them saved NULL. `anchors` is gone from the form:
   a route has several anchors, and one answer for all of them is a question nobody can answer
   honestly -- the multi-select "Anchors" chip group can say "most good, one needs tat". */
const COND_ENUMS={snow:["None","Patchy","Continuous","Impassable"],snowDepth:["Didn’t sink","Ankle-deep","Boot-top","Knee-deep","Thigh-deep"],water:["Flowing","Trickle","Dry — carry water","Frozen"],trail:["Clear","Snow-free to TH","Partial snow","Fully snow-covered"],mud:["None","Some mud","Deep mud"],bugs:["None","A few","Bad","Brutal"],seepage:["Dry","A few wet streaks","Seeping on route","Soaked"],protection:["Good — as rated","Sparse but fine","Runout","Bad / no pro"],crowds:["Had it to ourselves","A few parties","Busy","Queueing at the base"],rapRope:["Single 60 m","Single 70 m","Single 80 m","Double ropes"]};


/* What the snow words on the condition tick-lists mean, in plain words, shown under the group they sit in. Keyed by the tag's own text, which is stored on the log, so a tag is never renamed here. */
const GROUP_HELP={"Snow cover":"How much snow covers the climb itself. Pick the one that matches the ground you climbed on."};
const TAG_HELP={"Trail broken/packed":"The approach trail or ski track has been broken out and packed down by parties ahead, so it is firm and easy to follow. Leave it off if you postholed or had to break trail yourself.","Good coverage":"Snow covers the climb continuously, from its foot to the top.","Thin":"Snow is patchy or shallow, and rock or ice shows through in places.","Melted out":"The snow has gone from the climb, and the ground is bare.","Bare scree/talus":"The approach or the base is bare rock, scree or talus, with no snow to walk on."};
function condGroupsFor(route){const c=catOf(route);const cat=(c==="sport"||c==="trad"||c==="toprope")?"rock":(c==="alpine"||c==="mountaineering")?"alpine":c;return CONDITION_SETS[cat]||CONDITION_SETS.rock;}
/* Which metrics the log form asks, by discipline. The FORM decides where each one sits (which
   section of the trailhead-to-car order); this decides only WHETHER it is asked. Times are asked
   as three legs (approachMin/climbMin/descentMin, stored as minutes) under the carToCar key. */
function condMetricsFor(route){var c=catOf(route);/* WET ROCK IS ASKED ON EVERY CRAG DISCIPLINE (owner, 2026-12-09): it is the first question on the log form's How was it? card, and a top-rope, aid or bouldering climb seeps like a sport or trad one. It was sport and trad only. */var rock=CRAG_CATS.indexOf(c)>=0;var alp=(c==="alpine"||c==="mountaineering"||c==="scrambling");var ice=(c==="ice"||c==="mixed");var m=[];if(alp||ice)m.push(["carToCar","Car-to-car time"]);if(alp||ice)m.push(["snow","Snow on route"],["freezingFt","Freezing level"]);if(alp)m.push(["snowDepth","Postholing"],["water","Water sources"],["bugs","Bugs"],["trail","Approach trail"],["mud","Mud"]);if(rock)m.push(["seepage","Seepage / wet streaks"]);/* Protection is asked wherever there is protection to judge — every roped discipline, i.e. everything but bouldering and scrambling. Crowds and party size are asked everywhere: both are route-independent facts about the day, and crowding is what decides a dawn start. */var roped=["trad","sport","alpine","ice","mixed","aid","mountaineering"].indexOf(c)>=0;if(roped)m.push(["protection","Protection quality"]);m.push(["crowds","Crowds"],["partySize","Party size"]);return m;}
/* A fact counts as present whether it arrived as an array, a prose string, or an object. The DB has no `rack` column at all, so DB-backed routes always had an empty r.rack and every one of them advertised "Missing gear/rack" — even with a full gear list and detailed_rack written. */
function _hasAny(v){if(!v)return false;if(Array.isArray(v))return v.length>0;if(typeof v==="string")return v.trim().length>0;return true;}
function missingFacts(r){if(!r)return [];var m=[];if(!r.grade&&!r.commitment&&!r.alpineGrade&&!r.iceGrade)m.push("grade");/* A walk-up or Class 1-3 route has no rack (check:no-rack-class-1-3), and a mountaineering or hiking route has no climb length tile (TECHNICAL STATS): the prompt asks for what the page can hold (owner grilling 2026-12-02). */var _noRack=isNoRackClass(r),_cat=catOf(r),_walk=_cat==="mountaineering"||_cat==="hiking";/* catOf, not r.discipline: TECHNICAL STATS picks its tiles by catOf, and a mountaineering row with a 5.x grade reads as alpine there and DOES offer + Climb length. */if(!_hasAny(r.rack)&&!_hasAny(r.gear)&&!_hasAny(r.detailedRack)&&!_hasAny(r.proNeeds))m.push(_noRack?"gear":"gear/rack");if(!_walk&&!r.routeFt&&!r.pitches)m.push("length");if(!r.approach)m.push("approach");if(!r.descent&&!r.descentText)m.push("descent");if(!_hasAny(r.hazards)&&!_hasAny(r.objHaz))m.push("hazards");return m;}
//
// SECTION: PROSE AND MARKDOWN.
// Route and profile text is stored as light markdown. `renderMD` turns it into React elements and
// `mdToEditorHtml` / the editor helpers turn it back for editing.
//
function renderMD(text,tight){
  if(!text)return null;
  const lines=String(text).split("\n");
  const blocks=[];let list=null;
  function flushList(){if(list){blocks.push(list);list=null;}}
  function inline(s,key){
    const parts=s.split(/(\*\*[^*]+\*\*|~~[^~]+~~|_[^_]+_|\[[^\]\n]+\]\([^)\s]+\))/g).filter(Boolean);
    return parts.map(function(p,i){
      if(/^\*\*[^*]+\*\*$/.test(p))return <b key={key+"_"+i}>{p.slice(2,-2)}</b>;
      if(/^~~[^~]+~~$/.test(p))return <s key={key+"_"+i}>{p.slice(2,-2)}</s>;
      if(/^_[^_]+_$/.test(p))return <i key={key+"_"+i}>{p.slice(1,-1)}</i>;
      const lk=/^\[([^\]\n]+)\]\(([^)\s]+)\)$/.exec(p);
      /* Only http(s) becomes a link. This text is climber-written and stored verbatim, so
         `[tap here](javascript:…)` must render as words, not as a working control — the whole
         reason formatting is kept as plain-text markers rather than HTML is that nothing here
         can turn into markup, and a bare href would be the one hole in that. */
      if(lk)return /^https?:\/\//i.test(lk[2])
        ?<a key={key+"_"+i} href={safeHref(lk[2])} target="_blank" rel="noreferrer noopener" style={{color:C.blue}}>{lk[1]}</a>
        :<span key={key+"_"+i}>{lk[1]}</span>;
      return <span key={key+"_"+i}>{p}</span>;
    });
  }
  lines.forEach(function(line,li){
    const bullet=/^\s*[-•]\s+(.*)/.exec(line);
    const numbered=/^\s*\d+[.)]\s+(.*)/.exec(line);
    /* "> " opens a QUOTE, the space required: a line that starts ">5.10 only" is a sentence. */
    const quote=/^\s*>\s+(.*)/.exec(line);
    if(quote){
      if(!list||list.type!=="q"){flushList();list={type:"q",key:"l"+li,items:[]};}
      list.items.push(quote[1]);
    }else if(bullet){
      if(!list||list.type!=="ul"){flushList();list={type:"ul",key:"l"+li,items:[]};}
      list.items.push(bullet[1]);
    }else if(numbered){
      if(!list||list.type!=="ol"){flushList();list={type:"ol",key:"l"+li,items:[]};}
      list.items.push(numbered[1]);
    }else{
      flushList();
      if(line.trim())blocks.push({type:"p",key:"p"+li,text:line});
    }
  });
  flushList();
  /* `tight` (route prose, renderProse): blocks are spaced BETWEEN each other only, so the section's
     card ends at its last line instead of 8px below it, as its splitParagraphs paragraphs always did. */
  return blocks.map(function(b,bi){
    const gap=tight?(bi===0?0:"8px 0 0"):null;
    if(b.type==="ul")return <ul key={b.key} style={{margin:gap!=null?gap:"4px 0",paddingLeft:20}}>{b.items.map(function(it,i){return <li key={i} style={{marginBottom:2}}>{inline(it,b.key+i)}</li>;})}</ul>;
    if(b.type==="ol")return <ol key={b.key} style={{margin:gap!=null?gap:"4px 0",paddingLeft:20}}>{b.items.map(function(it,i){return <li key={i} style={{marginBottom:2}}>{inline(it,b.key+i)}</li>;})}</ol>;
    if(b.type==="q")return <blockquote key={b.key} style={{...noteBox(null,C.surface),margin:gap!=null?gap:"4px 0 8px",color:C.textSub}}>{b.items.map(function(it,i){return <div key={i}>{inline(it,b.key+i)}</div>;})}</blockquote>;
    return <p key={b.key} style={{margin:gap!=null?gap:"0 0 8px"}}>{inline(b.text,b.key)}</p>;
  });
}
/* ROUTE PROSE: the reader for every route field the edit sheet formats (ROUTE_PROSE_FIELDS in
   SuggestFix: the description, the approach, the descent, where it starts, a way in's notes, a
   climbing section's notes). Owner note 2026-11-25: "for sections that can be long paragraphs we
   should allow formatting". The editor stores the same plain markdown as the trip report, so the
   page has to READ it, or a climber who pressed Bold sees asterisks (the #2018 lesson).
   Text with no formatting and no line breaks (the catalog's prose, ~all of it) is still regrouped
   into paragraphs of two or three sentences exactly as splitParagraphs always did. Text a climber
   formatted, or broke into lines, keeps THEIR paragraphs: regrouping would cut a bold span or a
   list in two and print its markers. `style` is the section's own text style (size, colour,
   line height); lists and quotes inherit it from the wrapper. */
function proseHasMarkup(s){return /\n|\*\*[^*\n]+\*\*|~~[^~\n]+~~|(^|[\s(])_[^_\n]+_(?=$|[\s.,;:!?)])/.test(s);}
function renderProse(text,style){
  const s=String(text==null?"":text).trim();if(!s)return null;
  return <div style={style}>{renderMD(proseHasMarkup(s)?s:splitParagraphs(s).join("\n"),true)}</div>;
}
/* ── RichEditor: formatting you SEE while you type. ─────────────────────────────────────────
   The trip-report box used to format by typing markers: press B and "****" appeared with the
   caret between them, and a list was a literal "- " at the start of the line (the unexplained
   dash). A textarea cannot draw bold, so markers were the only way to show it. This is a
   contentEditable box instead: B turns bold ON, what you type next is bold, B again turns it off,
   and the list buttons draw real bullets. What it STORES is unchanged — the plain-text markdown
   renderMD reads (**bold**, _italic_, ~~struck~~, "- " / "1. " / "> " lines, [label](url)) — so every row already
   written renders as before and nothing stored is HTML. The HTML lives only inside this box, is
   rebuilt from the stored text with every character escaped, and paste is taken as plain text,
   so no stored string can become markup. renderMD cannot nest, so bold+italic is stored bold. */
function _mdEsc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function _mdInlineHtml(s){return String(s).split(/(\*\*[^*]+\*\*|~~[^~]+~~|_[^_]+_|\[[^\]\n]+\]\([^)\s]+\))/g).filter(Boolean).map(function(p){if(/^\*\*[^*]+\*\*$/.test(p))return "<b>"+_mdEsc(p.slice(2,-2))+"</b>";if(/^~~[^~]+~~$/.test(p))return "<s>"+_mdEsc(p.slice(2,-2))+"</s>";if(/^_[^_]+_$/.test(p))return "<i>"+_mdEsc(p.slice(1,-1))+"</i>";var lk=/^\[([^\]\n]+)\]\(([^)\s]+)\)$/.exec(p);if(lk&&/^https?:\/\//i.test(lk[2]))return "<a href=\""+_mdEsc(lk[2])+"\">"+_mdEsc(lk[1])+"</a>";return _mdEsc(p);}).join("");}
function mdToEditorHtml(md){
  if(!md)return "";
  var out="",list=null;
  var close=function(){if(list){out+="</"+list+">";list=null;}};
  String(md).split("\n").forEach(function(line){
    var q=/^\s*>\s+(.*)$/.exec(line);
    if(q){if(list!=="blockquote"){close();out+="<blockquote>";list="blockquote";}out+="<div>"+(_mdInlineHtml(q[1])||"<br>")+"</div>";return;}
    var b=/^\s*[-•]\s+(.*)$/.exec(line),n=b?null:/^\s*\d+[.)]\s+(.*)$/.exec(line);
    if(b||n){var t=b?"ul":"ol";if(list!==t){close();out+="<"+t+">";list=t;}out+="<li>"+(_mdInlineHtml(b?b[1]:n[1])||"<br>")+"</li>";return;}
    close();out+="<div>"+(_mdInlineHtml(line)||"<br>")+"</div>";
  });
  close();return out;
}
/* The box's DOM back to stored text. Walked as RUNS of text carrying the formatting of their
   ancestors, then merged, because a browser splits one typed word across several nodes and
   writes bold as <b>, <strong> or a font-weight span depending on which browser it is. */
function editorHtmlToMd(root){
  var lines=[],cur={pre:"",runs:[]},has=false;
  var flush=function(force){if(has||force||cur.pre){lines.push(cur);}cur={pre:"",runs:[]};has=false;};
  var BLOCK={DIV:1,P:1,H1:1,H2:1,H3:1,H4:1,BLOCKQUOTE:1,PRE:1};
  var walk=function(node,f){
    if(node.nodeType===3){var parts=node.nodeValue.replace(/ /g," ").replace(/​/g,"").split("\n");parts.forEach(function(t,i){if(i>0)flush(true);if(t){cur.runs.push({t:t,b:f.b,i:f.i,h:f.h,s:f.s,q:f.q});has=true;}});return;}
    if(node.nodeType!==1)return;
    var tag=node.tagName,st=node.style||{};
    if(tag==="BR"){var last=!node.nextSibling&&node.parentNode!==root&&(BLOCK[node.parentNode.tagName]||node.parentNode.tagName==="LI");if(last&&has)return;flush(true);return;}
    var g={b:f.b||tag==="B"||tag==="STRONG"||/^(bold|bolder|[6-9]00)$/.test(st.fontWeight||""),i:f.i||tag==="I"||tag==="EM"||st.fontStyle==="italic",h:f.h,s:f.s||tag==="S"||tag==="STRIKE"||tag==="DEL"||/line-through/.test((st.textDecoration||"")+" "+(st.textDecorationLine||"")),q:f.q||tag==="BLOCKQUOTE"};
    if(tag==="A"){var hr=node.getAttribute("href")||"";if(/^https?:\/\//i.test(hr))g.h=hr;}
    if(tag==="UL"||tag==="OL"){if(has)flush();var k=0;Array.prototype.forEach.call(node.childNodes,function(ch){if(ch.nodeType===1&&ch.tagName==="LI"){k++;cur.pre=tag==="OL"?k+". ":"- ";Array.prototype.forEach.call(ch.childNodes,function(c2){walk(c2,g);});flush(true);}else walk(ch,g);});return;}
    if(BLOCK[tag]){if(has)flush();var before=lines.length;Array.prototype.forEach.call(node.childNodes,function(ch){walk(ch,g);});if(has)flush();else if(lines.length===before)flush(true);return;}
    Array.prototype.forEach.call(node.childNodes,function(ch){walk(ch,g);});
  };
  Array.prototype.forEach.call(root.childNodes,function(ch){walk(ch,{b:false,i:false,h:null,s:false,q:false});});
  if(has||cur.pre)flush();
  var wrap=function(s,m){if(!s.trim())return s;var lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0];return lead+m+s.trim()+m+trail;};
  var md=lines.map(function(ln){var merged=[];ln.runs.forEach(function(r){var p=merged[merged.length-1];if(p&&p.b===r.b&&p.i===r.i&&p.h===r.h&&p.s===r.s)p.t+=r.t;else merged.push(Object.assign({},r));});return (ln.runs.some(function(r){return r.q;})?"> ":"")+ln.pre+merged.map(function(r){if(r.h)return r.t.trim()?"["+r.t+"]("+r.h+")":r.t;if(r.b)return wrap(r.t,"**");if(r.i)return wrap(r.t,"_");if(r.s)return wrap(r.t,"~~");return r.t;}).join("");});
  while(md.length&&!md[md.length-1].trim())md.pop();
  return md.join("\n");
}
function caretToEnd(el){try{el.focus({preventScroll:true});var r=document.createRange();r.selectNodeContents(el);r.collapse(false);var s=window.getSelection();s.removeAllRanges();s.addRange(r);}catch(e){}}
/* THE CAVEAT MUST SURVIVE THE DOWNLOAD. Split out of gpxDownload so the FILE can be asserted on:
   the download half calls Blob and document inside a try/catch, so a probe that called it got the
   exception swallowed and could never read what was written. check:gpx-caveats renders this. */
//
// SECTION: GPX EXPORT AND WAYPOINTS.
// Builds the downloadable GPX file and defines the waypoint types, their colours and icons, the
// spellings they are matched under, and the checks that decide whether a pin can be drawn.
//
function buildGpx(r,overridePts,overrideName){/* The file carries a RECORDED track or none: a stored line that is only the pins joined up is left out, so the download is pins only (owner, 2026-10-25). */const pts=(overridePts&&overridePts.length)?overridePts:(recordedTrackPts(r&&r.gpxPts,r&&r.waypoints)||[]);/* "Download GPX (waypoints only)" is offered for a route with placed pins and no track, and used to download NOTHING: an empty track returned "" here. A pins-only file is a valid GPX — it just has no <trk>. */if(!pts.length&&!((r&&r.waypoints)||[]).some(wpPlaced))return "";
  /* `<desc>` may not strip its own punctuation the way a name can -- these are sentences, so & < >
     are ESCAPED rather than deleted. */
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  /* ONLY THE ROUTE'S OWN LINE CARRIES THESE. With overridePts the export is somebody's recorded
     track, whose provenance is different and about which none of these sentences is true. */
  const own=!(overridePts&&overridePts.length);
  const _d=m=>uImp()?(m<160.9?(Math.round(m*3.28084)+" ft"):((Math.round(m/1609.344*10)/10)+" mi")):(m<500?(Math.round(m)+" m"):((Math.round(m/100)/10)+" km"));
  const notes=own?exportedTrackNotes(r,_d):[];
  const wpNote=own?waypointCaveat(r&&r.id,r&&r.waypoints):null;
  const seg=pts.map(pt=>{const lat=Array.isArray(pt)?pt[0]:pt.lat,lon=Array.isArray(pt)?pt[1]:pt.lon,ele=Array.isArray(pt)?pt[2]:pt.ele;return `<trkpt lat="${lat}" lon="${lon}">${ele!=null?`<ele>${ele}</ele>`:""}</trkpt>`;}).join("");const wpts=((r&&r.waypoints)||[]).map(w=>{const lat=(wpPlaced(w))?w.lat:(Array.isArray(w)?w[0]:null),lon=(w&&w.lng!=null)?w.lng:(Array.isArray(w)?w[1]:null),nm=((w&&(w.name||w.label))||"").replace(/[<>&]/g,"");return (lat!=null&&lon!=null)?`<wpt lat="${lat}" lon="${lon}"><name>${nm}</name></wpt>`:"";}).join("");const trkName=overrideName||((r&&r.name)||"Route");
  /* GPX 1.1 is a SEQUENCE: metadata before wpt before trk, and inside a trk, name before desc
     before trkseg. Out of order is an invalid file, which some readers reject outright. */
  const meta=(notes.length||wpNote)?`<metadata><desc>${esc([].concat(notes,wpNote?[wpNote]:[]).join(" "))}</desc></metadata>`:"";
  const trkDesc=notes.length?`<desc>${esc(notes.join(" "))}</desc>`:"";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="ClimbMatch" xmlns="http://www.topografix.com/GPX/1/1">${meta}${wpts}${pts.length?`<trk><name>${trkName.replace(/[<>&]/g,"")}</name>${trkDesc}<trkseg>${seg}</trkseg></trk>`:""}</gpx>`;}

function gpxDownload(r,overridePts,overrideName){const gpx=buildGpx(r,overridePts,overrideName);if(!gpx)return;const trkName=overrideName||((r&&r.name)||"Route");try{const blob=new Blob([gpx],{type:"application/gpx+xml"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=(trkName.replace(/[^a-z0-9]+/gi,"_"))+".gpx";document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(e){}}
const WP_TYPES=["Trailhead","Junction","Water","Campsite","Summit","Topout","Hazard"];
/* One place that says what a waypoint type looks like. It was three: GPXMap, WaypointMapPicker
   and the two waypoint lists in RouteDetail each carried their own copy of the same object
   literal, and all three had `Summit` and `Topout` set to the SAME colour (C.orange). On the
   map that is two indistinguishable dots; in the legend it is two rows the eye cannot tell
   apart, which is what "the legend waypoints are too similar in colour" is. Nothing could
   catch it — the copies agreed with each other, so they were consistent AND wrong.

   The glyph is here rather than only in the list because the legend encoded type by COLOUR
   ALONE ("● Trailhead" in green, "● Summit" in orange). Colour alone fails for the ~8% of men
   with red-green deficiency on exactly the Trailhead/Summit/Hazard trio, and fails for
   everyone on a sunlit phone. Carrying the glyph means the legend still reads when the hue
   does not. Hues are spread deliberately: the three warm ones (Hazard/Summit/Junction) are
   the closest pair set, so they take the three most distinct glyphs. */
const WP_STYLE={
 Trailhead:{color:C.green},
 Junction:{color:C.yellow},
 Water:{color:C.blue},
 Campsite:{color:"#a371f7"},/* A MAP PIN colour, not text: C has no purple since the owner disliked purple TEXT (2026-11-25); the pin keeps it because check:wp-styles spaced all twelve pins around it. */
 Summit:{color:C.orange},
 Topout:{color:"#aaeeff"},
 Hazard:{color:C.red},
 
 /* The five below are DESCRIPTIVE, not navigational, and that is why they deliberately share
    one neutral colour instead of taking five more hues. `WP_TYPE_MAP` has always canonicalised
    ~30 raw spellings into these five, and WP_STYLE had an entry for none of them — so all five
    fell to the `||"📍"` fallback and rendered as one identical grey emoji pin: 141 waypoints on
    130 WA routes, and Base/Crag/Pass/Approach/Landmark were indistinguishable from each other.
    The two maps disagreed about how many kinds of waypoint exist and the renderer lost.

    THEY SHARED ONE GREY UNTIL 2026-08-20, and the argument for that has been overtaken rather
    than overruled. It ran: the palette's nine chromatic hues are spent on the eight types above,
    minting near-duplicates would damage them, and reusing a hue would be WORSE than grey because
    a Crag drawn in Campsite purple is a wrong navigational claim rather than merely an ambiguous
    one. Every step of that is still true — and all of it assumed COLOUR ALONE had to carry the
    distinction, which stopped being the case when the map started drawing the glyph.

    With a glyph on the marker a near-duplicate hue is no longer a wrong claim, it is a second
    signal agreeing with the first, so the five now take their own colours. They are new tokens
    rather than reused ones, chosen to sit in the gaps the eight leave (~92 lime, ~196 cyan,
    ~239 indigo, ~300 magenta, and a desaturated brown that separates from orange by saturation
    rather than hue). The old note is kept above because the reasoning is right and the reader
    needs to know what changed to make it not apply.

    The glyph still carries the primary distinction, which is the principle stated above rather
    than an exception to it. All five are Geometric-Shapes/math characters with no emoji
    presentation variant — a char that renders as emoji ignores `color` and would reintroduce
    the very bug this fixes. Approach is the DASHED arrow U+21E2 rather than a plain "→": the
    plain arrow appears 104 times in this app as ordinary copy ("See all →", "A → B"), so as a
    pin glyph it would read as punctuation rather than as a type, and no render assertion could
    tell the two apart. A glyph used elsewhere as prose is not a glyph.

    THE TWELVE WERE STILL TOO CLOSE (owner, 2026-10-24: "the legend waypoints are too similar in
    color"). Measured as CIEDE2000, the perceptual distance a designer reads as "same / different",
    six pairs sat below 17 and the worst were nearly identical: Campsite purple vs Approach indigo
    8.2, Trailhead green vs Base lime 11.2, Water blue vs Approach 12.0, Summit orange vs Crag brown
    12.2, Campsite vs Landmark magenta 13.5, Topout teal vs Pass cyan 16.7. The "gaps" the five were
    put in were gaps in HUE only, and at a 20px pin on a sunlit phone hue alone does not separate.
    So the five, and Topout, now spread on LIGHTNESS as well as hue: a pale sky Topout, an aqua Base,
    a pale stone Crag, a dark olive Pass, a chartreuse Approach, a pink Landmark — chosen by search
    over the sRGB cube for the largest worst-pair distance that still reads on the dark card. The
    worst pair is now 19.3, level with Summit vs Hazard (19.5), which was already the closest pair
    among the seven familiar colours and is kept: green trailhead, blue water, red hazard are what
    every map app teaches. Twelve categories is about the ceiling for colour alone (the best set the
    search could find for all twelve plus the grey fallback was 20.6), which is why the glyph stays
    the primary signal, as Gaia GPS's icon-plus-coloured-ring does. check:wp-styles now fails a pair
    below 18. These are literals, not C tokens, because C.lime/C.indigo/C.cyan are read elsewhere
    (the Logbook's style chips, the wind chart) and those screens should not move with the map. */
 Base:{color:"#00e0c0"},
 Crag:{color:"#e6e1f0"},
 Pass:{color:"#9a9a00"},
 Approach:{color:"#8cff1a"},
 Landmark:{color:"#ff8cc6"}
};
function wpColor(t){return (WP_STYLE[t]&&WP_STYLE[t].color)||C.textSub;}
/* THE PINS ARE DRAWN, NOT TYPED (owner, 2026-12-16: "I don't like the crag waypoint on the map", then "do what you
   recommend"). Every type used to carry a font CHARACTER as its glyph (◈ ⊕ ≈ ⌂ ▲ △ ! ⊥ ▩ ◡ ⇢ ◉). Each phone's font drew
   them at its own size and weight, some fell back to a box, and several meant nothing on a map: ▩ was the crag, a
   hatched square. Each type is now one small SVG on a 24-unit box, filled with whatever colour the caller paints,
   so the map pin, the legend, the waypoint list and a section heading show the same mark on every phone.
   THE CRAG IS THE CLIMB'S OWN DISCIPLINE ICON (DiscIcon) on the pale stone disc: the colour says "crag" and the icon
   says which kind (sport, trad, bouldering, ice, mixed, aid), the same marks the overview map and the discipline badges
   use. A crag of several disciplines, or one whose discipline has no icon of its own, draws the "Rock" carabiner.
   The discipline's own COLOUR is not used: trad orange is the Summit colour, sport green is close to Trailhead, and top
   rope and ice blue are close to Water.
   `data-wp-icon` names the type on every drawn icon, so check:wp-styles can count them on a rendered page. */
const WP_SVG={
 Trailhead:'<rect x="11" y="3" width="2" height="18.5" rx=".6"/><path d="M5.5 4.5h11l2.6 2.4-2.6 2.4h-11Z"/><path d="M18.5 11.5h-11l-2.6 2.4 2.6 2.4h11Z"/>',
 Junction:'<path d="M12 21.5v-8.5M12 13L6 3.5M12 13l6-9.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
 Water:'<path d="M12 2.5c3.6 4.6 6.2 8 6.2 11.3a6.2 6.2 0 0 1-12.4 0c0-3.3 2.6-6.7 6.2-11.3Z"/>',
 Campsite:'<path fill-rule="evenodd" d="M12 3.5L2 20.5h20ZM12 12l-3.2 8.5h6.4Z"/>',
 Summit:'<path d="M12 3.5L22 20.5H2Z"/>',
 Topout:'<path fill-rule="evenodd" d="M12 3.5L22 20.5H2ZM12 8.6L6.3 18.3h11.4Z"/>',
 Hazard:'<rect x="10.5" y="3" width="3" height="11.5" rx="1.3"/><circle cx="12" cy="18.8" r="1.9"/>',
 Base:'<rect x="5" y="2.5" width="14" height="11" rx="1"/><rect x="2.5" y="17" width="19" height="3" rx="1"/><path d="M12 13.5v3.5" stroke="currentColor" stroke-width="2"/>',
 Pass:'<path d="M2 5.5c3.4 0 4.6 9 10 9s6.6-9 10-9v15H2Z"/>',
 Approach:'<path d="M2.5 10.8h3.4v2.4H2.5ZM7.8 10.8h3.4v2.4H7.8ZM13 10.8h2v2.4h-2ZM14.6 6l7 6-7 6Z"/>',
 Landmark:'<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19Zm0 2.7a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6Z"/><circle cx="12" cy="12" r="3.2"/>'
};
/* A type WP_STYLE does not know: a hollow ring, the old ○. check:wp-styles fails a render that shows one. */
const WP_SVG_UNKNOWN='<path fill-rule="evenodd" d="M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm0 2.6a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8Z"/>';
const WP_CRAG_DISCS=["sport","trad","bouldering","ice","mixed","aid"];
/* The discipline the Crag pin draws: one with its own DiscIcon, else the "Rock" carabiner (top rope, a mixed-discipline crag, unknown). */
function wpCragDisc(d){return WP_CRAG_DISCS.includes(d)?d:"rock";}
const _wpCragInner={};
function wpInner(t,disc){if(t==="Crag"){const d=wpCragDisc(disc);if(!_wpCragInner[d])_wpCragInner[d]=renderToStaticMarkup(<DiscIcon d={d} size={24} color="#000"/>).replace(/^<svg[^>]*>/,"").replace(/<\/svg>$/,"");return _wpCragInner[d];}return WP_SVG[t]||WP_SVG_UNKNOWN;}
/* The icon as an HTML string, for Leaflet and MapLibre markers. `color` fills it (default: the type's own colour). */
function wpIconHtml(t,size,color,disc){const s=size||14,c=color||wpColor(t),k=WP_STYLE[t]?t:"unknown";return '<svg data-wp-icon="'+k+'" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="'+c+'" style="color:'+c+';display:block;flex-shrink:0" aria-hidden="true">'+wpInner(t,disc)+'</svg>';}
/** The icon as a React element; it takes the text colour around it unless `color` is given.
 * @param {{ t: string, size?: number, color?: string, disc?: string | null }} props */
function WpIcon({t,size,color,disc}){const c=color||"currentColor",k=WP_STYLE[t]?t:"unknown",s=size||14;return <svg data-wp-icon={k} width={s} height={s} viewBox="0 0 24 24" fill={c} style={{color:c,display:"inline-block",verticalAlign:"middle",flexShrink:0}} aria-hidden="true" dangerouslySetInnerHTML={{__html:wpInner(t,disc)}}/>;}
function wpGlyph(t,size,disc){return <WpIcon t={t} size={size} disc={disc}/>;}
/* THE MAP DREW COLOUR-ONLY DOTS WHILE THE LEGEND PROMISED AN ICON. WP_STYLE carries a colour AND a
   glyph, and the comment above it explains why the glyph exists: colour alone fails for red-green
   deficiency on exactly the Trailhead/Summit/Hazard trio, and fails for everyone on a sunlit phone.
   That reasoning was applied to the legend and the waypoint list and never to the map itself — every
   marker GPXMap and WaypointMapPicker drew was an `L.circleMarker` with a `fillColor` and nothing in
   it. So the legend said "◈ Trailhead" and the map showed a green dot.

   It is worst for the five DESCRIPTIVE types (Base/Crag/Pass/Approach/Landmark), which deliberately
   share one neutral colour and are separated by glyph ALONE — so on the map they were, and had
   always been, completely indistinguishable from one another. The fix that gave them glyphs reached
   the legend and the list; the renderer it was written for never got it.

   One builder, used by both maps, so they cannot drift the way the three copies of WP_STYLE did.
   The FILL is solid rather than the legend's 13% tint because a tint is illegible over terrain
   tiles; colour and glyph — the two things that identify a type — are the same in both places. */
/* A WHITE GLYPH ON A PALE FILL IS INVISIBLE. The recorded marker painted every glyph #fff, which was
   already unreadable on the yellow Junction and would have been on the pale Topout and Crag that
   the palette above needs for distance. The ink is whichever of white and the app's near-black has
   the higher WCAG contrast against the fill, the rule map pin sets that mix pale and dark fills use. */
function wpInk(hex){const h=String(hex||"").replace("#","");if(h.length!==6)return "#fff";const ch=function(i){const c=parseInt(h.slice(i,i+2),16)/255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);};const L=0.2126*ch(0)+0.7152*ch(2)+0.0722*ch(4);return (1.05/(L+0.05))>=((L+0.05)/0.0565)?C.onSolid:C.bg;}
function wpDivIcon(L,t,size,ring,disc){
  const s=size||20,col=wpColor(t),bw=ring?3:2,g=wpIconHtml(t,Math.round(s*0.6),wpInk(col),disc);
  /* ONE LOOK PER WAYPOINT TYPE, WHEREVER THE POINT CAME FROM (owner, 2026-12-16: "Audit that the
     waypoints are consistent for each type of waypoint on the route maps … the trailhead looks
     different than the other trailhead waypoints. Make the consistency a rule."). Until then a
     point the map took from somewhere other than the WAYPOINTS list — the trailhead stored only in
     approach_logistics, the peak's or crag's own coordinate — was drawn HOLLOW and DASHED (#1185's
     "worked out, not surveyed" grammar), at its own size. On Storm King's North Face that put a
     dashed Trailhead and a dashed Summit beside solid pins, and read as a different, unexplained
     kind of pin. Both are stored coordinates, not guesses, and the legend already showed them as
     the plain type. So every pin of a type is now the same filled disc, the same size, the same
     glyph; where a point comes from is said in its popup ("not in the list below"), not by its
     outline. The only variation left is `ring`, the SELECTED state (the waypoint editor's active
     pin, the base-of-climb consensus spot). check:wp-styles section 5 holds this. */
  const box='background:'+col+';border:'+bw+'px solid '+(ring||"#fff")+';color:'+wpInk(col);
  const shadow='0 1px 3px rgba(0,0,0,0.45)';
  return L.divIcon({className:"",iconSize:[s,s],iconAnchor:[s/2,s/2],popupAnchor:[0,-s/2],
    html:'<div style="width:'+s+'px;height:'+s+'px;border-radius:50%;'+box+';box-shadow:'+shadow+';display:flex;align-items:center;justify-content:center">'+g+'</div>'});
}
/* type -> colour, for the call sites that index a plain map (`wc[wpType(wp)]`, `wc.Summit`).
   Index it with `wpType(w)`, NEVER the raw `w.type`. Both Leaflet marker call sites did the
   latter, so they bypassed the normaliser the rest of the app goes through and drew a grey dot
   for 20 WA waypoints whose colour this app already knows — "Lake" (6), "camp" (5),
   "Base/bivy" (4), "Trailhead/pass", "Pass/camp", "lake/basin". WP_TYPE_MAP is keyed lowercase,
   so a capitalised spelling misses too; a raw lookup is a silent miss, never an error. */
const WP_COLORS=Object.keys(WP_STYLE).reduce(function(o,k){o[k]=WP_STYLE[k].color;return o;},{});
const WP_SINGLE_TYPES=["Trailhead","Summit"];
const MAX_WAYPOINTS=8;
/* Sites a climber may submit for CAMPING & BIVY in one go. Six because the researched zones
   run to four to seven sites and a contributor is correcting a specific camp, not re-authoring
   the whole approach; the cap exists so one submission cannot flood the section. */
const MAX_BIVY=6;
// `waypoints[].type` is free text and the catalog holds 49 distinct spellings of about a
// dozen real kinds — "Trailhead"/"trailhead"/"Trailhead/pass", and five spellings of a
// route start ("Route start", "route start", "route-start", "Route-start", "Route_start").
// Every consumer compared it with `===`, so 106 lowercase "trailhead" waypoints were
// invisible to the trailhead lookups, 163 lowercase "summit" to the summit lookups, and
// so on. Normalise on read rather than rewriting the column: the raw string is still what
// a contributor typed, and a bulk normalise would have to be re-run after every import.
const WP_TYPE_MAP={trailhead:"Trailhead","trailhead/pass":"Trailhead",summit:"Summit",topout:"Topout",junction:"Junction",
  camp:"Campsite",campsite:"Campsite","pass/camp":"Campsite","base/bivy":"Campsite",bivy:"Campsite",
  water:"Water",lake:"Water","lake/basin":"Water",hazard:"Hazard",
  base:"Base","route base":"Base",crag_base:"Base","crag base":"Base","route start":"Base","route-start":"Base",
  route_start:"Base",start:"Base",climb:"Base","crag/route start":"Base",route:"Base",
  crag:"Crag","climbing area":"Crag",pass:"Pass",col:"Pass",saddle:"Pass",approach:"Approach",
  landmark:"Landmark",feature:"Landmark",viewpoint:"Landmark",waypoint:"Landmark",
  route_reference:"Landmark","area/route reference point":"Landmark"};
/* IS THIS WAYPOINT ON THE MAP? ONE ANSWER, because there used to be NINE. GPXMap tested
   `w.lat!=null` in eight places — none of them checking `lng` OR finiteness — while
   WaypointList tested both coordinates for a finite Number. They agree on every one of the
   4,230 live WA waypoints today, so this fixes no visible bug; it closes a LATENT split that
   only a contributed value can open, and contributed rows store lat/lng as STRINGS.
   The empty string is the case that bites: `"" == null` is FALSE so the map would draw the
   pin, and `Number("")` is 0 which IS finite — so both halves call it placed and it lands at
   latitude 0 in the Gulf of Guinea. That is the same `Number(null) === 0` trap audit:map-pins
   already records, where a missing blob coordinate produced a 12,215 km "disagreement".
   A row that says "not on the map above" while a pin sits there, or offers a tap that pans to
   nothing, is the failure this prevents. Requires BOTH coordinates and rejects a blank. */
/* A LEG CANNOT BE SHORTER THAN THE STRAIGHT LINE BETWEEN ITS OWN TWO PINS, and the route page was
   printing 473 that are. `RouteDetail` renders "N.N mi from last" between waypoints as
   `wp.distMi - prev.distMi`, and 473 of the 2,405 legs it prints, on 261 routes, are smaller
   than the great-circle distance between the two pins — `wa_luna_glacier` prints **0.0 mi** for a
   leg whose pins are 14.2 miles apart. That is impossible rather than merely suspicious, and it
   needs no prose and no judgement to know it: it is the per-LEG form of what
   audit:waypoint-distances measures cumulatively from the trailhead.

   THE HONEST ANSWER IS NO NUMBER, NOT A DIFFERENT ONE. Substituting the straight line is
   forbidden for the reason `campDistMi` already records two hundred lines down — a chord is not
   a trail distance, and printing one as the other trades a number a climber can see is wrong for
   one they cannot. The elevation change on the same row is untouched; only the mileage goes.

   PURELY GEOMETRIC, so it does not have to know which convention the row uses. 57 of 653 WA
   routes store a `distMi` that is not cumulative from the trailhead, where the app's own
   subtraction is meaningless anyway; this catches those too without a second rule. 2% of slack
   for a value stored to a tenth of a mile, the same tolerance audit:waypoint-distances uses. */
export function legMi(prev,wp){
  if(!prev||!wp)return null;
  const a=_uNum(prev.distMi),b=_uNum(wp.distMi);
  if(a===null||b===null)return null;
  const seg=Math.abs(b-a);
  if(!wpPlaced(prev)||!wpPlaced(wp))return seg;
  const chord=distMiles({lat:Number(prev.lat),lng:Number(prev.lng)},{lat:Number(wp.lat),lng:Number(wp.lng)});
  if(!Number.isFinite(chord))return seg;
  return seg<chord*0.98?null:seg;
}
/* THE SAME RULE ON A CUMULATIVE DISTANCE. `distMi` on a waypoint is measured from the trailhead,
   so it cannot be less than the straight line from the trailhead PIN either — and three surfaces
   print it: the waypoint row, the bail-point rows, and CAMPING & BIVY. Measured on the camping
   panel alone, 35 of the 412 distances it prints are impossible; `wa_poltergeist_pinnacle` printed
   "Boundary Camp - 8.0 mi" for a camp 21.8 miles from its trailhead. It matters most there,
   because that is the number a party uses to decide whether they can reach camp on day one.
   The trailhead's own `distMi` is 0 by convention, so |wp - trailhead| IS the cumulative
   distance and `legMi` is exactly the right test — one rule, not a second copy of it. A route
   with no trailhead pin has nothing to contradict, so the stored number stands. */
export function cumMi(waypoints,wp){
  if(!wp)return null;
  const mi=_uNum(wp.distMi);
  if(mi===null)return null;
  const ws=Array.isArray(waypoints)?waypoints:[];
  let th=null;
  for(let i=0;i<ws.length;i++){if(wpIs(ws[i],"Trailhead")){th=ws[i];break;}}
  /* NO SELF-COMPARISON GUARD, and that is measured rather than assumed: `th===wp` was written
     here and an injection case proved it DEAD — the chord from a point to itself is 0, so
     `legMi` already returns the trailhead's own 0 mi. Dead code in a guard reads as coverage and
     is not. Two DIFFERENT pins sharing the trailhead's coordinates behave the same way, for the
     same reason. */
  if(!th)return mi;
  return legMi(Object.assign({},th,{distMi:0}),Object.assign({},wp,{distMi:mi}));
}
export function wpPlaced(w){if(!w)return false;const la=w.lat,ln=w.lng;if(la==null||ln==null||la===""||ln==="")return false;return Number.isFinite(Number(la))&&Number.isFinite(Number(ln));}
function wpType(w){const raw=String((w&&w.type)||"").trim();if(!raw)return "";const k=raw.toLowerCase();return WP_TYPE_MAP[k]||(raw.charAt(0).toUpperCase()+raw.slice(1));}
function wpIs(w,t){return wpType(w)===t;}
/* ONE place that says where a route STARTS, because the two things that answer it disagreed.
   Both "Directions to…" buttons fall back to approach_logistics.trailheadLat/Lng when no Trailhead
   waypoint exists; GPXMap is handed `route.waypoints` only. So on 15 WA routes the button drove a
   climber to a point the map never drew — every other pin on screen, the one you start from
   missing. The precedence here is the buttons' own, lifted verbatim rather than rewritten, and both
   button sites now call this instead of carrying their own copy: a map and a button that read the
   same function cannot drift apart again. (Four grade parsers in this repo say what happens
   otherwise.)
   `derived` is true exactly when it falls through to the logistics copy — the one case no waypoint
   marker can cover, and the case the map must draw differently. Do NOT close this by writing a
   Trailhead waypoint instead: a manufactured pin reads as a recorded one, and a record and a copy
   of itself always agree. */
/* EVERY BRANCH ASKS wpPlaced(), and that is not tidiness. #1183 swept nine placement tests into one
   predicate; this function was written one PR later with a TENTH — `w.lat!=null&&w.lng!=null` for
   the pin, and `w.lat!=null` alone, no lng at all, for the name-matched fallback. Both accept a
   coordinate the map cannot draw, and contributed rows store lat/lng as STRINGS:
     - `""` passes `!= null`, so the pin branch returned {lat:"",lng:""} and, because it returns
       EARLY, SHADOWED the approach_logistics coordinate this function exists to reach. The
       fallback skipped in exactly the case it was added for, and derived:false so no marker drawn.
     - a lat with no lng gave the Directions button `destination=47.5,undefined`.
   The logistics record goes through the same predicate rather than a bare null test, because it is
   the same question about a different store and `trailheadLat:""` fails identically.
   Measured before changing it: 0 routes in the catalog reach either shape today, so this is a
   correctness fix with no behaviour change — the same honest position #1183 took. */
function trailheadPoint(route){
  if(!route)return null;
  const wps=route.waypoints||[],al=route.approachLogistics||{};
  /* `alt` is the OTHER record's point when one exists and was not the one chosen. It is here so
     that NOTHING ELSE has to read approach_logistics.trailheadLat — this function owns the whole
     trailhead question, and a second reader is how the precedence split happened in the first
     place. check:waypoint-placement enforces that it stays the only one. */
  const _logi=wpPlaced({lat:al.trailheadLat,lng:al.trailheadLng})?{lat:Number(al.trailheadLat),lng:Number(al.trailheadLng),name:al.trailhead||"Trailhead"}:null;
  const pin=wps.find(w=>wpIs(w,"Trailhead")&&wpPlaced(w));
  if(pin)return{lat:pin.lat,lng:pin.lng,name:pin.name||pin.label||"Trailhead",derived:false,alt:_logi};
  if(_logi)return{lat:_logi.lat,lng:_logi.lng,name:_logi.name,derived:true,alt:null};
  const named=wps.find(w=>wpPlaced(w)&&/trailhead|parking|\bth\b/i.test(String(w.name||w.label||"")));
  if(named)return{lat:named.lat,lng:named.lng,name:named.name||named.label||"Trailhead",derived:false,alt:null};
  /* Last: the crag's own researched parking (areas.parking_*, 0255), shared by every route on the crag —
     or, on a wall with none of its own, the nearest crag's above it (parkingOf, lib/areaInherit.js). */
  const pk=parkingOf(route);
  return pk&&wpPlaced({lat:pk.lat,lng:pk.lng})?{lat:Number(pk.lat),lng:Number(pk.lng),name:pk.pinName||"Parking",derived:false,parking:true,alt:null}:null;
}
function guessWpType(name){const n=(name||"").toLowerCase();if(/trail\s*head|\bth\b|parking|gate/.test(n))return "Trailhead";if(/camp|bivy/.test(n))return "Campsite";if(/summit|peak|\btop\b/.test(n))return "Summit";if(/water|creek|spring|stream|lake/.test(n))return "Water";if(/junction|fork|split|trail/.test(n))return "Junction";if(/hazard|danger|crevasse|rockfall/.test(n))return "Hazard";if(/topout|top-out/.test(n))return "Topout";return "Junction";}
function parseGpxText(text){try{const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.getElementsByTagName("parsererror").length)return null;const num=function(v){const n=parseFloat(v);return isNaN(n)?null:n;};const wpts=Array.from(doc.getElementsByTagName("wpt")).map(function(el){const lat=num(el.getAttribute("lat")),lon=num(el.getAttribute("lon"));if(lat==null||lon==null)return null;const nameEl=el.getElementsByTagName("name")[0];const eleEl=el.getElementsByTagName("ele")[0];const nm=nameEl?nameEl.textContent.trim():"";const elev=eleEl?num(eleEl.textContent):null;return {lat:lat,lng:lon,name:nm,elev:elev!=null?Math.round(elev*3.28084):null,type:guessWpType(nm)};}).filter(Boolean);const trkpts=Array.from(doc.getElementsByTagName("trkpt")).map(function(el){const lat=num(el.getAttribute("lat")),lon=num(el.getAttribute("lon"));if(lat==null||lon==null)return null;const eleEl=el.getElementsByTagName("ele")[0];const elev=eleEl?num(eleEl.textContent):null;return [lat,lon,elev!=null?Math.round(elev*3.28084):null];}).filter(Boolean);if(!wpts.length&&!trkpts.length)return null;const _t0=(function(){const el=doc.getElementsByTagName("trkpt")[0];const te=el&&el.getElementsByTagName("time")[0];const v=te&&te.textContent?te.textContent.trim():"";return v&&!isNaN(Date.parse(v))?v:null;})();const _times=Array.from(doc.getElementsByTagName("trkpt")).filter(function(el){return num(el.getAttribute("lat"))!=null&&num(el.getAttribute("lon"))!=null;}).map(function(el){const te=el.getElementsByTagName("time")[0];const v=te&&te.textContent?Date.parse(te.textContent.trim()):NaN;return isNaN(v)?null:v;});return {waypoints:wpts,track:trkpts,startedAt:_t0,times:_times.length===trkpts.length?_times:null};}catch(e){return null;}}
const _ASPECT_TOK={N:"N",S:"S",E:"E",W:"W",NE:"NE",NW:"NW",SE:"SE",SW:"SW",NNE:"NE",ENE:"NE",ESE:"SE",SSE:"SE",SSW:"SW",WSW:"SW",WNW:"NW",NNW:"NW",NORTH:"N",SOUTH:"S",EAST:"E",WEST:"W",NORTHEAST:"NE",NORTHWEST:"NW",SOUTHEAST:"SE",SOUTHWEST:"SW",NORTHEASTERLY:"NE",NORTHWESTERLY:"NW",SOUTHEASTERLY:"SE",SOUTHWESTERLY:"SW",NORTHERLY:"N",SOUTHERLY:"S",EASTERLY:"E",WESTERLY:"W",NORTHERN:"N",SOUTHERN:"S",EASTERN:"E",WESTERN:"W"};
//
// SECTION: SUN, ASPECT AND ROUTE FILTERS.
// Which way a wall faces, whether it has sun right now, and `passesFilters`, the one test the Climbs
// filter sheet applies to a route. Followed by small shared lists (levels, months, pronouns).
//
function aspectDirs(str){const d=new Set();((str||"").toUpperCase().replace(/[\s-]+/g," ").match(/[A-Z]+/g)||[]).forEach(function(tok){const hit=_ASPECT_TOK[tok];if(hit)hit.split("").forEach(function(x){d.add(x);});});return d;}
function sunReadout(aspect,disc){var _open=["scrambling","mountaineering","alpine"].indexOf(disc)>=0;if(_open){var _snowy=disc==="mountaineering"||disc==="alpine";var _dh=(function(){var n=new Date();return n.getHours()+n.getMinutes()/60;})();var _day=_dh>=6&&_dh<20.5;if(!_day)return {sunNow:false,line:(_snowy?"Open snow and glacier with no shade once the sun is up — direct sun for most of the daylight hours. The snow throws back intense UV and glare and softens by midday, so climb on a hard overnight freeze and be off the upper slopes early.":"Open terrain with little natural shade — direct sun for most of the daylight hours. Carry sun protection and water, and start early to stay ahead of the afternoon heat.")};return {sunNow:true,line:_snowy?"Where the line crosses snow or glacier, expect direct sun for most of the day. The snow throws back intense UV and glare and softens by midday, so climb on a hard overnight freeze and be off the upper slopes early.":"Open terrain with little natural shade — in direct sun for most of the day. Carry sun protection and water, and start early to stay ahead of the afternoon heat."};}const d=aspectDirs(aspect),now=new Date(),h=now.getHours()+now.getMinutes()/60;/* "varied"/"varies"/"Variable"/"Mixed" — 13 live rows — parse to no direction and would otherwise fall into the north-facing branch below and be told they never catch sun. Unknown is not north-facing. */if(!d.size)return {sunNow:null,line:"The aspect on file for this route isn't specific enough to work out sun and shade timing. Check the route description or a recent trip report."};const dir=d.has("S")?"S":d.has("E")?"E":d.has("W")?"W":d.has("N")?"N":"";const win={E:[6,12.5],S:[8.5,16.5],W:[12,20.5]}[dir];const fmt=t=>{const hh=Math.floor(t),mm=Math.round((t-hh)*60),ap=hh>=12?"pm":"am",h12=hh%12||12;return mm?`${h12}:${String(mm).padStart(2,"0")}${ap}`:`${h12}${ap}`;};if(!win)return {sunNow:false,line:"Shaded all day — this wall never catches direct sun, so it stays cool in summer and cold in winter."};const sunNow=h>=win[0]&&h<win[1];let line;if(sunNow)line=`Direct sun until about ${fmt(win[1])}, when it drops into shade. Want shade? Get on it before ~${fmt(win[0])}.`;else if(h<win[0])line=`Shaded now and stays shaded until about ${fmt(win[0])}, then sun until ~${fmt(win[1])} — a good morning-shade window.`;else line=`Shaded now and for the rest of the day — the sun came off it around ${fmt(win[1])}.`;return {sunNow,line};}
function sunNow(aspect){const d=aspectDirs(aspect);const dir=d.has("S")?"S":d.has("E")?"E":d.has("W")?"W":d.has("N")?"N":"";if(!dir)return null;if(dir==="N")return false;const now=new Date(),h=now.getHours()+now.getMinutes()/60,win={E:[6,12.5],S:[8.5,16.5],W:[12,20.5]}[dir];return win?(h>=win[0]&&h<=win[1]):false;}
// Shape describes the OUTING, so read only fields that describe it as a whole. `descent`
// is excluded deliberately: descent prose uses "traverse" as a verb ("reverse the ridge
// traverse to camp"), which classified 78 ordinary out-and-back WA routes as point-to-point
// and silently dropped them from the shape filter. Word boundaries for the same reason.
function shapeOf(r){const t=((r.name||"")+" "+(r.blurb||"")+" "+(r.summary||"")).toLowerCase();if(/\bloop\b/.test(t))return "loop";if(/\bpoint.to.point\b|\btraverse\b|\bthru.?hike\b/.test(t))return "point";return "outback";}
function passesFilters(r,f){
  if(f.aspect&&f.aspect.length){const dirs=aspectDirs(r.aspect);if(!f.aspect.some(d=>dirs.has(d)))return false;}
  if((f.gradeMin&&f.gradeMin!=="any")||(f.gradeMax&&f.gradeMax!=="any")){const fk=(f.gradeMin&&f.gradeMin!=="any")?f.gradeMin:f.gradeMax;const sys=Object.keys(GRADE_BANDS).find(k=>GRADE_BANDS[k].some(b=>b[0]===fk));if(!sys)return false;const routeSys=routeGradeSystem(r);if(routeSys&&routeSys!==sys)return false;if(routeSys===sys){const bands=GRADE_BANDS[sys],N=bands.length-1,ord=k=>bands.findIndex(b=>b[0]===k),idx=routeBandIdx(sys,r.grade);if(idx>=0){const lo=(f.gradeMin&&f.gradeMin!=="any")?ord(f.gradeMin):1,hi=(f.gradeMax&&f.gradeMax!=="any")?ord(f.gradeMax):N;if(idx<lo||idx>hi)return false;}}}
  if(f.pitches&&f.pitches!=="any"){const p=r.pitches||0;if(f.pitches==="single"&&p!==1)return false;if(f.pitches==="multi"&&p<2)return false;}if(f.month!==undefined&&f.month!=="any"){if(!seasonMonths(r.season).has(f.month))return false;}if(f.verifiedOnly&&!(r.verif&&r.verif.status==="verified"))return false;if(f.permitFree&&!/^none|no permit/i.test((r.permits||"").trim()))return false;if(f.classicOnly&&!r.classic)return false;if(f.approach<28){if((r.distKm||0)>f.approach)return false;}if(f.cellOnly){const cm=rxOf(r.id).comms;if(!cm||cm.coverage==="none")return false;}if(f.minStars||f.minReports){const acts=r.activity||[],cnt=acts.length,avg=cnt?acts.reduce((s,a)=>s+(a.stars||0),0)/cnt:0;if(f.minStars&&avg<f.minStars)return false;if(f.minReports&&cnt<f.minReports)return false;}if(f.maxMi&&f.maxMi<500&&haveMyLoc()){const mtn=MOUNTAINS.find(m=>m.id===r.mountainId);if(mtn&&distMiles(ME,mtn)>f.maxMi)return false;}
  if(f.rock&&f.rock.length&&!f.rock.some(rk=>(r.rockType||"").includes(rk)))return false;if(f.descent&&f.descent!=="any"){const hasRap=r.rappels!=null;if(f.descent==="rappel"&&!hasRap)return false;if(f.descent==="walkoff"&&hasRap)return false;}if(f.commit&&f.commit!=="any"&&r.commitment!==f.commit)return false;if(f.length&&f.length!=="any"){const ft=r.routeFt||0;/* 200-or-less / 201-and-up: the old pair met at 200 and disagreed about it. Kept in step with lenMatch in RouteFinder. */if(f.length==="u200"&&!(ft<=200))return false;if(f.length==="200"&&!(ft>=201&&ft<600))return false;if(f.length==="600"&&!(ft>=600&&ft<1500))return false;if(f.length==="1500"&&!(ft>=1500))return false;}if(f.gain&&f.gain!=="any"){const g=r.gainFt||0;if(f.gain==="u1000"&&!(g>0&&g<1000))return false;if(f.gain==="1000"&&!(g>=1000&&g<2500))return false;if(f.gain==="2500"&&!(g>=2500))return false;}if(f.shape&&f.shape!=="any"){if(shapeOf(r)!==f.shape)return false;}if(f.trs&&!r.trs)return false;if(f.sun&&f.sun!=="any"){const ss=sunNow(r.aspect);if(ss===null)return false;if(f.sun==="sun"&&ss!==true)return false;if(f.sun==="shade"&&ss!==false)return false;}return true;
}
/** @type {Record<string, {color: string, bg: string}>} — indexed by a climber's level in FullProfile.tsx; a level not in the table draws no pill. */
const LVL={Beginner:{color:C.green,bg:C.greenBg},Intermediate:{color:C.amber,bg:C.amberBg},Advanced:{color:C.blue,bg:C.blueBg},Expert:{color:C.red,bg:C.redBg}};
/** @type {Record<string, string>} — indexed by a climber's level in FullProfile.tsx. */
const LEVEL_DESC={Beginner:"New to climbing — building fundamentals on easier, well-protected terrain.",Intermediate:"Comfortable on moderate routes — leads or follows mid-grade sport, trad, and scrambles.",Advanced:"Confident on hard, technical terrain — leads steep sport and committing trad.",Expert:"Highly experienced across disciplines — operates on demanding, serious objectives."};
const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/* 0359: the gender a climber may state, in the order onboarding and the editor offer it. Unset (null) is "Prefer not to say", never a value. */
/* 0475: four more beside the first three (the list Hinge and Bumble add to woman / man / non-binary). The third entry is how the partner filter names the GROUP ("Women"). No "transgender" value: a trans woman who picks Woman is found by a search for women. */
const GENDERS=[["woman","Woman","Women"],["man","Man","Men"],["non_binary","Non-binary","Non-binary"],["genderqueer","Genderqueer","Genderqueer"],["genderfluid","Genderfluid","Genderfluid"],["agender","Agender","Agender"],["two_spirit","Two-Spirit","Two-Spirit"]];const genderLabel=g=>{const x=GENDERS.find(y=>y[0]===g);return x?x[1]:"";};
/* 0475: the pronoun sets a climber may state, up to PRONOUNS_MAX at once (she/they is two). Slugs from this list only, never typed text. The editor OFFERS only PRONOUNS_MAIN (owner note 2026-12-24: "too many pronouns ... cut to the main ones"); the others stay here so a set somebody already stated still prints and can be taken off. */
const PRONOUNS=[["she_her","she/her"],["he_him","he/him"],["they_them","they/them"],["ze_hir","ze/hir"],["ze_zir","ze/zir"],["xe_xem","xe/xem"],["ey_em","ey/em"],["fae_faer","fae/faer"],["any","any pronouns"]];const PRONOUNS_MAX=4;const PRONOUNS_MAIN=["she_her","he_him","they_them"];
/* The stored list as one line, in the list's own order: "she/her, they/them". Anything not on the list is left out; none stated is "". */
const pronounsLabel=p=>Array.isArray(p)?PRONOUNS.filter(x=>p.includes(x[0])).map(x=>x[1]).join(", "):"";
/* What a profile header prints for the two together: "Woman · she/her, they/them", either alone, or "". */
const genderPronouns=(g,p)=>[genderLabel(g),pronounsLabel(p)].filter(Boolean).join(" · ");
const FALLBACK_AV="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='100'%20height='100'%3E%3Crect%20width='100'%20height='100'%20fill='%231c2330'/%3E%3Ccircle%20cx='50'%20cy='40'%20r='16'%20fill='%2336322c'/%3E%3Crect%20x='24'%20y='60'%20width='52'%20height='40'%20rx='16'%20fill='%2336322c'/%3E%3C/svg%3E";
const FALLBACK_COVER="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='700'%20height='300'%3E%3Crect%20width='700'%20height='300'%20fill='%231a1916'/%3E%3Cpath%20d='M0,300%20260,110%20380,200%20520,90%20700,300%20Z'%20fill='%230d2044'/%3E%3C/svg%3E";
const onImgErr=fb=>e=>{const orig=fromThumb(e.target.src);if(orig){e.target.src=orig;return;}e.target.onerror=null;e.target.src=fb;};/* a resized photo the renderer refused falls back to the ORIGINAL first (lib/photoThumb.js) */
//
// SECTION: SEED DATA (areas and routes).
// `MOUNTAINS` is the area tree (parentId links), `ROUTES` the in-memory climbs. They are the fallback when
// the database is off; with the database on, areas and routes come from Supabase instead.
//
const MOUNTAINS=[
  {id:"world",lat:20,lng:0,name:"World",region:"Global",areaType:"world",parentId:null,blurb:"The full climbing index — drill down by country, then region, to a crag or peak."},
  {id:"usa",lat:39.83,lng:-98.58,name:"United States",region:"North America",areaType:"country",parentId:"world",blurb:"Climbing across the United States, organized by state."},
  {id:"utah",lat:39.32,lng:-111.09,name:"Utah",region:"United States",areaType:"state",parentId:"usa",blurb:"From the granite of the Wasatch to the high alpine of the Uintas and the sandstone of Zion — one of the most varied climbing and mountain states in the country."},
  {id:"wasatch",lat:40.6,lng:-111.65,name:"Wasatch Range",region:"Utah",areaType:"range",parentId:"utah",blurb:"The range at Salt Lake City's back door — alpine peaks, deep glaciated canyons, and world-class granite, all within an hour of the city."},
  {id:"central-wasatch",lat:40.58,lng:-111.72,name:"Central Wasatch",region:"Wasatch Range",areaType:"region",parentId:"wasatch",blurb:"The granite heart of the range — Little and Big Cottonwood canyons and Mount Olympus, right above Salt Lake City."},
{id:"northern-wasatch",lat:41.25,lng:-111.8,name:"Northern Wasatch",region:"Wasatch Range",areaType:"region",parentId:"wasatch",blurb:"The Ogden end — Ogden Canyon limestone, Mount Ogden and Ben Lomond."},
{id:"southern-wasatch",lat:40.25,lng:-111.65,name:"Southern Wasatch",region:"Wasatch Range",areaType:"region",parentId:"wasatch",blurb:"The Provo end — American Fork Canyon, Rock Canyon and Mount Timpanogos."},
{id:"wasatch-alpine",lat:40.55,lng:-111.65,name:"Wasatch Alpine",region:"Wasatch Range",areaType:"region",parentId:"wasatch",blurb:"High-country ridges and summits above the canyons — alpine rock and snow couloirs."},
{id:"wasatch-back",lat:40.65,lng:-111.5,name:"Wasatch Back",region:"Wasatch Range",areaType:"region",parentId:"wasatch",blurb:"The east side — Park City and the quieter Uinta-foothills backcountry."},
    {id:"uintas",lat:40.75,lng:-110.4,name:"Uinta Mountains",region:"Utah",areaType:"range",parentId:"utah",blurb:"Utah's high, remote east–west range, home to the state's tallest summits and big alpine objectives above 13,000 feet."},
  {id:"zion",lat:37.3,lng:-113.03,name:"Zion National Park",region:"Utah",areaType:"region",parentId:"utah",blurb:"Towering Navajo sandstone walls and exposed ridgelines in southwest Utah — iconic scrambles and big-wall objectives."},
  {id:"kings",name:"Kings Peak",region:"High Uintas",elevation:13528,lat:40.7763,lng:-110.3724,avyZone:"Uintas",areaType:"peak",parentId:"uintas"},
  {id:"olympus",name:"Mount Olympus",region:"Wasatch Front",elevation:9026,lat:40.6888,lng:-111.7677,avyZone:"Salt Lake",areaType:"peak",parentId:"central-wasatch"},
  {id:"angels",name:"Angels Landing",region:"Zion NP",elevation:5790,lat:37.269,lng:-112.9481,avyZone:null,areaType:"peak",parentId:"zion"},
  {id:"lcc",name:"Little Cottonwood Canyon",region:"Wasatch Range",elevation:6800,lat:40.5719,lng:-111.7569,avyZone:"Salt Lake",areaType:"canyon",parentId:"central-wasatch",blurb:"Granite heart of the Wasatch, 20 minutes from Salt Lake — splitter cracks, glacier-polished slabs, steep sport, and world-class bouldering all in one canyon."},
  {id:"lcc_egg",name:"The Egg",region:"Little Cottonwood Canyon",elevation:6300,lat:40.5722,lng:-111.7585,avyZone:"Salt Lake",areaType:"crag",parentId:"lcc",blurb:"Right above the lower-canyon Park & Ride. Popular and super-accessible, with excellent trad and sport lines and big canyon views."},
  {id:"lcc_crescent",name:"Crescent Crack Buttress",region:"Little Cottonwood Canyon",elevation:6500,lat:40.5731,lng:-111.7602,avyZone:"Salt Lake",areaType:"crag",parentId:"lcc",blurb:"One of the canyon's classic trad areas — beautiful splitter cracks and technical face climbing, single- and multi-pitch."},
  {id:"lcc_fin_thumb",name:"The Fin & The Thumb",region:"Little Cottonwood Canyon",elevation:7200,lat:40.5760,lng:-111.7700,avyZone:"Salt Lake",areaType:"crag",parentId:"lcc",blurb:"Massive, imposing formations higher in the canyon — iconic multi-pitch trad with sustained crack climbing."},
  {id:"lcc_hellgate",name:"Hellgate Cliffs",region:"Little Cottonwood Canyon",elevation:7000,lat:40.5750,lng:-111.7680,avyZone:"Salt Lake",areaType:"crag",parentId:"lcc",blurb:"One of LCC's most popular sport zones — steep, pumpy routes across a wide range of grades."},
  {id:"lcc_secret_garden",name:"Secret Garden",region:"Little Cottonwood Canyon",elevation:6600,lat:40.5740,lng:-111.7620,avyZone:"Salt Lake",areaType:"crag",parentId:"lcc",blurb:"A roadside lower-canyon bouldering area and an LCC classic — granite problems from the technical Twisted (V4) and Lance's Dihedral (V6) to the steep, powerful Copperhead (V9)."},
  {id:"colorado",lat:39,lng:-105.55,name:"Colorado",region:"United States",areaType:"state",parentId:"usa",blurb:"From the alpine ice of the San Juans to the limestone of Vail and the granite of the Front Range — a deep, year-round climbing and mountaineering state."},
  {id:"california",lat:36.78,lng:-119.42,name:"California",region:"United States",areaType:"state",parentId:"usa",blurb:"Granite big walls, alpine spires, and world-class bouldering — from Yosemite Valley to the High Sierra and the desert."},
  {id:"yosemite",lat:37.865,lng:-119.538,name:"Yosemite Valley",region:"California",areaType:"region",parentId:"california",blurb:"The spiritual home of big-wall and crack climbing — glacier-polished granite walls rising thousands of feet above the Valley floor."},
  {id:"co_telluride",name:"Bridal Veil Falls",region:"Telluride, CO",elevation:10279,lat:37.9192,lng:-107.77,avyZone:"Northern San Juan",areaType:"crag",parentId:"colorado",blurb:"A north-facing box-canyon wall above Telluride that freezes into Colorado’s tallest ice climb each winter."},
  {id:"co_vail",name:"East Vail Amphitheater",region:"Vail, CO",elevation:9056,lat:39.6308,lng:-106.2932,avyZone:"Vail & Summit County",areaType:"crag",parentId:"colorado",blurb:"The shaded Designator amphitheater — limestone roofs and hanging ice that gave birth to modern mixed climbing."},
  {id:"yos_wacolumn",name:"Washington Column",region:"Yosemite Valley, CA",elevation:5912,lat:37.744,lng:-119.5553,avyZone:null,areaType:"wall",parentId:"yosemite",blurb:"A ~1,200 ft granite wall at the east end of Yosemite Valley — home to the classic introductory big wall, the South Face."},{id:"washington",lat:47.4,lng:-120.7,name:"Washington",region:"United States",areaType:"state",parentId:"usa",blurb:"Glaciated Cascade volcanoes and the alpine granite of the North Cascades — from Rainier and Baker to remote backcountry summits."},{id:"north_cascades",lat:48.7,lng:-121.2,name:"North Cascades",region:"Washington",areaType:"range",parentId:"washington",blurb:"The iciest range in the Lower 48 — heavily glaciated peaks and the premier glacier-mountaineering terrain in the contiguous U.S."},{id:"mount_baker",name:"Mount Baker",region:"North Cascades",elevation:10781,lat:48.7768,lng:-121.8145,avyZone:"West Slopes North",areaType:"peak",parentId:"north_cascades"}
];
/* SAMPLE CONTENT — OFF. The examples are REMOVED (owner note 2026-11-26: "Remove examples seeded
   everything from the app. Only keep database stuff now"), as the owner said they would be when the
   flag went on 2026-09-03 ("I will eventually remove the examples before the app goes live").

   This one flag is the whole switch, for a guest as much as for a signed-in account: every sample
   group, event, join request, comment, filler climber and condition report, the seed CLIMBERS, the
   demo climber ME's profile, and every seeded useState in App (crews, messages, logs, notifications,
   friends, requests, vouches, contributions, bookmarks...) start EMPTY, and seedRoutesOn() is false
   so no seed climb is offered. What a screen shows is what the database holds. The sign-in reset in
   App still runs, so turning this back on for a local look never leaks a sample into a real account.

   `check:dead-flag-gates` is armed again while it is false; `check:sample-content-removable` asserts
   every seeded declaration sits behind it. */
const DEMO_FILLERS=false;
const ROUTE_EXTRAS=(DEMO_FILLERS||!USE_DB)?{
 baker_cd:{access:{fees:"Northwest Forest Pass (about $5/day or annual) to park at Heliotrope Ridge.",closure:"Road and upper mountain are snowbound into spring; the standard season is late May to September.",rules:"Mt Baker–Snoqualmie National Forest / Mount Baker Wilderness: self-issue climbing permit at the trailhead, pack out all waste (blue bags on the glacier), group-size limits apply."},comms:{coverage:"none",note:"No reliable cell service on the mountain. Carry a satellite messenger or PLB and leave a trip plan."},pairsWith:[]},kings_hf:{access:{fees:"Free.",closure:"Snow-bound roughly October to June; the standard season is July to September.",rules:"High Uintas Wilderness: groups capped at 14 (people and stock combined), no mechanized travel, pack out everything."},comms:{coverage:"none",note:"No service from Henrys Fork trailhead inward. Carry a satellite messenger or PLB."},pairsWith:[]},
 olympus_wf:{access:{fees:"Free.",closure:"Best spring through fall; shaded gullies can hold snow and ice into May.",rules:"Park considerately in the Olympus Cove neighborhood and stay on the established path - the lower approach skirts private property."},comms:{coverage:"good",note:"Strong signal across the slabs thanks to the valley below."},pairsWith:[]},
 angels_chains:{access:{fees:"$35 per vehicle (7-day Zion pass) or America the Beautiful.",closure:"Open year-round, though storms can ice up or close the chains in winter.",rules:"A permit is REQUIRED for the chains section (seasonal lottery on Recreation.gov). The park shuttle is mandatory most of the year to reach the Grotto trailhead."},comms:{coverage:"spotty",note:"Patchy down in the canyon; better on the exposed spine up high."},pairsWith:[]},
 lcc_schoolroom:{access:{fees:"Free.",closure:"Spring through fall; the canyon is plowed for skiing in winter and climbing access is limited by snow.",rules:"Salt Lake watershed: NO dogs anywhere in Little Cottonwood, no swimming or wading. Park only in established pullouts."},comms:{coverage:"good",note:"Reliable LTE through most of lower LCC."},pairsWith:[{id:"lcc_mexican_crack",note:"Classic hand crack just up-canyon - a great add-on for the day."}]},
 lcc_mexican_crack:{access:{fees:"Free.",closure:"Spring through fall; snow-dependent in winter.",rules:"Salt Lake watershed: no dogs, no swimming. Use established pullouts."},comms:{coverage:"good",note:"Reliable signal in the canyon."},pairsWith:[{id:"lcc_schoolroom",note:"Pair with this nearby multipitch for a fuller day."}]},
 lcc_hellgate_optimist:{access:{fees:"Free.",closure:"Spring through fall; snow-dependent in winter.",rules:"Salt Lake watershed: no dogs, no swimming. Established pullouts only."},comms:{coverage:"good",note:"Reliable signal at the Hellgate cliffs."},pairsWith:[{id:"lcc_hellgate_tingey",note:"Right next door on the same Hellgate cliff."}]},
 lcc_hellgate_tingey:{access:{fees:"Free.",closure:"Spring through fall; snow-dependent in winter.",rules:"Salt Lake watershed: no dogs, no swimming. Established pullouts only."},comms:{coverage:"good",note:"Reliable signal at the Hellgate cliffs."},pairsWith:[{id:"lcc_hellgate_optimist",note:"Same cliff - easy to tick both in a session."}]},
 lcc_twisted:{access:{fees:"Free.",closure:"Spring through fall; best in cool, dry conditions.",rules:"Salt Lake watershed: no dogs, no swimming. Pack out chalk and tape."},comms:{coverage:"good",note:"Reliable signal at the boulders."},pairsWith:[{id:"lcc_lances_dihedral",note:"Part of the same LCC circuit - short walk between."},{id:"lcc_copperhead",note:"Another nearby problem to round out the session."}]},
 lcc_lances_dihedral:{access:{fees:"Free.",closure:"Spring through fall; best in cool, dry conditions.",rules:"Salt Lake watershed: no dogs, no swimming. Pack out chalk and tape."},comms:{coverage:"good",note:"Reliable signal at the boulders."},pairsWith:[{id:"lcc_twisted",note:"Same circuit, short walk."},{id:"lcc_copperhead",note:"Nearby problem."}]},
 lcc_copperhead:{access:{fees:"Free.",closure:"Spring through fall; best in cool, dry conditions.",rules:"Salt Lake watershed: no dogs, no swimming. Pack out chalk and tape."},comms:{coverage:"good",note:"Reliable signal at the boulders."},pairsWith:[{id:"lcc_twisted",note:"Same circuit."},{id:"lcc_lances_dihedral",note:"Nearby problem."}]},
 bridalveil_falls:{access:{fees:"Free.",closure:"Ice forms roughly December to March and is highly condition-dependent; the falls can be unstable or out in warm spells.",rules:"Check current ice conditions and the avalanche advisory for the slopes above before committing."},comms:{coverage:"good",note:"Near the road and trail - reliable signal at the base."},pairsWith:[]},
 octopussy:{access:{fees:"Free roadside parking on Hwy 24; arrive early, spots are limited.",closure:"Mixed and ice season is roughly December to March, condition-dependent.",rules:"Popular venue - climb efficiently and mind parties below while you're on lead."},comms:{coverage:"spotty",note:"In-and-out in the amphitheater; better up on the road."},pairsWith:[]},
 washington_column_sf:{access:{fees:"$35 per vehicle (7-day Yosemite pass); peak-season entry reservations may apply.",closure:"Climbable most of the year; summer is hot, spring and fall are prime.",rules:"A wilderness permit is required to bivy on the wall. Pack out all waste using wag bags."},comms:{coverage:"none",note:"No service on the wall - leave an itinerary and carry a satellite device."},pairsWith:[]}
}:{};
const rxOf=id=>ROUTE_EXTRAS[id]||{};
/* The seed climbs stay only as the catalog of a NO-BACKEND build (guard fixtures). With a database they are EMPTY, so no
   seed climb, trip report, photo or comment is merged into a real route page (dbRouteFull matched them by id). */
const ROUTES=(DEMO_FILLERS||!USE_DB)?[
  {id:"kings_hf",communityTracks:[{who:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2026-06-16",season:"Summer",note:"Standard summer trail, snow-free above Dollar Lake.",report:"Trail fully melted out and dry. Summit in about 4.5 hours at a relaxed pace. Bugs were brutal at Dollar Lake — bring repellent and start early."},{who:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2026-05-20",season:"Spring",note:"Detoured around the lingering snowfield near 11k — added ~20 min.",report:"Still firm snow on the north-facing traverse above Gunsight at dawn. Microspikes made it easy; postholed on the way out once it softened. Car-to-car a touch over 9 hours."}],itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"2-3 day backpack, ~28mi round trip.",days:[{n:1,title:"Henrys Fork TH → Dollar Lake basecamp",objective:"Backpack into the basin and set a basecamp positioned for an early summit start.",schedule:[{time:"10:00 AM",label:"Leave Henrys Fork trailhead (~9,400 ft)",detail:"Mellow forested grade along the river; filter water as you go."},{time:"12:30 PM",label:"Pass Alligator Lake and Elkhorn Crossing",detail:"Stay on the main Henrys Fork Trail at the junction."},{time:"2:30 PM",label:"Make camp near Dollar Lake (~10,800 ft)",detail:"Dollar Lake is crowded — quieter sites sit off-trail before and past it. Camp 200 ft from water."},{time:"Afternoon",label:"Filter water, rest, watch the sky",detail:"Acclimatize and hydrate; afternoon thunderstorms build fast up here."}],gainFt:1700,lossFt:0,hours:"4-6",miles:7,packLb:35,note:"Mellow forested grade along Henrys Fork to a basecamp near Dollar Lake / Elkhorn Crossing (~10,800 ft). Treat water; afternoon storms are common."},{n:2,title:"Summit day — Kings Peak (13,528 ft) and back",objective:"Tag the summit and get off the exposed ridge before the afternoon storms build.",schedule:[{time:"3:00 AM",label:"Wake, eat, fill every bottle",detail:"There is no reliable water above camp — carry it all. Headlamp start."},{time:"3:30 AM",label:"Climb to Gunsight Pass (11,891 ft)",detail:"Easy trail by headlamp; aim to reach the pass near first light."},{time:"6:00 AM",label:"Cross toward Anderson Pass (12,800 ft)",detail:"Take the longer Painter Basin trail or the steeper Gunsight cutoff — the cutoff is hard to find in the dark."},{time:"8:00 AM",label:"Scramble the north ridge",detail:"Class-2 boulder-hopping ~1.5 mi from Anderson Pass to the summit."},{time:"9:00 AM",label:"Summit — Kings Peak, 13,528 ft",detail:"Sign in, then start down; do not linger if clouds are stacking up."},{time:"12:00 PM",label:"Back over the passes to camp",detail:"Be off the high ridge before midday storms; refill water lower down."},{time:"2:00 PM",label:"Rest at basecamp",detail:"Rehydrate and recover — pack out tomorrow, or push out today if you are strong."}],gainFt:2700,lossFt:2700,hours:"8-12",miles:14,packLb:18,note:"Long day over Gunsight Pass and the boulder ridge to the summit. Start early and be off the top before midday storms. Microspikes early season."},{n:3,title:"Basecamp → Henrys Fork TH",objective:"Reverse the approach back to the trailhead.",schedule:[{time:"8:00 AM",label:"Break camp and filter water",detail:"Leave no trace; pack out all waste."},{time:"8:30 AM",label:"Hike out along Henrys Fork",detail:"Gentle downhill grade back the way you came in."},{time:"11:30 AM",label:"Back at the trailhead (~9,400 ft)",detail:"About 7 miles; refill and drive out."}],gainFt:0,lossFt:1700,hours:"3-4",miles:7,packLb:30,note:"Pack out the way you came in."}]},lists:["ultra"],routeFt:4134,trs:false,verif:{status:"verified",updated:"2024-09-10",confirms:14},mountainId:"kings",features:["alpine","exposed","talus","sustained","remote"],name:"Henry's Fork Route",discipline:"scrambling",skills:["altitude","navigation"],grade:"Class 2+",diffRating:"Hard",commitment:"Grade II",classic:true,pitches:0,gainM:1260,distKm:22.4,lossM:0,avgPitchLength:0,season:"Jul–Sep",rockType:"Quartzite/Granite",cover:"https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&h=300&fit=crop",
   maxAngle:35,cruxGrade:"Class 2+",driveMinSLC:165,rappels:null,pitchDetail:null,aspect:"East / NE",sunNote:"Open basin catches sun by 7am and stays fully exposed above treeline — no shade for the final 3 miles.",difficulty:{physical:5,technical:1,exposure:2,commitment:5,routefinding:3},gearTiers:{required:["Backpacking shelter & sleep kit","Water filter or treatment","Bear canister","Satellite communicator (no cell)"],recommended:["Trekking poles","Microspikes (Jun–early Jul)"],optional:["Camp shoes","Bug head net"]},beta:["Base camp at Dollar Lake (mi 6.9) and summit light on day 2.","Cross Henry's Fork at first light when overnight flows are lowest.","Watch building cumulus — be off the summit ridge by 11am."],
   desc:"Utah's highest summit at 13,528 ft, set deep in the High Uintas Wilderness. The classic Henrys Fork approach is a roughly 14-mile backpack through pristine alpine basins, past Dollar Lake and over Gunsight Pass, before a final Class-2 boulder scramble up the north ridge to the crown of the state. Most parties make it a 2-3 day trip to acclimatize and start the summit push early; afternoon thunderstorms, not the terrain, are the real hazard up high.",
   approach:"From the Henry's Fork trailhead (9,400 ft), follow the well-graded Henry's Fork Trail south up the drainage, crossing to the east bank near mile 5. Pass Dollar Lake (mile 7, the standard high camp), continue into Henry's Fork Basin, and traverse below Gunsight Pass to the base of Anderson Pass (mile 11). Switchback up to Anderson Pass at about 12,700 ft, then turn south and follow the cairned, bouldery summit ridge roughly a mile to the top (mile 14). It is about 14 mi and 5,000 ft one way; most parties camp at Dollar Lake and summit on day two.",descent:"Reverse the route. Re-cross the summit talus carefully - it is slower and more ankle-twisting on the way down - then descend Anderson Pass and retrace the basin and trail. Allow 6-8 hours from Dollar Lake to the trailhead. In a single push, the long talus and ridge eat daylight and afternoon thunderstorms are common on the exposed summit ridge.",
   rack:["Full backpacking kit","Trekking poles","Microspikes (July)","Bear canister","Satellite communicator — NO cell service"],
   permits:"No permit. Group limit 12. Self-register at TH.",permitUrl:"https://www.fs.usda.gov/ashley",
   hazards:["28mi RT — major commitment","No cell service — carry a satellite communicator","Afternoon lightning above treeline daily Jul–Aug","River crossing dangerous in June"],
   campOptions:[{name:"Dollar Lake",distMi:6.9,elev:10700,note:"Classic base camp. 200ft setback from water.",gps:"40.7500, -110.3400",stars:5},{name:"Anderson Pass area",distMi:11.2,elev:12600,note:"Higher camp, shorter summit day. Exposed.",gps:"40.7650, -110.3580",stars:3}],
   segments:[{name:"TH → Dollar Lake",distKm:11.2,gainM:396,lossM:30,type:"trail"},{name:"Dollar Lake → Anderson Pass",distKm:6.4,gainM:579,lossM:15,type:"trail"},{name:"Anderson Pass → Summit",distKm:4.8,gainM:285,lossM:0,type:"scramble"}],
   waypoints:[{type:"Trailhead",name:"Henry's Fork TH",lat:40.7125,lng:-110.2937,elev:9400,distMi:0,note:"Parking, vault toilet. Register here."},{type:"Water",name:"Henry's Fork Stream",lat:40.72,lng:-110.30,elev:9600,distMi:1.2,note:"Reliable water. Treat all."},{type:"Campsite",name:"Dollar Lake",lat:40.75,lng:-110.34,elev:10700,distMi:6.9,note:"Base camp. Hang food — bears."},{type:"Junction",name:"Anderson Pass",lat:40.765,lng:-110.358,elev:12600,distMi:10.9,note:"Summit is NE along the ridge."},{type:"Hazard",name:"Lightning Zone",lat:40.77,lng:-110.363,elev:13000,distMi:12.1,note:"Fully exposed. Turn back by 11am if storms build."},{type:"Summit",name:"Kings Peak Summit",lat:40.7763,lng:-110.3724,elev:13528,distMi:13.9,note:"Utah highpoint. Descend before 1pm."}],
   gpxPts:[[40.7125,-110.2937],[40.73,-110.31],[40.75,-110.34],[40.765,-110.358],[40.7763,-110.3724]],elevPts:[9400,9800,10700,12600,13528],
   activity:[{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face",date:"2026-06-16",tickType:"Summit",stars:4,condTags:["Snow/ice on route","Postholing above 11k"],cond:{},text:"Snow lingering on the north-facing switchbacks above 11k. Postholed in soft afternoon snow, so go early. Microspikes helped; the summit ridge itself was dry and clear."},{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face",date:"2026-06-02",tickType:"Attempt",stars:3,condTags:["No freeze (soft)","Wet/slushy","Recent avalanche","Avy: Considerable","Moats forming"],text:"Turned around below the summit headwall — a wet slab released on a test slope and the snowpack never set up overnight. Considerable on N and E aspects, and big moats are opening around the rock bands. Go early or wait for a hard refreeze.",partners:[]},{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2024-08-05",tickType:"Summit",stars:5,condTags:["Perfect","Dry"],cond:{tempF:58,carToCar:"3 days",snow:"None",water:"Plentiful",bugs:"Heavy mosquitoes",trail:"Dry & clear"},text:"3-day trip. Wildflowers at Dollar Lake insane in early August. Saw a moose. Summit views to Wyoming.",partners:["Maya C."]},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2024-07-12",tickType:"Summit",stars:4,condTags:["Snowy","Windy"],cond:{tempF:42,carToCar:"2 days",snow:"Patchy upper basin",snowDepth:"Knee-deep drifts above 12k",mud:"Boggy meadows mid-trail",water:"High — thigh-deep crossing",bugs:"Moderate",trail:"Snow above 12k"},text:"Microspikes needed in July on upper basin. River crossing thigh-deep — poles essential.",partners:["Alex T."]},{user:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2023-09-08",tickType:"Summit",stars:5,condTags:["Dry","Cold","Quiet"],text:"September is magic — no crowds, perfect temps, no snow. Carry extra water late season.",partners:["Sam R."]}]},{id:"baker_cd",itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"2-day glacier climb, ~10mi round trip, ~7,100 ft total gain. Strong, experienced parties sometimes do it car-to-car in one long day.",days:[{n:1,title:"Heliotrope Ridge TH → Hogsback Camp",gainFt:2300,lossFt:0,hours:"3-4.5",miles:2.6,packLb:38,objective:"Reach high camp on the Hogsback moraine with energy in reserve for summit day.",schedule:[{time:"7:00 AM",label:"Depart Heliotrope Ridge trailhead (3,700 ft)",detail:"Sign the register and top off water at the car."},{time:"8:30 AM",label:"Cross the glacial-melt creeks",detail:"Cross early, before afternoon melt swells them; poles help with footing."},{time:"10:30 AM",label:"Break onto the moraine",detail:"Leave the forest and follow the climbers boot path up the ridge."},{time:"12:30 PM",label:"Arrive Hogsback Camp (~6,000 ft)",detail:"Use existing snow platforms or build your own; mark camp on your GPS."},{time:"Afternoon",label:"Melt snow, prep systems, rest",detail:"Fill 3-4 L per person, rig rope teams, fit crampons and axe, eat a big dinner."},{time:"7:00 PM",label:"Sleep early",detail:"The alpine start comes fast — be in the bag by dark."}],note:"Forest and meadow approach; cross the glacial-melt creeks early before they swell. Camp on the Hogsback moraine (~6,000 ft) and melt snow for water."},{n:2,title:"Summit day — Grant Peak (10,781 ft), then descend to the trailhead",gainFt:4780,lossFt:7080,hours:"9-12",miles:7.6,packLb:16,objective:"Summit on firm morning snow, then descend and pack all the way out before the day softens the snow bridges.",schedule:[{time:"1:30 AM",label:"Wake, hot breakfast, fill water",detail:"Eat more than you feel like; snow bridges are firmest in the cold dark."},{time:"2:30 AM",label:"Leave camp roped, crampons on",detail:"Travel as a rope team across the Coleman Glacier from the very start."},{time:"4:30 AM",label:"Weave the Coleman crevasse fields",detail:"Probe and end-run open slots; follow the boot pack but test bridges yourself."},{time:"6:00 AM",label:"Coleman-Deming saddle (~9,000 ft)",detail:"Regroup, layer up out of the wind, read the Roman Wall conditions."},{time:"7:00 AM",label:"Climb the Roman Wall (~40°)",detail:"The crux. Firm front-pointing; stay self-arrest ready and run belays if it is icy."},{time:"8:00 AM",label:"Summit — Grant Peak, 10,781 ft",detail:"Quick photos, then start down."},{time:"8:30 AM",label:"Begin the descent",detail:"Down-climb the Roman Wall facing in if hard; re-cross the glacier while bridges still hold."},{time:"11:30 AM",label:"Back at Hogsback Camp",detail:"Rehydrate and rest, then break camp."},{time:"12:30 PM",label:"Strike camp and pack out",detail:"Re-shoulder the full pack; leave no trace and carry out all waste."},{time:"1:30 PM",label:"Descend the ridge and re-cross the creeks",detail:"Mind your footing on loose moraine; cross the melt creeks before the late-day flow peaks."},{time:"3:30 PM",label:"Back at the trailhead (3,700 ft)",detail:"Refill water below the snow line — a long day done."}],note:"Alpine start ~1-3 AM on firm snow. Rope up across the Coleman Glacier, weave the crevasse fields to the Coleman-Deming saddle, then the ~40° Roman Wall to the summit. After a short rest back at camp, strike it and hike out to the trailhead by mid-afternoon — a long day."}]},lists:["bulgers","cascade","ultra"],routeFt:7300,trs:false,verif:{status:"verified",updated:"2025-07-15",confirms:22},mountainId:"mount_baker",features:["alpine","glaciated","crevasses","exposed","remote","sustained"],name:"Coleman–Deming Route",discipline:"mountaineering",skills:["altitude","navigation"],grade:"Glacier",diffRating:"Hard",commitment:"Grade II",classic:true,pitches:0,gainM:2225,distKm:8.9,lossM:0,avgPitchLength:0,season:"May–Sep",rockType:"Volcanic / glacier",cover:"https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?w=700&h=300&fit=crop",
   maxAngle:40,cruxGrade:"40° snow (Roman Wall)",driveMinSLC:680,rappels:null,pitchDetail:null,aspect:"North / West",sunNote:"The Coleman faces north and stays firm into the morning — climb on a hard overnight freeze and be off the upper glacier before midday softens the snow bridges.",difficulty:{physical:5,technical:3,exposure:4,commitment:4,routefinding:4},gearTiers:{required:["Glacier rope (30m per team)","Mountaineering crampons & ice axe","Crevasse-rescue kit (pickets, prusiks/ascender, pulleys, slings)","Harness & locking carabiners","Helmet","Glacier glasses & sun protection"],recommended:["Second tool for the Roman Wall (early season)","Overnight kit for high camp at Hogsback","Map/GPS & compass for whiteout navigation"],optional:["Skis or splitboard (spring descents)","Wands to mark the route in flat light"]},beta:["Camp at Hogsback (~6,000ft) and summit on a hard overnight freeze.","Rope up at the toe of the Coleman — crevasses open through the season and snow bridges weaken by afternoon.","Give the Black Buttes and Colfax ice cliffs a wide berth; the Roman Wall (~40°) is the steepest section.","Be off the summit plateau before the snow goes slushy."],
   desc:"Mount Baker (10,781ft / Koma Kulshan) is a heavily glaciated active volcano in the North Cascades and the classic introduction to glacier mountaineering. The Coleman–Deming is the standard route: roughly 7,000ft of glacier travel from the Heliotrope Ridge trailhead, winding through crevasses on the Coleman Glacier, onto the Deming, and up the ~40° Roman Wall to a broad summit plateau. It is non-technical, but roped glacier travel, self-arrest, and crevasse rescue are mandatory — which is why it is the premier training ground for Rainier and bigger peaks.",
   approach:"From the Heliotrope Ridge trailhead (3,700 ft), hike up through old-growth forest and meadows, crossing several glacial-melt creeks that run high early season - cross them early in the day. At the Climber's Trail junction, branch right to the Hogsback moraine camp (about 6,000 ft, mile 2.5), the standard staging camp. From camp, gain the toe of the Coleman Glacier and rope up; from here you are on glacier with crevasse hazard the whole way. Work up the Coleman's crevasse fields to the Coleman-Deming saddle, climb the roughly 40° Roman Wall, and walk the summit plateau to Grant Peak, the true summit.",descent:"Reverse the route, and downclimb the Roman Wall and the Coleman early - before sun weakens the snow bridges over crevasses, which makes an afternoon descent markedly more dangerous. Keep rope-team spacing tight through the crevasse fields and follow your ascent wands and GPS track. Allow 3-4 hours from the summit to camp and another 1.5-2 hours to the trailhead.",
   rack:["Glacier rope (per rope team)","Crampons & ice axe","Crevasse-rescue kit (pickets, prusiks, pulleys)","Harness, helmet, glacier glasses","Overnight kit for high camp"],
   permits:"Self-issue climbing permit at the trailhead. Northwest Forest Pass required to park.",permitUrl:"https://www.recreation.gov/activitypass/AP24333",
   hazards:["Crevasses & snow bridges — travel roped; bridges weaken through the day","Seracs, icefall, and rockfall off the Black Buttes & Colfax (Coleman side)","Avalanche on early-season slopes and the Roman Wall","Volcanic gas in Sherman Crater — don't linger","Whiteouts & fast-changing Cascade weather above 9,000ft"],
   campOptions:[{name:"Hogsback",distMi:2.5,elev:6000,note:"Standard high camp on the moraine below the Coleman. Snowmelt water.",gps:"48.7860, -121.8430",stars:5},{name:"Black Buttes high camp",distMi:3.4,elev:7200,note:"Higher camp under the Black Buttes — shorter summit day, more exposed.",gps:"48.7820, -121.8350",stars:3}],
   segments:[{name:"TH → Hogsback camp",distKm:4.0,gainM:850,lossM:0,type:"trail"},{name:"Coleman Glacier (rope up)",distKm:3.0,gainM:760,lossM:0,type:"technical"},{name:"Deming Glacier → Roman Wall",distKm:1.4,gainM:430,lossM:0,type:"technical"},{name:"Roman Wall → summit plateau",distKm:0.5,gainM:200,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"Heliotrope Ridge TH",lat:48.8167,lng:-121.8483,elev:3700,distMi:0,note:"Parking. Northwest Forest Pass. Self-issue climbing permit here."},{type:"Campsite",name:"Hogsback Camp",lat:48.7860,lng:-121.8430,elev:6000,distMi:2.5,note:"High camp on the moraine. Rope up just above here."},{type:"Hazard",name:"Coleman crevasse field",lat:48.7830,lng:-121.8380,elev:8000,distMi:3.5,note:"Open crevasses & seracs. Stay roped; mind snow bridges."},{type:"Junction",name:"Pumice Ridge",lat:48.7800,lng:-121.8250,elev:9000,distMi:4.5,note:"Cross from the Coleman onto the upper Deming Glacier."},{type:"Hazard",name:"Roman Wall",lat:48.7785,lng:-121.8190,elev:10200,distMi:5.2,note:"~40° snow, the steepest section. Avalanche-aware early season."},{type:"Summit",name:"Grant Peak (true summit)",lat:48.7768,lng:-121.8145,elev:10781,distMi:5.6,note:"Broad summit plateau. Sherman Crater (sulfur vents) just south."}],
   gpxPts:[[48.8167,-121.8483],[48.7860,-121.8430],[48.7830,-121.8380],[48.7800,-121.8250],[48.7785,-121.8190],[48.7768,-121.8145]],elevPts:[3700,6000,8000,9000,10200,10781],
   activity:[{user:"Devon Walsh",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",date:"2025-06-21",tickType:"Summit",stars:5,condTags:["Firm snow","Good freeze","Bridges solid","Bluebird"],cond:{tempF:34,carToCar:"2 days",snow:"Firm, well-bridged",freezing:"FL ~11,500 ft",snowDepth:"Firm bridges, deep coverage",water:"Snowmelt at camp",bugs:"None up high",trail:"Snow from ~5,000ft"},text:"Textbook June conditions — hard overnight freeze, crevasses well-bridged, cramponed the whole upper mountain. Roman Wall was firm 40° neve. Off the summit by 9am before it softened. Perfect first glaciated peak.",partners:["Sam K."]},{user:"Priya Raman",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2025-08-02",tickType:"Attempt",stars:3,condTags:["Crevasses opening","Soft/slushy","Whiteout","Bridges thin"],cond:{tempF:46,carToCar:"Turned around",snow:"Soft, sun-cupped",freezing:"FL ~13,000 ft, rising",water:"Plentiful",bugs:"Moderate at camp",trail:"Dry to camp"},text:"Late-season heat had the Coleman wide open — lots of end-running crevasses and a couple of thin bridges. A whiteout rolled in below Pumice Ridge so we turned around. Go earlier in the season or be ready to navigate by GPS.",partners:["Lee M.","Trent O."]},{user:"Casey Brooks",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2024-07-06",tickType:"Summit",stars:5,condTags:["Roped travel","Crevasse practice","Cold"],text:"Did this as a skills weekend — crevasse-rescue practice on the lower Coleman day one, summit day two. Great place to dial in rope-team travel and snow anchors before Rainier.",partners:["Morgan D."]}],peakMetadata:{elevation:10781,elevationM:3286,county:"Whatcom County",range:"North Cascades",prominence:8100,geology:"Stratovolcano; andesite lava flows and breccia",firstAscent:{date:"1868-08-17",climbers:["Edmund Coleman","John Tennant","Thomas Stratton","David Ogilvy"],significance:"Established Mount Baker's prominence in early North American mountaineering"}},seasonalGuidance:{optimal:"Late May–June (hard freeze, stable snow); early July (optimal compromise)",reasoning:"Firm overnight freeze essential for safe snow-bridge crossings; July balances stable conditions with acceptable crowds",window:"May–September",byMonth:{may:{snowCondition:"Deep, consolidating; avalanche hazard elevated (Level 2–3)",bridges:"Wet at afternoon; re-freeze overnight critical",crowds:"Light (most avoid early season)",optimal:"Late May only if forecast shows strong overnight refreeze",note:"Risky; requires very careful forecast assessment"},june:{snowCondition:"Stable, good bridges; peak season conditions",bridges:"Solid all day with early start",crowds:"Moderate (begins increasing)",optimal:true,note:"Best balance of conditions and solitude"},july:{snowCondition:"Transitional; warming softens bridges by midday",bridges:"Firm at 2–3 AM; marginal by 10 AM",crowds:"Very high (peak season weekends)",optimal:"YES — start early",note:"Most popular month; 10–30 parties on weekends"},august:{snowCondition:"Warm; visible crevasses; bridge weakest",bridges:"Thin, dangerous; re-freeze minimal",crowds:"Moderate (summer vacations)",optimal:"Marginal—only via rock/scree alternatives",note:"Coleman-Deming less viable; Easton or Squak better"},september:{snowCondition:"Mostly rock/scree; permanent snow in shadow zones",bridges:"Bridges gone",crowds:"Light",optimal:"NO for glacier routes; yes for Disappointment Peak alternative",note:"Weather becomes unstable; early-season storms"}}},hazardsDetail:{avalanche:{nwacZone:"NWAC — Mt Baker",riskByMonth:{may:{level:"Considerable",note:"Early-season slides on warm aspects"},june:{level:"Considerable",note:"Wet slides; snowpack consolidating"},july:{level:"Moderate",note:"Stable; diurnal cycles"},august:{level:"Moderate",note:"Persistent weak layers rare"},september:{level:"Considerable",note:"Early wet slide potential"}}},crevasses:{description:"Primary hazard on Coleman Glacier; bridges weaken through the day",location:"Coleman crevasse fields are dense; Deming Glacier less dense",riskByTime:{earlyMorning:"Bridges solid (overnight freeze); safe with rope",midDay:"Bridges begin softening by 11 AM",afternoon:"Bridges collapse; extreme danger unroped"},mitigation:["Rope up at glacier toe","Alpine start (1–3 AM)","Off summit by 10 AM"]},icefall:{location:"Black Buttes and Colfax cliffs (Coleman side)",season:"Year-round; increased mid-July onwards (sun warming)",mitigation:"Give wide berth; stay on climber's track"},weather:{description:"Afternoon thunderstorms, high wind, rapid visibility loss",probability:"60% daily by 2 PM July–August",wind:"40+ mph gusts regular; cornices possible winter",mitigation:["Alpine start","Clear forecast mandatory"]},exposure:{level:"High on final Roman Wall (40° snow)",consequence:"150 ft+ fall potential if untethered",mitigation:"Rope up entire glacier; self-arrest ready"}},crowds:{estimatePerSeason:200,peakTraffic:"July weekends (10–30+ simultaneous parties)",solitudeRating:2,trafficByMonth:{may:15,june:75,july:180,august:110,september:20},perception:"Less crowded perception than Rainier/Hood despite equal accessibility; excellent 'second peak' training for Denali/Alps",partySizes:"2-person to 10–15 person guided groups"},partnerRequirements:{experience:"Beginner-friendly; first-time mountaineers can succeed",prerequisite:["Good physical fitness","Prior backpacking/camping experience","Basic self-arrest technique","Crevasse-rescue familiarity"],fitness:{hiking:"Sustain 1,000–1,200+ vertical feet per hour",packWeight:"Carry 30–40 lb backpack over 2 days",training:"Hike 10+ miles on mountain trails with elevation",conditioning:"4–8 weeks of weekly training typical"},skills:{required:["Self-arrest","Rope-team travel","Crevasse-rescue basics"],trained:"Best via 1-day training or guided ascent"}},permitsAccess:{overnight:{required:false,reason:"National Forest land (USFS)"},climbing:{required:true,type:"Self-issued",location:"At trailhead",fee:"Free"},parking:{required:true,type:"Northwest Forest Pass",cost:"$5/day or $35 annual"},regulations:["Leave No Trace; pack out waste","Blue bags provided on glacier","No group size limit"]},confidenceRating:{overall:"HIGH",peakMetadata:"HIGH",routes:"HIGH",hazards:"HIGH",seasonalGuidance:"MEDIUM-HIGH",crowds:"MEDIUM",permits:"HIGH"},gaps:{flagged:["Real-time bridge condition reports (use NWAC daily briefing)","Current-season snow depth/consolidation (contact Alpine Institute)","Sherman Crater current volcanic activity (check USGS)","Road closure status (verify SR 542 access)"],suggestedResearch:["Contact IMG or Alpine Institute for current beta","Check NWAC daily forecast before each climb","Review recent trip reports (last 2 weeks)"]},conditionsKeywords:["crevasse-bridges","freeze-thaw-cycle","cloud-buildup","visibility","wind-speed","rockfall-risk","icefall-risk","avalanche-stability"]},
  {id:"olympus_wf",itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"Long single day, car-to-car.",days:[{n:1,title:"Summit day (car-to-car)",objective:"Climb the slabs in the cool of the morning and leave plenty of daylight for the slow descent.",schedule:[{time:"6:00 AM",label:"Leave Tolcats / Thousand Oaks trailhead",detail:"Start at first light — the approach is hot, dry, and exposed. Carry plenty of water."},{time:"7:30 AM",label:"Grind up the approach couloir",detail:"Steep, brushy, loose gully to the base of the West Slabs (~1,800 ft face)."},{time:"8:00 AM",label:"Gear up at the base",detail:"Rope up for the lower pitches; many parties simul or scramble the easier upper slab."},{time:"8:30 AM",label:"Climb the slabs (~5.5 friction)",detail:"Roughly 10 pitches of solid quartzite friction; weave the path of least resistance."},{time:"11:30 AM",label:"Top out and tag the summit",detail:"Big views over the Salt Lake Valley and the Great Salt Lake."},{time:"12:00 PM",label:"Descend the gully",detail:"The descent is the crux: loose, sandy, 4th-class downclimbing and short rappels. It can take as long as the climb — mind rockfall on others."},{time:"3:00 PM",label:"Back at the car",detail:"Rehydrate; the lower couloir scramble is the last hazard before the trail."}],gainFt:2825,lossFt:2825,hours:"6-10",miles:6,packLb:18,note:"Steep brushy approach to the slabs, ~5.5 friction in mountain boots, scramble to the summit, then reverse and descend the gully. Start at first light and carry water — the approach is hot and dry."}]},routeFt:1500,trs:false,verif:{status:"community",updated:"2024-08-02",confirms:6},mountainId:"olympus",communityTracks:[{who:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2026-05-12",season:"Spring",note:"Lower slabs dry; lingering snow in the descent gully.",report:"Friction was perfect on the slabs in the morning cool. The descent gully still held firm snow — we kept an axe handy and kicked steps. Allow extra time coming down."},{who:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2025-10-08",season:"Fall",note:"Cool, dry friction — ideal slab conditions, no snow.",report:"Bluebird fall day, slabs bone dry and grippy. No snow anywhere on route or descent. Started at first light to beat the afternoon heat on the lower approach."}],features:["slab","friction","exposed","runout","sustained"],name:"West Slabs",discipline:"alpine",skills:["rappel"],grade:"5.5",diffRating:"Moderate",commitment:"Grade II",classic:true,pitches:10,gainM:861,distKm:7.2,lossM:0,avgPitchLength:50,season:"May–Oct",rockType:"Quartzite",cover:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=700&h=300&fit=crop",
   maxAngle:65,cruxGrade:"5.5",driveMinSLC:25,rappels:null,aspect:"West",sunNote:"West-facing — shaded and cool in the morning, then bakes in full afternoon sun. Start early in summer to climb the slab before the heat.",difficulty:{physical:3,technical:2,exposure:4,commitment:3,routefinding:3},gearTiers:{required:["60m rope","Light trad rack to #2","Helmet","Approach shoes for the walk-off"],recommended:["A few slings for the trees","Ice axe (early-season couloir)"],optional:["Microspikes for spring snow in the gully"]},beta:["Mostly low-5th-class slab — many parties simul-climb the easy sections and only pitch out the two 5.5 sections.","Start early: the west face goes into full sun and serious heat by afternoon.","The real challenge is exposure and routefinding, not the moves — weave up the path of least resistance on the wide slab.","Save energy for the walk-off — the ridge descent has a few exposed scrambling moves and traps parties after dark."],pitchDetail:[{n:1,grade:"5.2",lengthM:55,bolts:0,anchor:"Tree (slings)",note:"Third- and fourth-class scrambling off the top of the approach couloir with a few low-fifth moves. Many parties move together here.",crux:false,photos:[],comments:[{user:"Sam Rivera",text:"Easy to simul-climb this lower section. We moved together to the first real belay and saved a bunch of time.",date:"3 weeks ago"},{user:"Maya Chen",text:"There is a loose block low on the right. Stay left off the couloir and you will not touch it.",date:"Aug 2024"}]},{n:2,grade:"5.5",lengthM:55,bolts:0,anchor:"Gear",note:"The first true pitch — slabby quartzite on good face holds with gear in features. One of the two 5.5 pitches.",crux:true,photos:[]},{n:3,grade:"5.5",lengthM:55,bolts:0,anchor:"2-bolt anchor",note:"A clean left-facing dihedral, the best-protected and best pitch on the route, to the big ledge with a tree and a 2-bolt anchor.",crux:false,photos:[]},{n:4,grade:"5.4",lengthM:50,bolts:0,anchor:"Gear",note:"Juggy face climbing; gear in a horizontal crack above a sloping shelf.",crux:false,photos:[]},{n:5,grade:"5.3",lengthM:50,bolts:0,anchor:"Tree + gear",note:"Lower-angle, runout slab trending right past a small roof and a tree.",crux:false,photos:[]},{n:6,grade:"5.2",lengthM:50,bolts:0,anchor:"Tree",note:"Easy rambling over a small roof; the route wanders past scattered trees.",crux:false,photos:[]},{n:7,grade:"5.2",lengthM:50,bolts:0,anchor:"Gear",note:"Wide easy slab — pick your own line up the path of least resistance.",crux:false,photos:[]},{n:8,grade:"5.3",lengthM:45,bolts:0,anchor:"Gear",note:"A slightly steeper step on clean rock, then back to low-angle friction.",crux:false,photos:[]},{n:9,grade:"5.2",lengthM:45,bolts:0,anchor:"Gear",note:"Low-angle slab trending toward the upper ridge.",crux:false,photos:[]},{n:10,grade:"5.2",lengthM:40,bolts:0,anchor:"Walk-off (no belay)",note:"Final easy slab and scramble to the summit ridge.",crux:false,photos:[]}],
   desc:"The iconic slab on the west face of Mount Olympus, looming over Salt Lake City. Roughly ten pitches of low-angle quartzite at an easy grade — mostly 3rd- and 4th-class with a couple of true 5.5 pitches — famous as a fun, exposed moderate and a classic introduction to multi-pitch and beginner alpine climbing.",
   approach:"From the Mount Olympus trailhead, climb the standard trail, then break onto the Bonneville Shoreline Trail and pick up the climber's social trail that leads up into the West Slabs gully. Follow the gully, loose in places, to the base of the clean slab - roughly 2,800 ft of gain in 2-3 hours. The climbing starts at the lower-left edge of the slab where the rock steepens.",descent:"There are no rappels on route, so descend on foot. From the top of the slabs, walk off down the West Ridge / North Face ridgeline with a few exposed 3rd-4th class moves, then drop back into the descent gully. Routefinding on the descent is the real crux - stay patient and do not get lured into cliffed-out gullies. Give yourself plenty of daylight.",
   rack:["60m rope","Light trad rack to #2","Helmet","Slings","Approach shoes"],cams:[".4",".5",".75","1","2"],permits:"None.",permitUrl:null,
   hazards:["Long runouts on easy slab — a slip can mean a serious fall","Full afternoon sun and heat on the west face — carry 2L or more","Early-season snow in the approach couloir — ice axe and caution","Routefinding on the walk-off descent traps many parties after dark"],
   campOptions:[{name:"No camping — day climb only",distMi:0,elev:6200,note:"Car-to-car day climb. Start early to beat the heat.",gps:"N/A",stars:0}],
   segments:[{name:"TH → West Slabs Base",distKm:6.4,gainM:610,lossM:0,type:"trail"},{name:"The Slabs (~10 pitches)",distKm:0.8,gainM:252,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"Mount Olympus TH",lat:40.6478,lng:-111.7808,elev:6200,distMi:0,note:"Free parking, pit toilet."},{type:"Water",name:"Last Water",lat:40.67,lng:-111.772,elev:7200,distMi:2.1,note:"Carry 2L+ — the slab is dry and hot."},{type:"Junction",name:"West Slabs Gully",lat:40.685,lng:-111.772,elev:8200,distMi:3.8,note:"Scramble the gully to the base of the slab. Early-season snow."},{type:"Hazard",name:"Runout Slab",lat:40.687,lng:-111.769,elev:8700,distMi:4.2,note:"Long easy runouts — manage the exposure."},{type:"Summit",name:"Olympus Summit",lat:40.6888,lng:-111.7677,elev:9026,distMi:4.6,note:"Walk-off down the ridge — routefinding required."}],
   gpxPts:[[40.6478,-111.7808],[40.67,-111.772],[40.685,-111.772],[40.6888,-111.7677]],elevPts:[6200,7200,8200,9026],
   activity:[{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2024-07-15",tickType:"Lead",stars:5,condTags:["Dry","Perfect"],cond:{tempF:74,carToCar:"7 hr",snow:"None",water:"Dry — carry 2L+",bugs:"Light",trail:"Dry"},text:"Pure Wasatch classic. Simul-climbed most of it and pitched out the two 5.5 sections. The exposure is the whole game, not the difficulty. 7hrs car-to-car.",partners:["Riley N."]},{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",date:"2024-06-22",tickType:"Lead",stars:5,condTags:["Dry","Windy"],text:"Did it in approach shoes with a light rack. Start early — the west face turns into an oven by noon. The walk-off ridge is where people get lost.",partners:[]},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2023-09-28",tickType:"Follow",stars:3,condTags:["Cool","Dry"],text:"Fun but runout — a slip on the easy slab would be ugly. Bring a rope for the descent scrambling if you are not comfortable downclimbing.",partners:["Alex T."]}]},
  {id:"angels_chains",itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"Half day, round trip from the Grotto.",days:[{n:1,title:"Summit day (round trip from the Grotto)",gainFt:1500,lossFt:1500,hours:"3.5-5",miles:5,packLb:10,note:"Shuttle to the Grotto, switchbacks to Scout Lookout, then the exposed chained ridge to the summit. Permit required (recreation.gov lottery). Go early to beat heat and crowds; turn back if wet or stormy."}]},routeFt:500,trs:false,verif:{status:"verified",updated:"2024-10-18",confirms:23},mountainId:"angels",features:["exposed","scramble","ridge","committing"],name:"Chain Section",discipline:"scrambling",grade:"Class 3",diffRating:"Moderate",commitment:"Grade I",classic:true,pitches:0,gainM:453,distKm:3.4,lossM:0,avgPitchLength:0,season:"Year-round",rockType:"Navajo Sandstone",cover:"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=700&h=300&fit=crop",
   maxAngle:45,cruxGrade:"Class 3",driveMinSLC:270,rappels:null,pitchDetail:null,aspect:"South / E",sunNote:"Exposed sandstone fin takes full midday sun — brutally hot Jun–Aug. The chains radiate heat; go at dawn.",difficulty:{physical:2,technical:2,exposure:5,commitment:1,routefinding:1},gearTiers:{required:["Closed-toe footwear (no sandals)","3L water","NPS day-use permit"],recommended:["Gloves for the chains","Electrolytes for the heat"],optional:["Single trekking pole for Walter's Wiggles"]},beta:["Book the dawn permit window and start by 6am to have the chains nearly to yourself.","Never go up when the rock is wet or icy — that's where the fatal falls happen.","Three points of contact at the narrows; step aside at anchors to let faster parties pass."],
   desc:"One of America's most famous and most exposed day hikes, in the heart of Zion Canyon. Past the switchbacks of Walter's Wiggles, the route follows a narrow sandstone fin to the summit, with bolted chains to hold as the rock drops away on both sides to the canyon floor more than 1,000 ft below. It is Class 3 scrambling rather than technical climbing, but the exposure is serious and the sandstone turns slick when wet or crowded. A permit has been required since 2022 to manage the crowds.",
   approach:"From the Zion Visitor Center, take the park shuttle to The Grotto stop, cross the footbridge, and climb the West Rim Trail's paved switchbacks to Walter's Wiggles - 21 tight engineered switchbacks - up to Scout Lookout. From Scout Lookout the chained section begins: a half-mile sandstone spine with fixed chains and big exposure on both sides. A timed-lottery permit is required to go past Scout Lookout.",descent:"Reverse the chained spine to Scout Lookout, then descend the trail. The chains are more dangerous going down - you face out over the exposure while downclimbing polished rock. Move one at a time on the narrow sections, keep three points of contact, and wait out congestion rather than passing on the spine. Allow extra time on busy days; the chains bottleneck.",
   rack:["Good footwear (no sandals)","3L water","NPS permit","Gloves for chains"],permits:"Permit required year-round via recreation.gov lottery. $6 application (covers up to 6 people) + $3/person if awarded. Park entry $35/vehicle (7 days).",permitUrl:"https://www.nps.gov/zion/planyourvisit/angels-landing-hiking-permits.htm",
   hazards:["Fatal falls have occurred — do NOT attempt wet or icy","Extreme heat in summer","Crowds make chain section dangerous"],
   campOptions:[{name:"Watchman Campground",distMi:5,elev:3900,note:"NPS campground near VC. Reserve far ahead.",gps:"37.1990, -112.9869",stars:4}],
   segments:[{name:"Grotto → Scout Lookout",distKm:2.9,gainM:320,lossM:0,type:"trail"},{name:"Scout Lookout → Summit",distKm:0.5,gainM:133,lossM:0,type:"scramble"}],
   waypoints:[{type:"Trailhead",name:"The Grotto",lat:37.256,lng:-112.9502,elev:4300,distMi:0,note:"Free shuttle. Fill water here."},{type:"Water",name:"Emerald Pools Jct",lat:37.258,lng:-112.9498,elev:4400,distMi:0.3,note:"Last water source."},{type:"Junction",name:"Scout Lookout",lat:37.264,lng:-112.9487,elev:5350,distMi:1.8,note:"Chains begin. Turn back if wet/icy. Toilets."},{type:"Hazard",name:"Narrowest Section",lat:37.267,lng:-112.9484,elev:5650,distMi:2,note:"Single file. 3 points of contact."},{type:"Summit",name:"Angels Landing",lat:37.269,lng:-112.9481,elev:5790,distMi:2.1,note:"Register box. Descend carefully."}],
   gpxPts:[[37.256,-112.9502],[37.262,-112.949],[37.269,-112.9481]],elevPts:[4300,5100,5790],
   activity:[{user:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",date:"2024-06-20",tickType:"Summit",stars:5,condTags:["Dry","Hot","Crowded"],cond:{tempF:88,carToCar:"3.5 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry, crowded"},text:"6am start with permit — had chains to myself. By 9am the crowds were insane. Go early.",partners:[]},{user:"Nathan Barber",avatar:"https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=60&h=60&fit=crop&crop=face",date:"2024-10-15",tickType:"Summit",stars:5,condTags:["Perfect","Dry","Quiet"],text:"October is the move. Perfect temps, half the crowds, stunning fall light.",partners:[]}]},
  {id:"lcc_schoolroom",routeFt:330,trs:false,verif:{status:"community",updated:"2024-07-20",confirms:4},mountainId:"lcc_egg",features:["slab","face","friction","technical","balancy"],name:"Schoolroom",discipline:"rock",style:"Trad",grade:"5.6",diffRating:"Moderate",commitment:"Grade II",classic:true,pitches:3,gainM:259,distKm:1.6,lossM:0,avgPitchLength:35,season:"Apr–Oct",rockType:"Granite",cover:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=700&h=300&fit=crop",
   maxAngle:55,cruxGrade:"5.6",driveMinSLC:30,rappels:{count:3,lengthM:30},aspect:"South",sunNote:"South-facing granite warms fast — climbable on sunny winter days, but bakes by midday in summer. Best in morning shade in spring and fall.",difficulty:{physical:2,technical:3,exposure:2,commitment:2,routefinding:2},gearTiers:{required:["Single rack to #3","60m rope","Helmet","Belay device + 2 lockers"],recommended:["Extra slings for the slab","Approach shoes"],optional:["Small nuts for the horizontals"]},beta:["A perfect first multi-pitch — a great place to practice slab footwork and anchor building.","Trust your feet — it's friction climbing, not jugs.","Three single-rope rappels back down the line; check the anchors and your rope ends."],pitchDetail:[{n:1,grade:"5.4",lengthM:35,note:"Low-angle granite slab off the deck — easy friction to a bolted belay.",crux:false,comments:[{user:"Alex Torres",text:"Friction is way better than it looks here. Trust your feet and just walk it up.",date:"last month"}]},{n:2,grade:"5.6",lengthM:35,note:"The signature slab pitch. Smear up clean granite past the occasional bolt and gear in horizontals.",crux:true},{n:3,grade:"5.5",lengthM:30,note:"Easier slab and blocky steps to the top of the formation.",crux:false}],rappelDetail:[{n:1,lengthM:35,anchor:"2-bolt anchor",notes:"First rappel from the top of pitch 3, straight back down the slab to the pitch 2 bolted belay."},{n:2,lengthM:35,anchor:"Bolted belay",notes:"Continues down the signature slab pitch to the pitch 1 anchor."},{n:3,lengthM:30,anchor:"Bolted belay",notes:"Final rappel to the ground; check rope ends before pulling."}],
   desc:"The classic beginner multi-pitch of Little Cottonwood Canyon. Three pitches of low-angle granite slab on Gate Buttress, with bolted anchors and a famous middle slab — the Wasatch rite of passage for new multi-pitch and trad leaders.",
   approach:"From the Little Cottonwood park-and-ride, take the Gate Buttress climber's trail about 0.8 mi with 600 ft of gain - 30-40 min. Stay on the main trail to the base of the Schoolroom; many social trails branch off, so aim for the obvious left-facing corner system. Rockfall from parties above is possible on the approach slabs, so put your helmet on for the last few minutes.",descent:"Either rappel the route with three 30 m rappels from fixed and gear anchors, or scramble off the back of the buttress on 3rd-class terrain to the climber's trail. If rappelling, watch for rope-eating cracks, confirm each station before committing, and knot your rope ends.",
   rack:["Single rack to #3","60m rope","Helmet","Slings"],cams:[".3",".4",".5",".75","1","2","3"],permits:"None. Park at the LCC park-and-ride.",permitUrl:null,
   hazards:["Slab falls cause scrapes — climb in control","Afternoon thunderstorms make the slab dangerously slick","Watershed rules: no dogs, stay on the trail"],
   campOptions:[{name:"No camping — day climb only",distMi:0,elev:6800,note:"Day climb. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-ride → Gate Buttress",distKm:1.3,gainM:183,lossM:0,type:"trail"},{name:"P1–P3 Slab",distKm:0.3,gainM:76,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:6200,distMi:0,note:"Park here. Watershed rules apply."},{type:"Junction",name:"Gate Buttress Base",lat:40.574,lng:-111.762,elev:6800,distMi:0.8,note:"Route starts at the left edge of the slab."},{type:"Summit",name:"Top of Gate Buttress",lat:40.575,lng:-111.763,elev:7050,distMi:1,note:"Rappel anchors at the top."}],
   gpxPts:[[40.5719,-111.7569],[40.574,-111.762],[40.575,-111.763]],elevPts:[6200,6800,7050],
   activity:[{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=300&h=300&fit=crop&crop=face",date:"2026-06-09",tickType:"Redpoint",stars:5,condTags:["Dry","Perfect temps","Shady/cool","Bolts/anchors good","Approach dry"],text:"Perfect granite right now — cool and dry, friction was incredible in the morning shade. Rock dried out fast after last week's rain and the anchors are all in good shape.",partners:[],photos:["https://images.unsplash.com/photo-1522163182402-834f871fd851?w=400&h=300&fit=crop","https://images.unsplash.com/photo-1516592673884-4a382d1124c2?w=400&h=300&fit=crop"]},{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2024-05-18",tickType:"Lead",stars:5,condTags:["Dry","Perfect"],photos:["https://images.unsplash.com/photo-1551524559-8af4e6624178?w=400&h=300&fit=crop"],cond:{tempF:64,carToCar:"4 hr",snow:"None",water:"None on route",bugs:"Light",trail:"Dry"},text:"Took a newer leader up for their first multi-pitch. Perfect granite, mellow grades, bomber anchors. Ideal teaching route.",partners:["Sam R."]},{user:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2024-09-22",tickType:"Follow",stars:4,condTags:["Dry","Cool"],text:"Slab is all footwork — humbling if you're used to gym holds. Beautiful fall morning, shade until 11.",partners:["Alex T."]}]},
  {id:"lcc_mexican_crack",gearBeta:[{who:"Jordan Blake",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"Jun 15",note:"Two #2s and one #3 cover the crux hands. Anything bigger stays on your harness."}],routeFt:90,trs:true,verif:{status:"unverified",updated:"2023-09-15",confirms:1},mountainId:"lcc_crescent",features:["crack","finger-crack","vertical","pumpy","sustained"],name:"Mexican Crack",discipline:"rock",style:"Trad",grade:"5.9",diffRating:"Hard",commitment:"Grade I",classic:false,pitches:1,gainM:182,distKm:1.1,lossM:0,avgPitchLength:30,season:"Apr–Oct",rockType:"Granite",cover:"https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&h=300&fit=crop",
   maxAngle:88,cruxGrade:"5.9",driveMinSLC:30,rappels:{count:1,lengthM:30},aspect:"East",sunNote:"East-facing — morning sun, afternoon shade. Comfortable temps most of the day, spring through fall.",difficulty:{physical:3,technical:4,exposure:2,commitment:1,routefinding:1},gearTiers:{required:["Cams #.4–#2 (doubles)","60m rope","Helmet"],recommended:["Tape gloves","Extra #1 and #2 cams"],optional:["Nut set for the start"]},beta:["A Wasatch crack testpiece at the grade — get the hand jam dialed before you commit.","Double up #1 and #2 cams; the crack is uniform and eats them.","Lower or rappel off the bolted anchor — a single 30m rope reaches."],pitchDetail:[{n:1,grade:"5.9",lengthM:30,note:"A striking granite splitter — fingers to hands. Sustained jamming with good feet. Pure crack technique.",crux:true}],
   desc:"One of Little Cottonwood's most beloved single-pitch crack climbs. A clean granite splitter that runs from fingers to hands, demanding precise jamming the whole way — a benchmark for breaking into 5.9 trad.",
   approach:"From the LCC park-and-ride, take the Gate Buttress trail about 0.6 mi with 500 ft of gain - 25-30 min. The line is an obvious clean splitter; trend climber's-left at the upper junctions to reach its base. Helmet on for the last approach slabs.",descent:"A single 30 m rappel from the bolted anchor, or lower off if your belayer is attentive and the rope reaches - confirm the ends touch a ledge or the ground first. If you continue past the first pitch, plan the rappel line in advance.",
   rack:["Cams #.4–#2 doubles","60m rope","Helmet","Tape"],cams:[".4",".5",".75","1","2"],permits:"None. Park at the LCC park-and-ride.",permitUrl:null,
   hazards:["Watershed rules: no dogs, stay on the trail","The crack eats skin — tape up","Place gear early to protect the start"],
   campOptions:[{name:"No camping — day climb only",distMi:0,elev:6700,note:"Day climb. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-ride → Crag",distKm:1.0,gainM:152,lossM:0,type:"trail"},{name:"The Crack",distKm:0.1,gainM:30,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:6200,distMi:0,note:"Park here. Watershed rules apply."},{type:"Junction",name:"Crag Base",lat:40.5735,lng:-111.7605,elev:6700,distMi:0.6,note:"The splitter is obvious on the wall."},{type:"Summit",name:"Anchor Ledge",lat:40.5738,lng:-111.7608,elev:6800,distMi:0.65,note:"Bolted lower-off."}],
   gpxPts:[[40.5719,-111.7569],[40.5735,-111.7605],[40.5738,-111.7608]],elevPts:[6200,6700,6800],
   activity:[{user:"Jordan Blake",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2026-06-15",tickType:"Lead",stars:4,condTags:["A little dusty","Busy"],cond:"Good",text:"Popular on a Saturday — expect a short wait. The hands section is perfect once you brush the chalk off."},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2024-06-30",tickType:"Lead",stars:5,condTags:["Dry","Perfect"],cond:{tempF:70,carToCar:"3 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry"},text:"Textbook splitter. Doubled up 1s and 2s and ran it clean. Tape saved my hands. Classic for a reason.",partners:["Jordan P."]},{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",date:"2024-08-14",tickType:"Lead",stars:4,condTags:["Dry","Hot"],text:"Felt stout in the heat — go in the morning shade. Beautiful, uniform jams once you commit.",partners:[]}]},
  {id:"lcc_hellgate_optimist",sortOrder:1,topo:{photo:"https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&h=620&fit=crop",lines:[{label:"The Optimist",grade:"5.10c",color:"#f85149",start:[0.49,0.93],path:[[0.49,0.93],[0.5,0.81],[0.47,0.69],[0.52,0.57],[0.49,0.45],[0.53,0.33],[0.51,0.21],[0.52,0.1]],bolts:[[0.5,0.86],[0.49,0.73],[0.5,0.61],[0.51,0.49],[0.51,0.37],[0.52,0.25],[0.52,0.14]],anchor:[0.52,0.1]}]},routeFt:95,trs:false,verif:{status:"community",updated:"2024-06-30",confirms:3},mountainId:"lcc_hellgate",features:["overhang","steep","face","pumpy","jugs"],name:"The Optimist",discipline:"rock",style:"Sport",grade:"5.10c",diffRating:"Hard",commitment:"Grade I",classic:false,pitches:1,gainM:244,distKm:1.5,lossM:0,avgPitchLength:25,season:"Apr–Oct",rockType:"Granite",cover:"https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&h=300&fit=crop",
   maxAngle:100,cruxGrade:"5.10c",driveMinSLC:35,rappels:{count:1,lengthM:25},aspect:"South",sunNote:"South-facing and steep — catches sun most of the day. Great on cool spring and fall afternoons, hot at midday in summer.",difficulty:{physical:3,technical:3,exposure:2,commitment:1,routefinding:1},gearTiers:{required:["12 quickdraws","60m rope","Helmet","Belay device + locker"],recommended:["Stick clip for the first bolt"],optional:["Two extra draws to extend the crux clips"]},beta:["A pumpy intro to Hellgate steepness — keep moving between rests.","Stick-clip the first bolt; the start is committing off the deck.","Lower off the bolted chains — a 60m rope is plenty for the single pitch."],pitchDetail:[{n:1,grade:"5.10c",lengthM:25,note:"Steep, juggy climbing on positive edges through a bulge to a vertical headwall. Sustained but well-protected.",crux:true}],
   desc:"A popular first lead at Hellgate Cliffs — a steep, well-bolted single pitch that rewards momentum. Big holds through the overhang give way to a punchy vertical finish, a perfect introduction to the canyon's steeper sport climbing.",
   approach:"From the LCC park-and-ride, take the Hellgate trail about 1.0 mi with 750 ft of gain - 35-45 min, steep in places. Hellgate Cliffs sit high on the canyon's north side; follow the main climber's trail and skip the loose social shortcuts. The Optimist is the obvious steep bolted line on the main wall - rope up where the trail meets the rock.",descent:"Lower or do a single-rope rappel from the bolted anchor; the pitch is short enough that a 60 m rope lowers you cleanly, but check the ends. There is no walk-off - everyone comes down off the anchor.",
   rack:["12 quickdraws","60m rope","Helmet"],permits:"None. Park at the LCC park-and-ride.",permitUrl:null,
   hazards:["Watershed rules: no dogs, stay on the trail","Steep start — stick-clip to avoid a ground fall","Afternoon thunderstorms — the wall stays wet after rain"],
   campOptions:[{name:"No camping — day climb only",distMi:0,elev:7000,note:"Day climb. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-ride → Hellgate",distKm:1.4,gainM:229,lossM:0,type:"trail"},{name:"The Optimist",distKm:0.1,gainM:15,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:6200,distMi:0,note:"Park here. Watershed rules apply."},{type:"Junction",name:"Hellgate Base",lat:40.5748,lng:-111.7675,elev:6950,distMi:1,note:"Route is the obvious steep line with chains up high."},{type:"Summit",name:"Anchor Chains",lat:40.575,lng:-111.768,elev:7000,distMi:1.05,note:"Bolted lower-off."}],
   gpxPts:[[40.5719,-111.7569],[40.5748,-111.7675],[40.575,-111.768]],elevPts:[6200,6950,7000],
   activity:[{user:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2024-06-12",tickType:"Lead",stars:5,condTags:["Dry","Perfect"],cond:{tempF:68,carToCar:"4 hr",snow:"None",water:"None on route",bugs:"Light",trail:"Dry"},text:"My first lead at Hellgate. Big holds through the steep part, then a real fight up top. Stick-clipped the first bolt and felt way better.",partners:["Sam R."]},{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2024-09-03",tickType:"Lead",stars:4,condTags:["Dry","Warm"],text:"Fun warmup for the wall. Bakes in the afternoon sun — go early or wait for shade.",partners:[]}]},
  {id:"lcc_hellgate_tingey",sortOrder:2,routeFt:95,trs:false,verif:{status:"unverified",updated:"2024-05-12",confirms:1},mountainId:"lcc_hellgate",features:["overhang","pockets","steep","pumpy","powerful","sustained"],name:"Tingey's Terror",discipline:"rock",style:"Sport",grade:"5.12a",diffRating:"Expert",commitment:"Grade I",classic:false,pitches:1,gainM:244,distKm:1.5,lossM:0,avgPitchLength:28,season:"Apr–Oct",rockType:"Granite",cover:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=700&h=300&fit=crop",
   maxAngle:110,cruxGrade:"5.12a",driveMinSLC:35,rappels:{count:1,lengthM:28},aspect:"South",sunNote:"Steep, south-facing rock — the overhang gives some shade, but it's a sweaty climb in summer heat. Best in cool, dry conditions.",difficulty:{physical:4,technical:4,exposure:2,commitment:1,routefinding:1},gearTiers:{required:["14 quickdraws","60m rope","Helmet","Belay device + locker"],recommended:["Stick clip","Chalk and a brush for the crux pockets"],optional:["Kneepad for the rest before the crux"]},beta:["The canyon testpiece for breaking into 5.12 — a powerful pocket crux guards the chains.","Find the kneebar rest below the crux and shake out before committing.","Steep enough to be safe to fall on once you're past the first two bolts."],pitchDetail:[{n:1,grade:"5.12a",lengthM:28,note:"Overhanging pocket climbing builds to a powerful boulder-problem crux pulling into the headwall. Pure power-endurance.",crux:true}],
   desc:"One of Hellgate's proudest single pitches — steep, relentless pocket pulling through a bulging wall to a defining crux. A benchmark for canyon climbers stepping into the 5.12 grade.",
   approach:"Same approach as the rest of Hellgate: about 1.0 mi and 800 ft of gain from the LCC park-and-ride, 35-45 min up a steep climber's trail. Tingey's line is the steep wall just right of The Optimist, marked by its continuous bolt line through the bulges. Warm up on something easier first - this is a hard, powerful pitch.",descent:"Lower or single-rope rappel from the bolted anchor. No walk-off - come down off the chains, and double-check your knot and the rope ends before weighting the system on a tired redpoint burn.",
   rack:["14 quickdraws","60m rope","Helmet"],permits:"None. Park at the LCC park-and-ride.",permitUrl:null,
   hazards:["Watershed rules: no dogs, stay on the trail","Powerful, fingery moves — warm up thoroughly","Afternoon thunderstorms — descend if the rock gets wet"],
   campOptions:[{name:"No camping — day climb only",distMi:0,elev:7000,note:"Day climb. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-ride → Hellgate",distKm:1.4,gainM:229,lossM:0,type:"trail"},{name:"Tingey's Terror",distKm:0.1,gainM:15,lossM:0,type:"technical"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:6200,distMi:0,note:"Park here. Watershed rules apply."},{type:"Junction",name:"Hellgate Base",lat:40.5748,lng:-111.7675,elev:6950,distMi:1,note:"Steep wall right of The Optimist."},{type:"Summit",name:"Anchor Chains",lat:40.5751,lng:-111.7682,elev:7000,distMi:1.05,note:"Bolted lower-off."}],
   gpxPts:[[40.5719,-111.7569],[40.5748,-111.7675],[40.5751,-111.7682]],elevPts:[6200,6950,7000],
   activity:[{user:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&h=300&fit=crop&crop=face",date:"2026-06-14",tickType:"Lead",stars:5,condTags:["Dry / clean","Tacky"],cond:{},text:"Wall was bone dry and the crux felt tacky in the morning shade. Bring a stick clip for the first bolt. Rock quality is excellent, no loose holds noticed."},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2024-07-09",tickType:"Lead",stars:5,condTags:["Dry","Cool"],cond:{tempF:62,carToCar:"5 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry"},text:"Took three goes to link it. The kneebar rest is everything — without it the crux is a coin flip. So good once it goes.",partners:["Jordan P."]}]},
  {id:"lcc_twisted",sortOrder:1,routeFt:15,trs:false,verif:{status:"verified",updated:"2024-11-06",confirms:9},mountainId:"lcc_secret_garden",features:["technical","crimps","vertical","balancy"],name:"Twisted",discipline:"bouldering",grade:"V4",diffRating:"Moderate",commitment:"—",classic:false,pitches:0,gainM:12,distKm:0.3,lossM:0,avgPitchLength:0,season:"Year-round",rockType:"Granite",cover:"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=700&h=300&fit=crop",
   maxAngle:85,cruxGrade:"V4",driveMinSLC:30,rappels:null,pitchDetail:null,aspect:"South",sunNote:"Roadside granite on the sunny lower-canyon side — dries fast and catches winter sun, so it's often climbable on cold clear days. Bakes in midsummer; go early or wait for shade.",difficulty:{physical:2,technical:4,exposure:1,commitment:1,routefinding:1},gearTiers:{required:["Crash pad(s)","Spotter","Climbing shoes","Chalk"],recommended:["A second pad for the landing","Brush for the holds"],optional:["Skin tape"]},beta:["A quintessential LCC granite testpiece — it's all about body position, not power.","It feels impossible until you find the right feet; reset and try subtle position changes.","On the Copperhead Boulder, the first cluster you reach from the parking lot."],
   desc:"A Secret Garden landmark that most LCC boulderers have to reckon with sooner or later. It climbs a vertical face of the Copperhead Boulder where careful feet and good body position count for more than pulling hard, and it feels hard for V4.",
   approach:"From the LCC park-and-ride, walk about 0.2 mi up the Secret Garden boulder trail to the first cluster of granite blocks; the Twisted boulder sits on the left as the trail enters the talus. Carry your pads in - the landings are uneven granite. Use the park-and-ride, as roadside parking opposite the boulders gets ticketed by UDOT.",descent:"Top out and walk off the low-angle back side, or downclimb to your pads. Spot the top-out and clear any shifted pads before the final moves.",
   rack:["Crash pads","Spotter","Climbing shoes","Chalk"],permits:"None. Park at the LCC Park-and-Ride — UDOT tickets cars parked roadside opposite Secret Garden.",permitUrl:null,
   hazards:["Pad the landing well and use a spotter","Roadside parking gets ticketed — use the Park-and-Ride","Granite is slick when cold or damp; brush the holds"],
   campOptions:[{name:"No camping — roadside boulders",distMi:0,elev:5960,note:"Day session. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-Ride → Secret Garden",distKm:0.3,gainM:12,lossM:0,type:"trail"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:5960,distMi:0,note:"Park here. Roadside parking opposite the boulders gets ticketed."},{type:"Topout",name:"Twisted Boulder",lat:40.574,lng:-111.762,elev:6000,distMi:0.2,note:"Top out and walk off the back."}],
   gpxPts:[[40.5719,-111.7569],[40.574,-111.762]],elevPts:[5960,6000],
   activity:[{user:"Riley Park",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2026-06-11",tickType:"Send",stars:4,condTags:["Seeping after rain","Damp start"],cond:"Damp low",text:"First two moves were still wet from Tuesday storms but it dries fast above the roof. Give it a sunny morning."},{user:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",date:"2024-10-22",tickType:"Send",stars:5,condTags:["Dry","Cold","Crisp"],cond:{tempF:48,carToCar:"2 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry"},text:"Took me four sessions. It's pure body position — the day it clicked I barely felt the holds. Perfect crisp October temps.",partners:["Riley N."]},{user:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",date:"2024-11-05",tickType:"Send",stars:4,condTags:["Dry","Cold"],text:"Way harder than it looks for a V4. Don't muscle it — find the feet. Roadside so easy to lap.",partners:["Sam R."]}]},
  {id:"lcc_lances_dihedral",sortOrder:2,gearBeta:[{who:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",date:"Jun 17",note:"Doubles .5 to 2 and a single #3 was the perfect rack — left the #4 in the car and never missed it."},{who:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"May 30",note:"Long runouts up high; bring nerves more than extra cams. Nuts seated well in the thin seams."}],routeFt:15,trs:false,verif:{status:"community",updated:"2024-10-30",confirms:5},mountainId:"lcc_secret_garden",features:["dihedral","slab","technical","slopers","balancy"],name:"Lance's Dihedral",discipline:"bouldering",grade:"V6",diffRating:"Hard",commitment:"—",classic:false,pitches:0,gainM:12,distKm:0.3,lossM:0,avgPitchLength:0,season:"Year-round",rockType:"Granite",cover:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=700&h=300&fit=crop",
   maxAngle:80,cruxGrade:"V6",driveMinSLC:30,rappels:null,pitchDetail:null,aspect:"South",sunNote:"Sunny lower-canyon granite — dries quickly and is comfortable on cold, clear days. Seek shade in summer heat.",difficulty:{physical:3,technical:4,exposure:1,commitment:1,routefinding:1},gearTiers:{required:["Crash pad(s)","Spotter","Climbing shoes","Chalk"],recommended:["Extra pad for the sit-start","Brush"],optional:["Skin tape"]},beta:["A lot harder than it looks — the sit-start dihedral guards a tricky slab exit.","Established by Lance back in the late '80s; a Copperhead Boulder classic next to Twisted.","Trust the smears on the slab finish; it's technique, not power."],
   desc:"A Secret Garden classic on the Copperhead Boulder that looks easier than it is. Start sitting in the dihedral and work out onto a delicate slab that is much harder than its tidy lines let on — a benchmark V6 for the canyon.",
   approach:"From the LCC park-and-ride, about 0.2 mi up the Secret Garden trail into the boulder field; Lance's Dihedral is the prominent right-facing corner block a short scramble above the main cluster. Bring pads and a spotter - the base is sloping. Park at the park-and-ride; roadside spots opposite the boulders get ticketed.",descent:"Top out and walk off the back, or downclimb the easy side to your pads. Clear and re-stack pads under the top-out before committing to the finish.",
   rack:["Crash pads","Spotter","Climbing shoes","Chalk"],permits:"None. Park at the LCC Park-and-Ride — UDOT tickets cars parked roadside opposite Secret Garden.",permitUrl:null,
   hazards:["Awkward sit-start landing — stack pads and spot carefully","Roadside parking gets ticketed — use the Park-and-Ride","Slick when cold or damp; brush the holds"],
   campOptions:[{name:"No camping — roadside boulders",distMi:0,elev:5960,note:"Day session. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-Ride → Secret Garden",distKm:0.3,gainM:12,lossM:0,type:"trail"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:5960,distMi:0,note:"Park here. Roadside parking opposite the boulders gets ticketed."},{type:"Topout",name:"Lance's Boulder",lat:40.574,lng:-111.762,elev:6000,distMi:0.2,note:"Top out and walk off the back."}],
   gpxPts:[[40.5719,-111.7569],[40.574,-111.762]],elevPts:[5960,6000],
   activity:[{user:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face",date:"2026-06-17",tickType:"Onsight",stars:5,condTags:["Dry","Clean rock"],cond:"Excellent",text:"Granite was bone dry and the dihedral took gear beautifully. Doubles of mid cams were plenty."},{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",date:"2024-10-30",tickType:"Send",stars:5,condTags:["Dry","Cold"],cond:{tempF:45,carToCar:"3 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry"},text:"Classic sandbag. The dihedral feels secure then the slab exit shuts you down. So good. Cold granite climbs sticky.",partners:[]}]},
  {id:"lcc_copperhead",sortOrder:3,gearBeta:[{who:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"Jun 8",note:"Small stuff is key — offset nuts and 0.3/0.4 cams protect the runout. Skip the big bros."}],routeFt:15,trs:false,verif:{status:"community",updated:"2024-11-12",confirms:4},mountainId:"lcc_secret_garden",features:["overhang","crimps","powerful","dynamic"],name:"Copperhead",discipline:"bouldering",grade:"V9",diffRating:"Expert",commitment:"—",classic:false,pitches:0,gainM:12,distKm:0.3,lossM:0,avgPitchLength:0,season:"Year-round",rockType:"Granite",cover:"https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&h=300&fit=crop",
   maxAngle:115,cruxGrade:"V9",driveMinSLC:30,rappels:null,pitchDetail:null,aspect:"South",sunNote:"The steep copper-colored overhang on the sunny lower-canyon side — stays dry but needs cool temps for the small holds to feel sticky. Best on crisp fall and spring days.",difficulty:{physical:5,technical:4,exposure:2,commitment:1,routefinding:1},gearTiers:{required:["Crash pad(s)","Spotter","Climbing shoes","Chalk"],recommended:["Multiple pads for the overhang","Brush for the crimps"],optional:["Skin tape"]},beta:["Old-school late-'80s testpiece — overhanging crimps that demand finger strength.","Start with a left side-pull and a right crimp, fight through more crimps into bigger holds up high.","Bring cool temps and good skin; the crimps reward dry, cold conditions."],
   desc:"The problem the Copperhead Boulder is named for, and among the best hard lines in Secret Garden. It takes the overhanging, copper-tinted face on small crimps and big moves; first done in the late 1980s, it is still one of the canyon's most sought-after ticks.",
   approach:"From the LCC park-and-ride, about 0.2 mi up the Secret Garden trail to the Copperhead boulder, in the first group of blocks where the trail levels into the talus. Carry pads and bring a spotter - the landing is broken granite. Use the park-and-ride; UDOT tickets cars parked roadside opposite the boulders.",descent:"Top out and walk off the back of the boulder, or downclimb and drop to the pads. Spot the highball top-out and make sure pads are stacked and unshifted before you commit.",
   rack:["Crash pads","Spotter","Climbing shoes","Chalk"],permits:"None. Park at the LCC Park-and-Ride — UDOT tickets cars parked roadside opposite Secret Garden.",permitUrl:null,
   hazards:["Overhanging — swinging falls; stack pads and spot","Roadside parking gets ticketed — use the Park-and-Ride","Small crimps tear skin; tape and brush"],
   campOptions:[{name:"No camping — roadside boulders",distMi:0,elev:5960,note:"Day session. Watershed canyon — no camping or dogs.",gps:"N/A",stars:0}],
   segments:[{name:"Park-and-Ride → Secret Garden",distKm:0.3,gainM:12,lossM:0,type:"trail"}],
   waypoints:[{type:"Trailhead",name:"LCC Park-and-Ride",lat:40.5719,lng:-111.7569,elev:5960,distMi:0,note:"Park here. Roadside parking opposite the boulders gets ticketed."},{type:"Topout",name:"Copperhead Boulder",lat:40.574,lng:-111.762,elev:6000,distMi:0.2,note:"Top out and walk off the back."}],
   gpxPts:[[40.5719,-111.7569],[40.574,-111.762]],elevPts:[5960,6000],
   activity:[{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face",date:"2026-06-08",tickType:"Attempt",stars:3,condTags:["Loose blocks","Helmet recommended"],cond:"Caution",text:"Knocked a fridge-sized block loose on the second pitch — rope team below got lucky. Helmets on, test every hold."},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2024-11-12",tickType:"Send",stars:5,condTags:["Dry","Cold","Crisp"],cond:{tempF:38,carToCar:"4 hr",snow:"None",water:"None on route",bugs:"None",trail:"Dry"},text:"Project sent! Waited for a 38° day and the crimps finally felt positive. Powerful and old-school. Felt every bit of V9.",partners:["Alex T."]}]},
  {id:"bridalveil_falls",itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"Single climbing day, car-to-car.",days:[{n:1,title:"Climb day (car-to-car)",gainFt:1200,lossFt:1200,hours:"5-9",miles:2,packLb:22,note:"Short steep approach to the base. Climbs best after a sustained freeze; watch for sun on the upper pillar and falling ice from parties above. Belay out of the fall line; V-thread or walk-off to descend."}]},routeFt:365,trs:false,verif:{status:"community",updated:"2024-12-18",confirms:4},mountainId:"co_telluride",features:["steep","sustained","committing","exposed","remote"],name:"Bridalveil Falls",discipline:"ice",skills:["selfarrest","rappel"],grade:"WI5+",diffRating:"Hard",commitment:"Grade IV",classic:true,pitches:3,gainM:440,distKm:3.0,lossM:0,avgPitchLength:37,season:"Dec–Mar",rockType:"Waterfall ice",cover:"https://images.unsplash.com/photo-1605540436563-5bca919ae766?w=700&h=300&fit=crop",maxAngle:90,cruxGrade:"WI5+",driveMinSLC:360,rappels:{count:3,lengthM:60},aspect:"North",sunNote:"North-facing and deep in a box canyon — it stays cold and shaded, which is exactly what keeps the ice standing. Climb it on cold, stable days.",difficulty:{physical:4,technical:5,exposure:5,commitment:4,routefinding:2},gearTiers:{required:["Ice tools (pair)","Crampons","60m rope","6+ ice screws","Helmet"],recommended:["Stubby screws + screamers","V-thread tool & cord","Belay parka"],optional:["Spare picks","Snowshoes for the approach"]},beta:["Colorado’s tallest free-falling waterfall (365 ft) and its most famous ice climb — first led by Jeff Lowe & Mike Weiss in 1974.","Conditions swing wildly: anywhere from a straightforward WI5 to a chandeliered horror show. Get fresh beta in Telluride before committing.","The approach crosses serious avalanche terrain — check the CAIC San Juan forecast and time it for stability.","Closed to climbers for decades; reopened in 2008 after the base was transferred to the city. Respect the private land and power plant at the top.","Descent is by rappel — bring tat and a V-thread kit."],pitchDetail:[{n:1,grade:"WI4",lengthM:40,bolts:0,anchor:"V-thread / screws",note:"Lower-angle ice to gain the main flow — a good warm-up before it stands up.",crux:false,photos:[],comments:[{user:"Maya Chen",text:"Great warm-up pitch. Ice was plastic first thing in the morning, got dinner-plate-y by noon.",date:"Dec 2024"}]},{n:2,grade:"WI5",lengthM:40,bolts:0,anchor:"V-thread / screws",note:"Sustained vertical ice, often chandeliered. Manage your screws and your pump.",crux:false,photos:[]},{n:3,grade:"WI5+",lengthM:31,bolts:0,anchor:"V-thread / screws",note:"The crux headwall — the steepest, most fragile ice on the route to the top of the falls.",crux:true,photos:[]}],desc:"The mega-classic of the San Juans and one of the most coveted ice climbs in North America. Three pitches of sustained, often-chandeliered waterfall ice up Colorado’s tallest free-falling cascade, in a dramatic box-canyon setting above Telluride.",approach:"From the Pandora Mill gate at the east end of Telluride, follow the closed mining road and trail roughly 1.6 mi up the box canyon to the base of the falls - about 1 hour. The approach crosses runout from avalanche paths above, so check the CAIC forecast, go on a stable cold day, and move quickly through the exposed sections. The falls are unmistakable at the head of the canyon.",descent:"All descents are by rappel - there is no walking off the top in winter. Rappel the route from V-threads you build plus any fixed stations, backing up the first thread on each person down. Manage rope drag, keep the team out of the fall line, and watch for ice you knock onto the line below.",rack:["Ice tools","Crampons","60m rope","6–8 ice screws","V-thread kit","Helmet"],permits:"None to climb, but access is sensitive — the base sits on land transferred to the city in 2008. Do not climb the flows directly below the power plant (private).",permitUrl:null,hazards:["Serious avalanche exposure on the approach — check the CAIC San Juan forecast","Chandeliered / hollow ice and falling ice from parties above","Cold, committing position deep in a shaded box canyon","Rappel-only descent — bring tat and a V-thread tool"],campOptions:[{name:"Lodging in Telluride",distMi:1.8,elev:8750,note:"Most parties stay in town and approach in the morning. No camping at the base.",gps:"N/A",stars:0}],segments:[{name:"Pandora Gate → Falls Base",distKm:2.9,gainM:329,lossM:0,type:"trail"},{name:"The Falls (3 pitches)",distKm:0.1,gainM:111,lossM:0,type:"technical"}],waypoints:[{type:"Trailhead",name:"Pandora Mill Gate",lat:37.928,lng:-107.79,elev:8836,distMi:0,note:"Park at the winter gate; the road beyond is closed to vehicles."},{type:"Junction",name:"Avalanche Path",lat:37.924,lng:-107.78,elev:9400,distMi:1.0,note:"Cross avalanche terrain — assess conditions before continuing."},{type:"Summit",name:"Top of the Falls",lat:37.9192,lng:-107.77,elev:10279,distMi:1.8,note:"Top of the cascade by the historic power plant. Rappel to descend."}],gpxPts:[[37.928,-107.79],[37.924,-107.78],[37.9192,-107.77]],elevPts:[8836,9400,9900,10279],activity:[{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",date:"2024-12-18",tickType:"Lead",stars:5,condTags:["Cold","Fat ice"],cond:{tempF:14,carToCar:"6 hr",snow:"Stable",water:"Frozen",seepage:"Fat plastic ice — little seepage",freezing:"Below valley floor",bugs:"None",trail:"Packed"},text:"Fat and in — one of the best days of my life. Pitch 2 was chandeliered but the headwall was plastic. Watched the avalanche forecast all week before pulling the trigger.",partners:["Sam R."]},{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2023-02-04",tickType:"Follow",stars:4,condTags:["Brittle","Cold"],text:"Spicy and serious. The position is unreal but the ice was brittle and the approach had me on edge — real avalanche terrain. Go with someone who knows the snowpack.",partners:["Jeff L."]}]},
  {id:"octopussy",routeFt:165,trs:false,verif:{status:"community",updated:"2024-02-20",confirms:2},mountainId:"co_vail",features:["overhang","technical","committing","exposed","sustained"],name:"Octopussy",discipline:"mixed",skills:["selfarrest","rappel"],grade:"M8",diffRating:"Expert",commitment:"Grade III",classic:true,pitches:2,gainM:200,distKm:1.0,lossM:0,avgPitchLength:25,season:"Dec–Mar",rockType:"Limestone",cover:"https://images.unsplash.com/photo-1522163182402-834f871fd851?w=700&h=300&fit=crop",maxAngle:115,cruxGrade:"M8",driveMinSLC:340,rappels:{count:2,lengthM:70},aspect:"North",sunNote:"Tucked into the shaded East Vail amphitheater so the hanging ice curtain can form and hold. Cold, north-facing, and only in for part of the winter.",difficulty:{physical:5,technical:5,exposure:4,commitment:4,routefinding:3},gearTiers:{required:["Ice tools (pair)","Crampons","70m rope","5 ice screws","Cams #0.3 & #1","Helmet"],recommended:["Second 70m rope for the rappel","Alpine draws","Belay parka"],optional:["Spare picks","Knee pads for the figure-4s"]},beta:["The birthplace of modern mixed climbing — Jeff Lowe’s 1994 first ascent and the world’s first route graded M8.","Approached via The Seventh Tentacle (M7+, ~80 ft) of dry-tooling behind The Fang.","The crux is a ~15–20 ft chossy horizontal roof out to a free-hanging WI6 ice curtain that you turn on its front face.","Not a bolted sport-mixed route — it keeps a serious, trad feel; the fixed gear is old and the rock is poor.","A 70m rope barely reaches; bring two for the rappel. A #0.3 and #1 cam plus ~5 screws covers it."],pitchDetail:[{n:1,grade:"M7+",lengthM:24,bolts:2,anchor:"Bolts",note:"The Seventh Tentacle — steep dry-tooling up to a smear of ice behind The Fang. Belay at the bolts.",crux:false,photos:[],comments:[{user:"Jordan Park",text:"Steep dry-tooling but the hooks are positive. Get a good shake in before you commit to the ice smear.",date:"Feb 2025"},{user:"Riley Nguyen",text:"The two bolts felt spaced on lead. Bring a stubby screw if the ice behind The Fang is fat.",date:"Jan 2025"}]},{n:2,grade:"M8",lengthM:26,bolts:0,anchor:"V-thread / screws",note:"The roof: figure-4s and torquing out a horizontal limestone roof to a hanging WI6 curtain. Wild, exposed, and the whole point.",crux:true,photos:[]}],desc:"The most famous mixed climb in America and the route that launched dry-tooling. A short, ferocious objective in the East Vail amphitheater: dry-tool a chossy roof on poor fixed gear to reach and turn a free-hanging curtain of ice.",approach:"From the East Vail exit, a short steep hike of about 0.5 mi into the Designator amphitheater behind The Fang - roughly 15-20 min. Follow the climber's trail to the back of the amphitheater; Octopussy takes the roof-and-dagger line. Watch overhead hazard from the hanging daggers while you stage.",descent:"Two-rope rappel from the top of the curtain back down the line. Confirm the anchor and that both ends reach a safe stance, and avoid swinging into the dagger or knocking ice onto your belayer.",rack:["Ice tools","Crampons","70m rope (x2 for rappel)","~5 ice screws","Cams #0.3 & #1","Helmet"],permits:"None.",permitUrl:null,hazards:["Poor, chossy rock and old fixed pins of unknown age","Pendulum / swing potential on the exposed M4 traverse into the route","Falling ice off the hanging curtain","Cold, committing, and rarely in condition — partners and timing matter"],campOptions:[{name:"Lodging in Vail / East Vail",distMi:0.6,elev:8200,note:"Day objective from town. No camping at the amphitheater.",gps:"N/A",stars:0}],segments:[{name:"East Vail → Amphitheater",distKm:0.9,gainM:150,lossM:0,type:"trail"},{name:"Seventh Tentacle + Octopussy",distKm:0.1,gainM:50,lossM:0,type:"technical"}],waypoints:[{type:"Trailhead",name:"East Vail Pullout",lat:39.636,lng:-106.287,elev:8400,distMi:0,note:"Park at the East Vail exit; short steep approach into the amphitheater."},{type:"Junction",name:"Behind The Fang",lat:39.6315,lng:-106.292,elev:8900,distMi:0.5,note:"Base of The Seventh Tentacle, the approach pitch to Octopussy."},{type:"Summit",name:"Top of the Curtain",lat:39.6308,lng:-106.2932,elev:9056,distMi:0.6,note:"Top of the WI6 curtain. Two-rope rappel to descend."}],gpxPts:[[39.636,-106.287],[39.6315,-106.292],[39.6308,-106.2932]],elevPts:[8400,8650,8900,9056],activity:[{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face",date:"2026-06-18",tickType:"Redpoint",stars:5,condTags:["Dry","Cool temps"],cond:"Prime",text:"Sticky all afternoon — the crux felt a grade easier in the shade. Stick-clip the first bolt and you are off."},{user:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",date:"2024-02-20",tickType:"Lead",stars:5,condTags:["Thin","In condition"],cond:{tempF:18,carToCar:"5 hr",snow:"Stable",water:"Frozen",seepage:"Dagger bonded, clean hooking",freezing:"Well below the route",bugs:"None",trail:"Packed"},text:"A lifetime tick. The roof is every bit as wild as the old Jeff Lowe photos. Threw two figure-4s to reach the curtain. The rock is genuinely bad — respect the history and the seriousness.",partners:["Micah S."]}]},
  {id:"washington_column_sf",itinerary:{cal:"Calibrated for an average-fit party with prior experience for the discipline — your times and loads will vary.",totalNote:"2-day big wall (aid 5.8 C1).",days:[{n:1,title:"Fix to Dinner Ledge and haul",objective:"Establish the Dinner Ledge bivy and fix the Kor Roof so day 2 starts above the crux.",schedule:[{time:"7:00 AM",label:"Approach from the Ahwahnee",detail:"30-45 min 4th-class scramble to the base; rack up and flake ropes. Overnight needs a Yosemite wilderness permit."},{time:"8:00 AM",label:"Lead and haul Pitches 1-3",detail:"Aid and free to the top of Pitch 3; manage the haul bag and anchor transitions deliberately."},{time:"12:30 PM",label:"Set up the Dinner Ledge bivy",detail:"Hand-carry bags onto the ledge — a spacious, flat bivy with huge Half Dome views."},{time:"2:00 PM",label:"Fix the Kor Roof (P4) and P5",detail:"Lead the aid crux and leave the lines fixed, then jug back to the ledge for the night."},{time:"Evening",label:"Settle in on the ledge",detail:"Eat, hydrate, and rack for a pre-dawn move."}],gainFt:600,lossFt:0,hours:"6-10",miles:0.5,packLb:25,note:"Short approach, then aid and haul the first pitches to bivy on Dinner Ledge. Overnight on the wall needs a free Yosemite overnight permit. Manage haul bags and anchor transitions carefully."},{n:2,title:"Summit pitches and descent",objective:"Jug past the crux at first light, top out, and get off the North Dome Gully before dark.",schedule:[{time:"5:30 AM",label:"Wake and break camp",detail:"Eat, repack, clip in; move early to beat the heat and the queues."},{time:"6:30 AM",label:"Jug the fixed lines over the Kor Roof",detail:"Ascend yesterday’s ropes above the aid crux; haul or leave bivy gear depending on your descent plan."},{time:"8:00 AM",label:"Climb Pitches 6-10",detail:"Steady aid and free climbing; take care not to knock debris onto parties below."},{time:"12:00 PM",label:"Top of Pitch 10 / summit",detail:"Finish the loose Pitch 11 to the true summit, or stop at P10 — many skip the chossy last pitch."},{time:"1:00 PM",label:"Descend",detail:"Rappel the route (a single 70 m reaches the stations) or walk off the North Dome Gully — steep, sandy, exposed, and genuinely dangerous if you start it late or drop off too early."},{time:"4:00 PM",label:"Back at the base",detail:"Coil up and hike out; research the NDG line beforehand and never start it in the dark."}],gainFt:600,lossFt:1200,hours:"8-12",miles:1.5,packLb:30,note:"Climb the upper pitches to the top, then the North Dome Gully descent (loose, route-finding) back to the base. Close the system on every rappel."}]},routeFt:1200,trs:false,verif:{status:"community",updated:"2025-06-04",confirms:7},mountainId:"yos_wacolumn",features:["crack","sustained","committing","exposed","aid"],name:"South Face",discipline:"aid",skills:["rappel"],grade:"5.8 C1",diffRating:"Moderate aid",commitment:"Grade V",permits:"Yosemite wilderness permit required for any overnight on the wall (free; reserve via recreation.gov). Park entry $35/vehicle (7 days).",classic:true,pitches:11,gainM:516,distKm:1.4,lossM:0,avgPitchLength:33,season:"Apr–Oct",rockType:"Granite",cover:"https://images.unsplash.com/photo-1516592673884-4a382d1124c2?w=700&h=300&fit=crop",maxAngle:92,cruxGrade:"5.8 C1",driveMinSLC:600,rappels:{count:10,lengthM:60},aspect:"South",sunNote:"South-facing and sunny — it bakes in summer afternoons. Spring and fall are prime; start early and carry water for the heat.",difficulty:{physical:3,technical:3,exposure:5,commitment:5,routefinding:3},gearTiers:{required:["Aid rack: cams to #3, full nuts + offsets","2 aiders/etriers + daisies","Ascenders (jumars)","Haul bag + 60m haul line","Helmet"],recommended:["Bivy kit for Dinner Ledge (or portaledge)","Cam hooks","2-day water supply"],optional:["Light pin kit (rarely needed — it goes clean)","Wall hauling pulley"]},beta:["The classic first big wall in Yosemite and the busiest wall route in the Valley — a mix of free climbing and easy clean aid (C1).","FA Layton Kor & Chris Fredericks, September 1964; first freed by Matt Wilder in 2002 at about 5.12.","Most parties haul to Dinner Ledge (top of Pitch 3), fix Pitches 4–5, then blast to the top on day two.","Pitch 4 is the Kor Roof, the aid highlight; a short pendulum and thin nailing-turned-clean cracks define the upper wall.","If you free 5.10a most of the thin splitters go free; only a few sections truly need the ladders.","Descend by rappelling the route, or finish Pitch 11 and walk the North Dome Gully."],pitchDetail:[{n:1,grade:"5.8",lengthM:37,bolts:0,anchor:"Gear",note:"Right-facing 5.8 corner, then a traverse left across the slab to a belay ledge.",crux:false,photos:[]},{n:2,grade:"5.7",lengthM:33,bolts:0,anchor:"Gear",note:"Move left into a clean corner and climb to the next station.",crux:false,photos:[]},{n:3,grade:"5.6",lengthM:30,bolts:0,anchor:"Bolts (Dinner Ledge)",note:"Easier climbing to the big, plush Dinner Ledge — the standard bivy.",crux:false,photos:[]},{n:4,grade:"C1",lengthM:30,bolts:0,anchor:"Bolts",note:"The Kor Roof — clean aid out and over the roof on cams and nuts. The signature pitch.",crux:true,photos:[]},{n:5,grade:"5.7",lengthM:37,bolts:0,anchor:"Gear",note:"Mixed free and a touch of aid up cracks above the roof.",crux:false,photos:[]},{n:6,grade:"C1",lengthM:33,bolts:0,anchor:"Gear",note:"Thin, stopper-eating splitter — clean aid, or free it if you climb 5.10.",crux:false,photos:[]},{n:7,grade:"5.8",lengthM:33,bolts:0,anchor:"Gear",note:"Sustained free climbing up the headwall cracks.",crux:false,photos:[]},{n:8,grade:"5.6",lengthM:33,bolts:0,anchor:"Gear",note:"Lower-angle cracks and corners.",crux:false,photos:[]},{n:9,grade:"5.7",lengthM:33,bolts:0,anchor:"Gear",note:"More clean crack climbing toward the top.",crux:false,photos:[]},{n:10,grade:"5.8",lengthM:37,bolts:0,anchor:"Gear",note:"The final real pitch — a wild, exposed 5.8 to the rappel-the-route option.",crux:false,photos:[]},{n:11,grade:"5.4",lengthM:30,bolts:0,anchor:"Gear / walk-off",note:"Easy victory pitch to the summit if you continue over the top.",crux:false,photos:[]}],desc:"The most popular big-wall introduction in Yosemite Valley — about 1,200 ft and 11 pitches of granite at 5.8 C1, mixing free climbing with straightforward clean aid. A roof, a short pendulum, and a bivy on Dinner Ledge make it a true wall on a forgiving grade.",approach:"From the Valley floor near the Ahwahnee, hike up the climbers’ trail to the base of the South Face - about 30 min and 500 ft of gain. The route starts up obvious cracks and aid below Dinner Ledge; most parties fix the lower pitches or bivy on Dinner Ledge (top of Pitch 3). Haul bags make the talus approach awkward, so pack efficiently.",descent:"Rappel the route from fixed stations - about 10 rappels - or top out Pitch 11 and descend the North Dome Gully on foot. The rappels can be fiddly with a haul bag, and the North Dome Gully has its own loose, exposed downclimbing and routefinding. Either way, plan your descent before you commit high.",rack:["Cams to #3","Full nuts + offsets","2 aiders + daisies","Jumars","Haul bag + line","Helmet"],cams:[".3",".4",".5",".75","1","2","3"],permitUrl:"https://www.nps.gov/yose/planyourvisit/climbing.htm",hazards:["Rockfall and parties stacked above on a very busy wall","Heat and dehydration on the sunny south face — carry plenty of water","Hauling and jugging hazards for teams new to wall systems","Long rappel descent down the route — manage your ropes"],campOptions:[{name:"Dinner Ledge bivy",distMi:0.6,elev:4900,note:"Big, comfortable ledge atop Pitch 3 — the standard one-night bivy on the wall.",gps:"37.7440, -119.5560",stars:4},{name:"Camp 4 (Valley)",distMi:1.5,elev:4000,note:"Historic walk-in climbers’ campground in the Valley. First-come / reservation in season.",gps:"37.7425, -119.6030",stars:3}],segments:[{name:"Valley Floor → Base",distKm:0.8,gainM:150,lossM:0,type:"trail"},{name:"The Wall (11 pitches)",distKm:0.6,gainM:366,lossM:0,type:"technical"}],waypoints:[{type:"Trailhead",name:"Ahwahnee / Column Base TH",lat:37.743,lng:-119.566,elev:4000,distMi:0,note:"Park near the Ahwahnee; climbers’ trail to the base."},{type:"Junction",name:"Dinner Ledge",lat:37.744,lng:-119.556,elev:4900,distMi:0.6,note:"Top of Pitch 3 — the standard bivy ledge."},{type:"Summit",name:"Top of Route",lat:37.744,lng:-119.5553,elev:5912,distMi:0.9,note:"Rappel the route, or finish P11 and walk the North Dome Gully."}],gpxPts:[[37.743,-119.566],[37.744,-119.556],[37.744,-119.5553]],elevPts:[4000,4600,5300,5912],activity:[{user:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",date:"2025-06-04",tickType:"Lead",stars:5,condTags:["Dry","Classic"],cond:{tempF:72,carToCar:"2 days",snow:"None",water:"Carry 2 days",bugs:"Light",trail:"Dry"},text:"My first wall and I’ll never forget it. Hauled to Dinner Ledge, fixed two pitches, topped out the next morning. The Kor Roof is so much fun on clean aid. Busy but worth it.",partners:["Alex T."]},{user:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",date:"2024-09-22",tickType:"Lead",stars:4,condTags:["Hot","Crowded"],text:"Great intro to wall systems. The aid is genuinely C1 — never scary. Lost time behind a slow party and baked on the south face. Bring more water than you think.",partners:["Sean M."]}]}
]:[];
const areaHasChildren=id=>MOUNTAINS.some(m=>m.parentId===id);
function auditAreaData(){const out=[];const ids=new Set(MOUNTAINS.map(m=>m.id));const routed=new Set(ROUTES.map(r=>r.mountainId));
MOUNTAINS.forEach(m=>{if(m.parentId&&!ids.has(m.parentId))out.push('area "'+m.id+'" -> missing parent "'+m.parentId+'"');if(areaHasChildren(m.id)&&routed.has(m.id))out.push('area "'+m.id+'" holds BOTH sub-areas and routes');});
ROUTES.forEach(r=>{if(!ids.has(r.mountainId))out.push('route "'+r.id+'" -> unknown area "'+r.mountainId+'"');else if(areaHasChildren(r.mountainId))out.push('route "'+r.id+'" attaches to non-leaf area "'+r.mountainId+'"');});
if(out.length)console.warn("[area-tree] "+out.length+" MP-hierarchy issue(s):\n  "+out.join("\n  "));return out;}
try{if(import.meta&&import.meta.env&&import.meta.env.DEV)auditAreaData();}catch(e){}
/* SEED_CLIMBERS is a GUARD FIXTURE (check:match-percent scores compat() over it); the app reads only CLIMBERS, which is empty. */
//
// SECTION: CLIMBERS AND THE SIGNED-IN USER.
// `CLIMBERS` is other people, `ME` is the current user (App copies its state back onto `ME` each render;
// do not write to `ME` directly). `RISK_LEVELS` is the appetite for risk a climber can pick.
//
const SEED_CLIMBERS=[
  {id:1,online:true,name:"Alex Torres",username:"alextorres",instagram:"alex.sends",showName:true,age:28,location:"Salt Lake City, UT",lat:40.760,lng:-111.891,avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face",level:"Advanced",years:6,disciplines:["sport","trad","alpine","scrambling","ice"],sportGrade:"5.12b",tradGrade:"5.10d",boulderGrade:"V6",iceGrade:"WI4",bio:"Weekend warrior who lives for the Wasatch. Safety-first mindset — I never rush a climb.",philosophy:"Slow is smooth, smooth is fast.",verified:true,objectiveIds:["olympus_wf","kings_hf","octopussy"],hikingSpeedFtHr:1400,technicalSpeedFtHr:380,vehicle:"4WD Truck",gear:["60m dry rope","Full trad rack .1–4","Grigri","12 quickdraws","Helmet","Ice axes"],cams:[".1",".2",".3",".4",".5",".75","1","2","3","4"],certifications:["Wilderness First Responder","AMGA Top Rope","CPR/AED"],belayDevices:{grigri:"Expert",atc:"Expert"},communityVouches:12,routesLogged:89,vertYr:68000,daysYr:58,stats:{peaks:{life:24,yr:5},sends:{rock:{life:240,yr:34},sport:{life:170,yr:25},trad:{life:70,yr:9},alpine:{life:16,yr:4},ice:{life:22,yr:5},scrambling:{life:30,yr:6}},onsights:{rock:{life:54,yr:9},sport:{life:42,yr:7},trad:{life:12,yr:2}}},floatPlanEnabled:true,emergencyContact:"Maria Torres · (801) 555-0101",photos:["https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop"],riskTolerance:"moderate",resumePublic:true,
   vouches:[{from:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",route:"West Face, Mt Olympus",date:"2024-06-15",ratings:{belay:5,communication:5,punctuality:5,gear:5,fitness:5,safety:5},skills:["glacier","selfarrest"],text:"Alex caught a high-factor fall on P4 without flinching. Smooth, calm belay. Gear always organized. One of the safest partners I've ever had.",wouldClimbAgain:true},{from:"Jordan Park",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&h=60&fit=crop&crop=face",route:"Supercrack",date:"2023-10-08",ratings:{belay:5,communication:4,punctuality:5,gear:5,fitness:5,safety:5},skills:["rappel","navigation"],text:"Solid desert crack climber. Reads terrain well, communicates beta clearly. Punctual and prepared.",wouldClimbAgain:true}]},
  {id:2,online:false,name:"Maya Chen",username:"mayaclimbs",instagram:"maya.on.rock",facebook:"maya.chen.climbs",showName:false,age:31,location:"Ogden, UT",lat:41.223,lng:-111.974,avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=300&h=300&fit=crop&crop=face",level:"Expert",years:10,disciplines:["sport","trad","alpine","mountaineering","ice"],sportGrade:"5.13a",tradGrade:"5.11c",boulderGrade:"V8",iceGrade:"WI5",bio:"Sport, alpine, mountaineering, and ice. Looking for a serious partner to push limits.",philosophy:"Climbing is chess on rock.",verified:true,objectiveIds:["kings_hf"],availability:["weekends","weekday_pm"],hikingSpeedFtHr:1600,technicalSpeedFtHr:450,vehicle:"Subaru Outback",gear:["70m dry rope","18 quickdraws","Grigri","Ice axes","Crampons"],cams:[".2",".3",".4",".5",".75","1","2","3"],certifications:["AMGA Sport Instructor","Wilderness EMT","AIARE Level 2"],belayDevices:{grigri:"Expert",atc:"Expert"},communityVouches:24,routesLogged:156,vertYr:145000,daysYr:95,stats:{peaks:{life:52,yr:9},sends:{rock:{life:470,yr:58},sport:{life:330,yr:41},trad:{life:140,yr:17},alpine:{life:30,yr:7},mountaineering:{life:44,yr:8},ice:{life:40,yr:8}},onsights:{rock:{life:145,yr:19},sport:{life:110,yr:15},trad:{life:35,yr:4}}},floatPlanEnabled:true,emergencyContact:"Lin Chen · (801) 555-0202",photos:["https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop"],riskTolerance:"aggressive",resumePublic:true,
   vouches:[{from:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",route:"West Face, Mt Olympus",date:"2024-06-15",ratings:{belay:5,communication:5,punctuality:5,gear:5,fitness:5,safety:5},text:"Best partner I've ever climbed with. Bomber belay, soft catches. Double-checks knots, builds redundant anchors. Carries a full WFR kit and knows how to use it.",wouldClimbAgain:true}]},
  {id:3,online:true,name:"Sam Rivera",username:"samrivera",instagram:"sam.sends",showName:true,age:24,location:"Provo, UT",lat:40.233,lng:-111.658,avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&h=300&fit=crop&crop=face",level:"Intermediate",years:3,disciplines:["bouldering","sport"],sportGrade:"5.10a",tradGrade:"N/A",boulderGrade:"V4",bio:"Gym rat going outdoors. Safety-conscious. Always bring snacks and a first aid kit.",philosophy:"Every climb is a learning opportunity.",verified:false,objectiveIds:["olympus_wf","kings_hf","angels_chains","octopussy"],hikingSpeedFtHr:900,technicalSpeedFtHr:200,vehicle:"Sedan (carpool)",gear:["Harness","Helmet","ATC belay device","Climbing shoes","First aid kit"],cams:[],certifications:["Red Cross First Aid","Gym Belay Certified"],belayDevices:{atc:"Proficient",grigri:"Learning"},communityVouches:2,routesLogged:5,vertYr:9000,daysYr:28,stats:{peaks:{life:2,yr:1},sends:{bouldering:{life:46,yr:24},rock:{life:15,yr:9},sport:{life:15,yr:9},trad:{life:0,yr:0}},onsights:{bouldering:{life:9,yr:5},rock:{life:2,yr:1},sport:{life:2,yr:1},trad:{life:0,yr:0}}},floatPlanEnabled:false,emergencyContact:"Rosa Rivera · (801) 555-0303",photos:["https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop"],riskTolerance:"conservative",resumePublic:false,
   vouches:[{from:"Riley Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=60&h=60&fit=crop&crop=face",route:"Joe's Valley",date:"2024-05-10",ratings:{belay:3,communication:4,punctuality:4,gear:3,fitness:3,safety:4},text:"Enthusiastic and safety-aware — always asks questions. Solid belay for a newer climber. Still building multi-pitch experience.",wouldClimbAgain:true}]},
  {id:4,online:true,name:"Jordan Park",username:"jpark",showName:false,age:35,location:"Moab, UT",lat:38.573,lng:-109.549,avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face",level:"Advanced",years:12,disciplines:["trad","sport","alpine","mountaineering","scrambling","ice"],sportGrade:"5.11d",tradGrade:"5.11b",boulderGrade:"V5",iceGrade:"WI6",bio:"Desert trad climber and mountaineer. Crack technique specialist.",philosophy:"The desert teaches patience.",verified:true,objectiveIds:["kings_hf"],hikingSpeedFtHr:1300,technicalSpeedFtHr:420,vehicle:"4WD Van (can shuttle)",gear:["Full double trad rack .1–6","Big Bros","60m + 70m ropes","Satellite communicator"],cams:[".1",".2",".3",".4",".5",".75","1","2","3","4","5","6"],certifications:["AMGA Trad Guide","LNT Master Educator"],belayDevices:{atc:"Expert",grigri:"Expert"},communityVouches:31,routesLogged:203,vertYr:210000,daysYr:110,stats:{peaks:{life:128,yr:15},sends:{rock:{life:360,yr:28},trad:{life:215,yr:17},sport:{life:145,yr:11},alpine:{life:64,yr:9},mountaineering:{life:96,yr:13},ice:{life:65,yr:11},scrambling:{life:72,yr:8}},onsights:{rock:{life:79,yr:6},trad:{life:44,yr:3},sport:{life:35,yr:3}}},floatPlanEnabled:true,emergencyContact:"Kim Park · (801) 555-0404",photos:["https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop"],riskTolerance:"moderate",resumePublic:true,
   vouches:[{from:"Alex Torres",avatar:"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=60&h=60&fit=crop&crop=face",route:"Supercrack",date:"2023-10-08",ratings:{belay:5,communication:5,punctuality:5,gear:5,fitness:5,safety:5},text:"The gold standard of desert climbing partners. Systems immaculate. Ran a full safety brief before we left the car. Caught 5 falls, all bomber.",wouldClimbAgain:true}]},
  {id:5,online:false,name:"Riley Nguyen",username:"rileyn",instagram:"riley.alpine",showName:false,age:27,location:"Park City, UT",lat:40.646,lng:-111.498,avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&h=300&fit=crop&crop=face",level:"Intermediate",years:4,disciplines:["sport","bouldering","scrambling"],sportGrade:"5.11a",tradGrade:"N/A",boulderGrade:"V5",bio:"Training hard for Rifle. Loves long mountain days. Looking to get into trad.",philosophy:"Process over outcome.",verified:false,objectiveIds:["kings_hf","olympus_wf"],hikingSpeedFtHr:1100,technicalSpeedFtHr:290,vehicle:"SUV",gear:["60m rope","10 quickdraws","ATC","Crashpad","Trekking poles","Microspikes"],cams:[],certifications:["CPR/AED","Gym Belay Certified"],belayDevices:{atc:"Expert",grigri:"Proficient"},communityVouches:5,routesLogged:18,vertYr:22000,daysYr:46,stats:{peaks:{life:9,yr:4},sends:{rock:{life:60,yr:22},sport:{life:60,yr:22},trad:{life:0,yr:0},bouldering:{life:88,yr:31},scrambling:{life:18,yr:6}},onsights:{rock:{life:11,yr:5},sport:{life:11,yr:5},trad:{life:0,yr:0},bouldering:{life:18,yr:7}}},floatPlanEnabled:false,emergencyContact:"Lan Nguyen · (801) 555-0505",photos:["https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop"],riskTolerance:"moderate",resumePublic:false,
   vouches:[{from:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",route:"Joe's Valley",date:"2024-05-10",ratings:{belay:4,communication:4,punctuality:3,gear:4,fitness:4,safety:4},text:"Strong climber and a solid belayer. Fitness excellent — steady pace all day. Sometimes runs a bit late but worth waiting for.",wouldClimbAgain:true}]}
];
const CLIMBERS=DEMO_FILLERS?SEED_CLIMBERS:[];
const PRIVACY_CONTROLS_LIVE=false;
// Opt-IN demo gate. Unset — which is production — means the real Supabase session is the
// only way into the app (see realAuthGate in ClimbMatch.jsx). Set VITE_DEMO_AUTOLOGIN=true
// for seed-data browsing and for check:ui, which drives 17 screens and cannot sign in.
const DEMO_AUTOLOGIN=import.meta.env.VITE_DEMO_AUTOLOGIN==="true";
// LOGIN FIRST (owner, 2026-10-23): with the demo gate on, open on the real sign-in screen
// instead of walking straight in, and let a visitor choose "View as guest" there. Its own flag,
// set only in deploy.yml, so the browser guards that set VITE_DEMO_AUTOLOGIN still land in the app.
const LOGIN_FIRST=USE_DB&&DEMO_AUTOLOGIN&&import.meta.env.VITE_LOGIN_FIRST==="true";
const SHOW_COVERS=false;
const FILLER_CLIMBERS=DEMO_FILLERS?(()=>{
  const fh=(k,sd)=>{let x=Math.imul((k+1)^0x9e3779b9,2654435761)^Math.imul(sd+1,40503);x=Math.imul(x^(x>>>15),2246822519);x^=x>>>13;return (x>>>0);};
  const FN=["Avery","Jordan","Riley","Quinn","Morgan","Taylor","Sage","Drew","Parker","Reese","Skyler","Rowan","Emerson","Hayden","Finley","Dakota","Kai","Remy","Blake","Cameron","Devon","Frankie","Gray","Harper","Jules","Lane","Marlowe","Nico","Oakley","Phoenix","River","Shay","Tatum","Wren","Aspen","Bryce","Cedar","Ellis","Flynn","Hollis","Juno","Linden","Maren","Orion","Paloma","Reed","Sasha","Tobin","Vesper","Wilder"];
  const LN=["Stone","Cliff","Frost","Vance","Reyes","Okafor","Nakamura","Petrov","Singh","Costa","Lindqvist","Moreau","Haas","Delgado","Bauer","Ferro","Knox","Ramsey","Beck","Crane","Holt","Sato","Mendez","Novak","Bishop","Kane","Acosta","Ito","Vega","Roth","Lund","Diaz","Marsh","Fenn","Garza","Dunn","Hale","Bjork","Salas","Tran","Webb","Cano","Pike","Voss","Wynn","Yara","Ueda","Romero","Falk","Adeyemi"];
  const LOC=["Salt Lake City, UT","Ogden, UT","Provo, UT","Park City, UT","Sandy, UT","American Fork, UT","Logan, UT","Draper, UT","Lehi, UT","Heber City, UT"];
  const DSET=[["sport","trad"],["sport"],["bouldering"],["trad","bouldering"],["alpine","mountaineering"],["mountaineering","scrambling"],["ice","mixed"],["trad","alpine","ice"],["bouldering","sport","trad"],["alpine","ice","mountaineering","scrambling"]];
  const SP=["5.8","5.9","5.10a","5.10c","5.10d","5.11a","5.11b","5.11c","5.11d","5.12a","5.12b","5.12c","5.12d","5.13a","5.13b"];
  const TR=["5.7","5.8","5.9","5.10a","5.10b","5.10c","5.10d","5.11a","5.11b","5.11c","5.11d","5.12a"];
  const BO=["V1","V2","V3","V4","V5","V6","V7","V8","V9","V10","V11"];
  const IC=["WI2","WI3","WI3+","WI4","WI4+","WI5","WI6"];
  const RISK=["cautious","moderate","aggressive"];const LVLS=["Beginner","Intermediate","Advanced","Expert"];
  const isPeak=d=>d.includes("mountaineering")||d.includes("alpine")||d.includes("scrambling");
  const DISC_LBL={sport:DL.sport,trad:DL.trad,bouldering:DL.bouldering,alpine:DL.alpine,mountaineering:DL.mountaineering,ice:DL.ice,mixed:DL.mixed,scrambling:DL.scrambling};
  const LEVEL_BIO={Beginner:"Still building a base and stoked to learn from more experienced partners.",Intermediate:"Comfortable on moderate terrain and looking to push into harder routes.",Advanced:"Solid on committing terrain and always up for something bigger.",Expert:"Years of hard sends — dialed on nearly everything in the area."};
  const PHIL_BY_DISC={sport:"Send hard, clip smart.",trad:"Protect the pitch, trust the gear.",bouldering:"Every problem has a beta — find yours.",alpine:"The mountain decides the day, not the plan.",mountaineering:"Slow and steady gets you to the summit and back.",ice:"Respect the ice, respect the conditions.",mixed:"Patience on the tools, patience with the process.",scrambling:"Move efficient, move safe."};
  const VOUCH_TXT=["Reliable belay, always dialed in.","Solid partner — shows up prepared and communicates well.","Calm under pressure and great with gear.","Would rope up with them again without hesitation.","Attentive belayer, good eye for hazards.","Easygoing and safety-first on every pitch."];
  return Array.from({length:12},(_,k)=>{
    const disc=DSET[fh(k,1)%DSET.length];const rock=disc.includes("sport")||disc.includes("trad");const peak=isPeak(disc);const bould=disc.includes("bouldering");
    const routesLogged=16+fh(k,24)%185;
    const peaksLife=peak?fh(k,25)%55:fh(k,25)%8,peaksYr=peak?fh(k,26)%14:fh(k,26)%3;
    const sendsRockLife=fh(k,27)%260,sendsRockYr=fh(k,28)%40;
    const sendsBoulderLife=fh(k,31)%320,sendsBoulderYr=fh(k,32)%55;
    const onsightRate=0.15+(fh(k,48)%20)/100;
    const vertYr=6000+routesLogged*180+peaksYr*4800+fh(k,50)%18000;
    const daysYr=20+Math.floor(routesLogged/5)+peaksYr*2+fh(k,51)%30;
    const classics=fh(k,52)%4===0?1+fh(k,52)%4:0;
    const fname=FN[fh(k,2)%FN.length],lname=LN[fh(k,3)%LN.length];
    const level=LVLS[fh(k,9)%4];
    const communityVouches=fh(k,23)%18;
    const vouchCount=Math.min(communityVouches,4);
    const vouches=Array.from({length:vouchCount},(_,i)=>({from:FN[fh(k,60+i)%FN.length]+" "+LN[fh(k,61+i)%LN.length],avatar:"https://i.pravatar.cc/60?img="+(1+fh(k,62+i)%70),route:ROUTES[fh(k,63+i)%ROUTES.length].name,date:"2026-0"+(1+fh(k,64+i)%6)+"-"+(10+fh(k,65+i)%18),ratings:{belay:4+fh(k,66+i)%2,communication:4+fh(k,67+i)%2,punctuality:4+fh(k,68+i)%2,gear:4+fh(k,69+i)%2,fitness:4+fh(k,70+i)%2,safety:4+fh(k,71+i)%2},skills:[],text:VOUCH_TXT[fh(k,72+i)%VOUCH_TXT.length],wouldClimbAgain:true}));
    const sends={};
    if(rock)sends.rock={life:sendsRockLife,yr:sendsRockYr};
    // The sport and trad boards read their own buckets; `rock` stays as the sum so the
    // "All" board and anything still scoped to `rock` are unchanged.
    if(rock){const _sp=disc.includes("sport"),_tr=disc.includes("trad");const _sh=(_sp&&_tr)?(40+fh(k,48)%35)/100:(_sp?1:0);
      sends.sport={life:Math.round(sendsRockLife*_sh),yr:Math.round(sendsRockYr*_sh)};
      sends.trad={life:sendsRockLife-Math.round(sendsRockLife*_sh),yr:sendsRockYr-Math.round(sendsRockYr*_sh)};}
    if(bould)sends.bouldering={life:sendsBoulderLife,yr:sendsBoulderYr};
    if(disc.includes("alpine"))sends.alpine={life:fh(k,33)%24,yr:fh(k,34)%6};
    if(disc.includes("ice"))sends.ice={life:fh(k,35)%30,yr:fh(k,36)%7};
    if(disc.includes("mixed"))sends.mixed={life:fh(k,37)%18,yr:fh(k,38)%5};
    if(disc.includes("scrambling"))sends.scrambling={life:fh(k,39)%40,yr:fh(k,40)%9};
    if(disc.includes("mountaineering"))sends.mountaineering={life:fh(k,41)%20,yr:fh(k,42)%5};
    /* Their résumé's notable climbs. A filler had none, so its "23 climbs" chip and the profile's "View climbing résumé" opened a résumé reading "0 climbs · hasn't shared any climbs here" — the owner's "viewing others' résumé doesn't work" (2026-10-21). Drawn from seed routes in their own disciplines, with a style that discipline offers (no Solo). */
    const tkPool=ROUTES.filter(r=>disc.includes(catOf(r)));const tkN=Math.min(routesLogged,tkPool.length,4+fh(k,70)%5);
    const ticks=Array.from({length:tkN},(_,i)=>{const r=tkPool[(fh(k,71)+i)%tkPool.length];const st=(RESUME_STYLES[catOf(r)]||["Lead"]).filter(s=>s!=="Solo");return {routeId:r.id,date:(2022+fh(k,72+i)%4)+"-"+String(1+fh(k,80+i)%12).padStart(2,"0")+"-"+String(1+fh(k,90+i)%28).padStart(2,"0"),role:st[fh(k,100+i)%st.length],partner:null};});
    return {id:1000+k,name:fname+" "+lname,username:(fname+lname).toLowerCase(),showName:fh(k,55)%2===0,age:21+fh(k,4)%34,location:LOC[fh(k,5)%LOC.length],
      lat:40.76+((fh(k,6)%240)-120)/110,lng:-111.89+((fh(k,7)%240)-120)/95,avatar:"https://i.pravatar.cc/120?img="+(1+fh(k,8)%70),
      level,years:1+fh(k,10)%19,disciplines:disc,
      sportGrade:rock?SP[fh(k,11)%SP.length]:"N/A",tradGrade:(disc.includes("trad")||disc.includes("alpine"))?TR[fh(k,12)%TR.length]:"N/A",
      boulderGrade:disc.includes("bouldering")?BO[fh(k,13)%BO.length]:"N/A",iceGrade:disc.includes("ice")?IC[fh(k,14)%IC.length]:"N/A",
      bio:disc.map(d=>DISC_LBL[d]).join(" & ")+" climber based in "+LOC[fh(k,5)%LOC.length].split(",")[0]+". "+LEVEL_BIO[level],
      philosophy:PHIL_BY_DISC[disc[0]]||"Climbing is its own reward.",
      verified:fh(k,15)%3!==0,objectiveIds:[...new Set([ROUTES[fh(k,16)%ROUTES.length].id,ROUTES[fh(k,17)%ROUTES.length].id])],
      vehicle:"",gear:[],certifications:[],belayDevices:{},
      
      communityVouches,routesLogged,ticks,vertYr,daysYr,classics,
      stats:{peaks:{life:peaksLife,yr:peaksYr},sends,onsights:{rock:rock?{life:Math.round(sendsRockLife*onsightRate),yr:Math.round(sendsRockYr*onsightRate)}:{life:0,yr:0},sport:{life:Math.round((sends.sport&&sends.sport.life||0)*onsightRate),yr:Math.round((sends.sport&&sends.sport.yr||0)*onsightRate)},trad:{life:Math.round((sends.trad&&sends.trad.life||0)*onsightRate),yr:Math.round((sends.trad&&sends.trad.yr||0)*onsightRate)},bouldering:bould?{life:Math.round(sendsBoulderLife*onsightRate),yr:Math.round(sendsBoulderYr*onsightRate)}:{life:0,yr:0}}},
      floatPlanEnabled:false,emergencyContact:"",photos:[],riskTolerance:RISK[fh(k,43)%3],vouches,resumePublic:fh(k,44)%5!==0,hikingSpeedFtHr:700+fh(k,45)%1000,technicalSpeedFtHr:300+fh(k,46)%500,online:fh(k,47)%4===0};
  });
})():[];
const ALL_CLIMBERS=[...CLIMBERS,...FILLER_CLIMBERS];
const ME={id:0,online:true,name:"Nathan Barber",username:"nathanclimbs",instagram:"nathanclimbs",facebook:"nathan.barber.climbs",showName:false,age:26,location:"Salt Lake City, UT",lat:40.760,lng:-111.891,avatar:"https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&h=300&fit=crop&crop=face",level:"Intermediate",years:2,disciplines:["sport","scrambling"],sportGrade:"5.10c",tradGrade:"N/A",boulderGrade:"V3",bio:"Climbing enthusiast based in Salt Lake. Looking for partners across Utah.",philosophy:"Here to grow and meet incredible people.",verified:false,objectiveIds:["octopussy","lcc_hellgate_tingey","kings_hf","lcc_lances_dihedral"],/* App writes this each render: the MOUNTAIN objectives the partner row scores (null until it has). Declared so FullProfile.tsx can read it. */matchObjectiveIds:null,availWeek:["tue_pm","wed_pm","thu_pm","sat_am","sat_pm","sun_am","sun_pm"],hikingSpeedFtHr:950,technicalSpeedFtHr:220,vehicle:"Sedan",riskTolerance:"moderate",gear:["Harness","Shoes","Helmet","ATC"],cams:[".5",".75","1","2"],certifications:["Belay certified"],skills:["Sport lead","Scrambling","Gym-to-crag transition"],belayDevices:{atc:"Proficient",grigri:"Learning"},vouchesGiven:2,communityVouches:2,routesLogged:2,stats:{peaks:{life:2,yr:1},sends:{rock:{life:12,yr:8},sport:{life:12,yr:8},trad:{life:0,yr:0},scrambling:{life:5,yr:3}}},floatPlanEnabled:false,emergencyContact:"Pat Barber · (801) 555-0000",photos:["https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=280&fit=crop","https://images.unsplash.com/photo-1551632811-561732d1e306?w=400&h=280&fit=crop"],courses:[{name:"AIARE 1 — Avalanche Fundamentals",org:"Utah Avalanche Center",date:"2024-01"},{name:"Wilderness First Aid (WFA)",org:"NOLS",date:"2023-11"},{name:"CPR / AED",org:"American Red Cross",date:"2023-11"},{name:"Intro to Trad Anchors clinic",org:"Wasatch Mountain Club",date:"2023-06"},{name:"Gym Lead Belay Certification",org:"Momentum Indoor",date:"2023-03"}],ticks:[{date:"2024-09-22",routeId:"lcc_schoolroom",role:"Follow",partner:"Riley N."},{date:"2024-08-30",routeId:"lcc_twisted",role:"Sent",partner:null},{date:"2024-08-10",routeId:"lcc_hellgate_optimist",role:"Lead",partner:"Sam R."},{date:"2024-07-04",routeId:"kings_hf",role:"Summit",partner:null},{date:"2024-06-15",routeId:"lcc_mexican_crack",role:"Follow",partner:"Maya C."},{date:"2024-05-02",name:"Pentapitch, Lower Tier",area:"Little Cottonwood",grade:"5.6",kind:"Trad",role:"Lead",partner:null},{date:"2023-10-08",routeId:"angels_chains",role:"Scramble",partner:"Sam R."},{date:"2023-08-20",name:"Mount Timpanogos (Timpooneke)",area:"Wasatch",grade:"Class 1",kind:"Scrambling",role:"Lead",partner:"WMC group"}],pyramid:{rock:{"5.6":4,"5.7":6,"5.8":7,"5.9":5,"5.10":3},boulder:{"V0":8,"V1":6,"V2":5,"V3":3,"V4":1}},conditioning:"Gym bouldering 3×/week, hangboard 2×/week, trail running for endurance, plus weekend climbing days.",vouches:[{from:"Maya Chen",avatar:"https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=60&h=60&fit=crop&crop=face",route:"Schoolroom Direct",date:"2024-09-22",ratings:{belay:5,communication:5,punctuality:5,gear:4,fitness:4,safety:5},skills:["transitions"],text:"Solid follow on Schoolroom — attentive belay and always ready with the right piece. Would climb with Nathan again anytime.",wouldClimbAgain:true},{from:"Sam Rivera",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=60&h=60&fit=crop&crop=face",route:"The Optimist",date:"2024-08-10",ratings:{belay:5,communication:4,punctuality:5,gear:5,fitness:4,safety:5},skills:["tradlead"],text:"Led The Optimist clean and kept a calm, clear head on the sharp end. Communicative and safety-minded the whole day.",wouldClimbAgain:true}]};
/* SEED_ME: a GUARD FIXTURE copy of the demo climber, taken before the blanking below (check:match-percent, check:units). The app never reads it. */
const SEED_ME=Object.assign({},ME);
/* NO EXAMPLE CLIMBER (owner note 2026-11-26: "Remove examples seeded everything from the app. Only keep database stuff now").
   With the samples off, the account nobody is signed in to is EMPTY, exactly as the sign-in reset in App leaves a new
   account: a guest is not shown the demo climber's name, grades, objectives, vouches or resume as theirs. */
if(!DEMO_FILLERS)Object.assign(ME,{name:"",username:"",instagram:"",facebook:"",age:undefined,location:"",lat:undefined,lng:undefined,avatar:"",level:undefined,years:undefined,disciplines:[],sportGrade:undefined,tradGrade:undefined,boulderGrade:undefined,bio:"",philosophy:"",verified:false,objectiveIds:[],availWeek:[],availability:[],hikingSpeedFtHr:undefined,technicalSpeedFtHr:undefined,vehicle:"",riskTolerance:undefined,gear:[],cams:[],certifications:[],skills:[],belayDevices:{},vouchesGiven:0,communityVouches:0,routesLogged:0,stats:{},floatPlanEnabled:false,emergencyContact:"",photos:[],photoAlts:{},courses:[],ticks:undefined,pyramid:undefined,conditioning:"",vouches:[],reliability:null});
const _PYR={1:{rock:{"5.9":8,"5.10":14,"5.11":18,"5.12":7},boulder:{"V2":6,"V3":8,"V4":7,"V5":4,"V6":2}},2:{rock:{"5.10":20,"5.11":28,"5.12":22,"5.13":6},boulder:{"V4":10,"V5":12,"V6":8,"V7":5,"V8":2}},3:{rock:{"5.7":3,"5.8":4,"5.9":3,"5.10":1},boulder:{"V0":5,"V1":4,"V2":3,"V3":2,"V4":1}},4:{rock:{"5.8":14,"5.9":22,"5.10":34,"5.11":20},boulder:{"V1":8,"V2":10,"V3":9,"V4":6,"V5":3}},5:{rock:{"5.8":5,"5.9":8,"5.10":7,"5.11":3},boulder:{"V2":6,"V3":7,"V4":4,"V5":2}}};
SEED_CLIMBERS.forEach(c=>{if(_PYR[c.id])c.pyramid=_PYR[c.id];});
const RISK_LEVELS=[{id:"conservative",label:"Conservative",icon:"shield",color:C.green,bg:C.greenBg,desc:"I prefer to turn back early when conditions are uncertain. Summit is a bonus, not the goal."},{id:"moderate",label:"Moderate",icon:"balance",color:C.blue,bg:C.blueBg,desc:"I assess conditions on the day. I can push through minor discomfort but have clear personal limits."},{id:"aggressive",label:"Aggressive",icon:"fire",color:C.amber,bg:C.amberBg,desc:"I'm summit-focused and comfortable managing significant risk. I'll have an explicit conversation about expectations."}];
const PRE_QS=[{id:"physical",category:"Fitness",question:"How do you feel about your fitness for this route?",options:["Great shape — well within my fitness","Moderately prepared — a challenge but ready","Some concerns — want to discuss pacing","Not confident about my fitness"]},{id:"gear",category:"Gear",question:"Do you have all required gear in good condition?",options:["Yes — all checked and ready","Mostly — one or two items to sort","Need to borrow or acquire some gear","Significant gear gaps — need discussion"]},{id:"experience",category:"Experience",question:"How does your experience match this route?",options:["Climbed this or very similar before","Relevant experience, feel prepared","Will push my level — want guidance","At/beyond my experience — need a leader"]},{id:"communication",category:"Team",question:"How will you communicate if you're struggling?",options:["Speak up immediately and directly","Probably, but sometimes need prompting","Hard to voice concerns — appreciate check-ins","Tend to push through rather than speak up"]}];
// Do we know where the user is? A function, not a constant: ME is mutated in place on
// sign-in, so a value captured at module load would be stale.
//
// distMiles is raw arithmetic, so an unknown origin yields NaN — and every NaN comparison
// is false. That makes each distance filter silently pick a side by nothing more than which
// way its operator points: `dist > max` keeps everything (the filter quietly stops filtering)
// while `dist <= max` drops everything (an unexplained empty list). Both while the control
// still reads "Within 50 mi". Displays were already safe — uDistMi runs isNaN and renders "—".
//
// So every distance filter is gated on this: with no location the filter is not applied at
// all, and the UI says why, rather than inventing an answer in either direction.
const haveMyLoc=()=>ME&&ME.lat!=null&&ME.lng!=null;
//
// SECTION: PARTNER MATCHING AND RELIABILITY.
// `gn` turns a grade into a number, `compatParts` scores each term separately, and `compat` returns the
// final 20-99 score. `compatWhy` explains that score in words.
//
function distMiles(a,b){const R=3958.8,dLat=(b.lat-a.lat)*Math.PI/180,dLon=(b.lng-a.lng)*Math.PI/180;const x=Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLon/2)**2;return R*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
function rapStr(v){if(v==null)return null;if(typeof v==="object"){const n=v.count!=null?v.count:null;const len=v.lengthM!=null?v.lengthM+"m":(v.lengthFt!=null?v.lengthFt+"ft":(v.length!=null?v.length:null));if(n!=null&&len)return n+" × "+len;if(n!=null)return String(n);if(len)return len;return null;}return String(v);}
function gn(g){if(!g)return 7.5;const m=g.match(/5\.(\d+)([a-d]?)/);if(m)return parseInt(m[1])+(m[2]?("abcd".indexOf(m[2])+1)/4:0.5);const wi=g.match(/(?:WI|AI)\s*(\d+(?:\.\d+)?)/i);if(wi)return 6+parseFloat(wi[1]);const mx=g.match(/M\s*(\d+(?:\.\d+)?)/i);if(mx)return 7+parseFloat(mx[1])*0.6;const aid=g.match(/[AC]\s*(\d)/i);if(aid)return 8+parseInt(aid[1]);return 7.5;}
/* A real `profiles` row carries name, bio, location, grades and disciplines — and NOTHING
   else this function reads. It has no objectiveIds, no availability, no hikingSpeedFtHr, no
   verified flag. Two consequences, both fixed here rather than papered over at the call site:
   (1) the raw .filter() calls below threw on any profile-shaped partner, and
   (2) `hikingSpeedFtHr||1000` on BOTH sides made the difference 0, i.e. it awarded the FULL
       pace bonus for two people who never told us their pace — inventing agreement out of
       two absences, the same shape as the hashed availability that was removed in #529.
   Unknown inputs now score a neutral partial and are counted, so a caller can say how much
   of the score is actually known instead of implying a confident match. */
/* RELIABILITY (0519, owner 2026-11-23): did they show up, on time, or bail. ONE record per climber, from what crewmates
   reported after crew trips (reliability_of_users: revealed, undisputed, one outcome per trip), and NOTHING else: vouch
   stars left this record on 2026-12-09 (owner), because a climber can now hide a vouch they received, and this is the one
   figure on a profile its owner cannot shape. A real climber's record arrives as `c.reliability` from useReliabilityOf; an
   example climber has no crew trips, so no record. null = nothing on record, which is UNKNOWN -- never a bad record. Shown as COUNTS (reliabilityText); the trust score was removed on 2026-10-21 and must not come back as a
   number on a profile. */
function relRecordOf(c){if(!c)return null;var r=c.reliability;return r&&typeof r==="object"&&Number(r.trips)?r:null;}
/* 0..1, or null for no record. Each trip is worth what it was -- on time 1, cancelled with notice 0.9, late 0.75, cancelled
   at the last minute 0.35, did not show 0. Pulled toward
   0.85 by two imaginary trips, so one bad day cannot sink a short record and a long record speaks for itself. */
const REL_PRIOR=0.85;/* what a typical climber's record reads: the rate a short record is pulled toward, and the rate a climber with NO record counts at (owner 2026-11-24 re-audit: at the neutral half, 3 no-shows in 5 trips read the same as a brand-new climber). */
function relRate(rec){if(!rec)return null;var t=Number(rec.trips)||0;if(!t)return null;var credit=(Number(rec.onTime)||0)+(Number(rec.cancelledEarly)||0)*0.9+(Number(rec.late)||0)*0.75+(Number(rec.cancelledLate)||0)*0.35;return (credit+2*REL_PRIOR)/(t+2);}
/* THE TRIP-REPORT WINDOW, the server's own rule (0523/0525): the date at UTC-12, which is never ahead of any climber's
   local date, from the trip's day to 14 days after. The alert, the crew card, Past crews and the sheet all read THIS,
   so none of them opens before the server will take a report, or says "closed" while it is still open (review 2026-11-24). */
function tripToday(){return localYmd(new Date());}
/* The day is LOCKED (0525) over the same window (0527). */
function tripDayLocked(day){return tripReportsOpen(day);}
function tripReportsOpen(day){if(!day)return false;var d=String(day).slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;var e=new Date(d+"T00:00:00Z");e.setUTCDate(e.getUTCDate()+14);var t=tripToday();return t>=d&&t<=e.toISOString().slice(0,10);}
/* The record in plain counts: "Showed up for 9 of 10 crew trips · 1 cancelled last minute". */
function reliabilityText(rec){if(!rec)return null;var t=Number(rec.trips)||0;var parts=[];if(t){var sh=(Number(rec.onTime)||0)+(Number(rec.late)||0);parts.push("Showed up for "+sh+" of "+t+" crew trip"+(t===1?"":"s"));var ex=[[rec.late,"late"],[rec.cancelledEarly,"cancelled with notice"],[rec.cancelledLate,"cancelled last minute"],[rec.noShow,"didn’t show"]].filter(function(x){return Number(x[0])>0;}).map(function(x){return Number(x[0])+" "+x[1];});parts=parts.concat(ex);}return {trips:parts.length?parts.join(" · "):null};}
/* MATCH % — every term is BOUNDED, and COMPAT_MAX is DERIVED from these rather than written
   down beside them. Two terms used to be uncapped (shared disciplines x16, shared objectives
   x14) under a Math.min(99,...) ceiling, so the bounded terms alone summed to 78 of 99 and a
   climber with a broad profile saturated before grade contributed anything: 5.6 and 5.14a both
   read 99% against the same person, and 16 of 30 seed pairs sat on the ceiling. The clamp was
   doing the work the blend was advertised to do.
   DISC is deliberately a YES/NO: the 4th shared discipline does not make somebody a better
   partner than the 3rd. WHERE (shared objectives OR listed areas, one term since 2026-11-23)
   keeps a little count-sensitivity (a second shared objective adds, a tenth does not). Change a
   weight here and the rescale follows it automatically. */
const CMAX_DISC=16,CMAX_GRADE=28,CMAX_WHERE=24,CMAX_VERIF=8,CMAX_PACE=10,CMAX_AVAIL=12,/* 24, not 12 (owner 2026-11-24, re-audit): at 12, split across both climbers, a partner with 20 no-shows read 84% against 87% for 20 on time -- a factor in name only. At 24 the same two read about 13 points apart. */CMAX_REL=24;
const COMPAT_BASE=20,COMPAT_TOP=99,COMPAT_MAX=COMPAT_BASE+CMAX_DISC+CMAX_GRADE+CMAX_WHERE+CMAX_VERIF+CMAX_PACE+CMAX_AVAIL+CMAX_REL;
/* compat()'s TERMS, one row each, so the profile can say WHY two climbers match (a "How you match" checklist) from the SAME
   arithmetic that produces the number: compat() is the rescaled sum of these rows' `pts`. A second copy of the rules for the
   explanation would agree with itself whatever the score did. `known:false` = a side did not supply it (scored neutral or zero). */
function compatParts(a,b){a=a||{};b=b||{};var P=[];/* ONE RULE FOR A BLANK (owner, 2026-11-23): a term either side left blank scores HALF its maximum -- neither for the match nor against it -- and is counted unknown, so the "limited info" gate can hide the % when too much is blank. It used to be half for grade and pace, a third for availability and NOTHING for disciplines, objectives and areas, so which field you left blank decided the score. */var _ad=Array.isArray(a.disciplines)?a.disciplines:[],_bd=Array.isArray(b.disciplines)?b.disciplines:[];var _sd=_ad.filter(x=>_bd.includes(x));var _dk=!!(_ad.length&&_bd.length);P.push({k:"disc",max:CMAX_DISC,pts:_dk?(_sd.length?CMAX_DISC:0):CMAX_DISC/2,known:_dk,shared:_sd,mineSet:!!_ad.length,theirsSet:!!_bd.length});const g2=g=>{const m=g&&String(g).match(/5\.(\d+)([a-d]?)/);if(!m)return 0;var n=parseInt(m[1]),li=m[2]?"abcd".indexOf(m[2]):1;/* ONE STEP PER NUMBER GRADE up to 5.9, then one per letter (2026-11-23). Everything 5.8 and below used to share a single step, so 5.6 sat two steps from 5.10a and read "Close in grade" beside a full-marks grade term. The top had the same defect: 5.13 and up were one step, so 5.13a read "Same grade" as 5.14d; they now step by letter like 5.10 to 5.12. The spacing from 5.9 to 5.12 is unchanged, so only pairs with a grade below 5.9 or above 5.12 score differently. Never 0: that means "no grade". */return n<=9?n+1:11+(n-10)*4+li;};const v2=g=>{const m=g&&String(g).match(/V(\d+)/i);return m?parseInt(m[1])+1:0;};/* ICE, MIXED AND AID LADDERS (owner, 2026-11-23): two steps a number grade and one for a "+", so WI3 to WI5 is a "Some grade gap" and WI2 to WI4+ is "Far apart" -- a number grade on these ladders is a bigger jump than a YDS letter. Never 0. */const _lad=re=>g=>{const m=g&&String(g).match(re);return m?parseInt(m[1])*2+(m[2]?1:0)+1:0;};const wi2=_lad(/(?:WI|AI)\s*(\d+)\s*(\+)?/i),mx2=_lad(/\bM\s*(\d+)\s*(\+)?/i),ad2=_lad(/\b[AC]\s*(\d)\s*(\+)?/i);/* A grade of each KIND: the profile column (sport, trad, boulder) or the climb_grades entry (alpine, ice, mixed, aid -- 0237). Ice, alpine, mixed and aid grades used to be read by nothing here, so a climber who listed only an ice grade always read "Grade: not comparable" (compat audit 2026-11-23). */const _gk=(c,k)=>{var v=c[k+"Grade"];if(v&&v!=="N/A"&&v!=="-")return v;var e=c.climbGrades&&c.climbGrades[k];v=e&&e.grade;return (v&&v!=="N/A"&&v!=="-")?v:null;};const _KINDS=[["sport",g2,"sport"],["trad",g2,"trad"],["alpine",g2,"alpine"],["ice",wi2,"ice"],["mixed",mx2,"mixed"],["aid",ad2,"aid"],["boulder",v2,"bouldering"]];/* LIKE WITH LIKE: sport against sport, ice against ice -- the closest kind both climbers set. Taking each side's first rope grade compared one climber's SPORT grade with the other's TRAD grade: a 5.11a sport / 5.10a trad leader read "Far apart in grade" from a 5.9 trad leader one step below their trad grade (compat audit 2026-11-18). A cross comparison is the fallback only between the YDS kinds (sport, trad, alpine), when the two share no kind. */const _yp=(function(){var c=[];_KINDS.forEach(function(k){var ma=_gk(a,k[0]),mb=_gk(b,k[0]);var x=k[1](ma),y=k[1](mb);if(x&&y)c.push({x:x,y:y,m:ma,t:mb,kind:k[2]});});if(c.length)return c.sort(function(p,q){return Math.abs(p.x-p.y)-Math.abs(q.x-q.y);})[0];var _yo=c2=>{var r=null;["sport","trad","alpine"].some(function(k){var v=_gk(c2,k);if(g2(v)){r=v;return true;}return false;});return r;};var ya=_yo(a),yb=_yo(b);return (ya&&yb)?{x:g2(ya),y:g2(yb),m:ya,t:yb,kind:null}:null;})();P.push({k:"grade",max:CMAX_GRADE,pts:_yp?Math.max(0,CMAX_GRADE-Math.abs(_yp.x-_yp.y)*3):CMAX_GRADE/2,known:!!_yp,gap:_yp?Math.abs(_yp.x-_yp.y):null,mine:_yp?_yp.m:null,theirs:_yp?_yp.t:null,kind:_yp?_yp.kind:null,mineSet:_KINDS.some(k=>!!k[1](_gk(a,k[0]))),theirsSet:_KINDS.some(k=>!!k[1](_gk(b,k[0])))});/* WHERE YOU CLIMB is ONE term (owner, 2026-11-23): shared mountain objectives OR the same listed area (0300). They were two terms, so a crag climber -- who never saves a mountain objective, since crag-route objectives are a tick list and do not reach `objectiveIds` (callers pass ME.matchObjectiveIds) -- could never earn the objectives term and topped out at 84%, an alpine climber with no listed area at 89%. Now either answer can fill it: the same area (one listed inside the other counts) is full marks, one shared objective three quarters, two or more full. Known only for a COMPARABLE pair, compatUnknown()'s rule: objectives against objectives, or areas against areas. */var _ao2=Array.isArray(a.objectiveIds)?a.objectiveIds:[],_bo2=Array.isArray(b.objectiveIds)?b.objectiveIds:[];var _so=_ao2.filter(x=>_bo2.includes(x));var _aa=Array.isArray(a.partnerAreaPaths)?a.partnerAreaPaths:[],_ba=Array.isArray(b.partnerAreaPaths)?b.partnerAreaPaths:[];var _ov=!!areaPathsOverlap(_aa,_ba);var _wk=!!((_ao2.length&&_bo2.length)||(_aa.length&&_ba.length));var _wo=_so.length>=2?CMAX_WHERE:(_so.length===1?Math.round(CMAX_WHERE*0.75):0);P.push({k:"where",max:CMAX_WHERE,pts:_wk?Math.max(_wo,_ov?CMAX_WHERE:0):CMAX_WHERE/2,known:_wk,shared:_so,hit:_ov,objKnown:!!(_ao2.length&&_bo2.length),areaKnown:!!(_aa.length&&_ba.length),mineObj:!!_ao2.length,mineArea:!!_aa.length,theirsObj:!!_bo2.length,theirsArea:!!_ba.length});/* VERIFIED COUNTS BOTH SIDES (owner, 2026-11-23): half the term for each verified climber. It read only the OTHER climber, so A saw B at a different % than B saw A -- 12 of 20 seed pairs, up to 6 points apart (compat audit 2026-11-23). A match is one number for the pair. */P.push({k:"verif",max:CMAX_VERIF,pts:(a.verified?CMAX_VERIF/2:0)+(b.verified?CMAX_VERIF/2:0),known:true,hit:!!b.verified,mine:!!a.verified});/* RELIABILITY counts BOTH sides, as verified does, so the match is one number for the pair: half the term for each climber, at their rate (relRate), and the neutral half of that half when they have no record yet. Known when THEIR record exists: the checklist line is about them. */var _rA=relRate(relRecordOf(a)),_rB=relRate(relRecordOf(b));P.push({k:"rel",max:CMAX_REL,pts:(CMAX_REL/2)*(_rA==null?REL_PRIOR:_rA)+(CMAX_REL/2)*(_rB==null?REL_PRIOR:_rB),known:_rB!=null,rate:_rB,rec:relRecordOf(b)});/* Pace: only score it when BOTH sides actually stated one. Defaulting each to 1000 made
   the gap 0 and handed out the maximum, so absence read as a perfect match. Half is the
   neutral middle, and the gap is counted as unknown. */var _pa=paceOf(a),_pb=paceOf(b);P.push({k:"pace",max:CMAX_PACE,pts:(_pa&&_pb)?Math.max(0,CMAX_PACE-Math.floor(Math.abs(_pa-_pb)/100)):CMAX_PACE/2,known:!!(_pa&&_pb),gap:(_pa&&_pb)?Math.abs(_pa-_pb):null,mineSet:!!_pa,theirsSet:!!_pb});const _ao=availOf(a),_bo=availOf(b);const _flex=_ao.indexOf("flexible")>=0||_bo.indexOf("flexible")>=0;/* IN THE PROFILE'S OWN FOUR BLOCKS (compat audit 2026-11-26): weekday mornings, weekday evenings, weekend mornings, weekend evenings -- what a climber ticks and what their profile lights. It compared the coarse tags, which fold both weekend halves into one "weekends", so a weekend-mornings climber and a weekend-evenings climber read "Both free Weekends" at full marks while their profiles share no lit chip. A flexible climber lights all four. */var _blk=c=>{const w=weekOf(c);return AVAIL_SLOT_OPTS.map(o=>o[0]).filter(k=>availSlotOn(w,k));};var _bkA=_blk(a),_bkB=_blk(b);var _sa=_bkA.filter(x=>_bkB.indexOf(x)>=0);/* OVERLAP COEFFICIENT (Szymkiewicz-Simpson): shared blocks over the SMALLER side's blocks, so a schedule that sits wholly inside the other's is a full match. It used to be 6 per shared slot, so two weekends-only climbers -- the same schedule -- read amber "partly" (compat audit 2026-11-18). Partner apps match on whether your times line up, not on how many slots you list. */var _amin=Math.min(_bkA.length,_bkB.length);P.push({k:"avail",max:CMAX_AVAIL,pts:(!_ao.length||!_bo.length)?CMAX_AVAIL/2:(_amin?Math.round(CMAX_AVAIL*_sa.length/_amin):0),known:!!(_ao.length&&_bo.length),flex:_flex,shared:_sa,mineSet:!!_ao.length,theirsSet:!!_bo.length});return P;}
function compat(a,b){var s=COMPAT_BASE;compatParts(a,b).forEach(function(x){s+=x.pts;});return Math.max(COMPAT_BASE,Math.min(COMPAT_TOP,Math.round(COMPAT_BASE+((s-COMPAT_BASE)/(COMPAT_MAX-COMPAT_BASE))*(COMPAT_TOP-COMPAT_BASE))));}
/* HOW YOU MATCH: compatParts() as sentences, heaviest term first, each with a tone — "good" (counts fully or nearly),
   "part", "bad" (counts nothing), "unk" (a side has not said; scored neutral, never as a mismatch). Words only for pace: a
   ft/hr figure would need the climber's units, and a gap of "a bit" vs "a lot" is all the score itself distinguishes. */
/* A BLANK SAYS WHOSE IT IS (owner note 2026-11-26: "I have set my availability but it still mentions this"). Every unknown
   line read "not set by both of you", which a climber who HAD set it reads as "neither of you" -- the blank was the other
   climber's. Now it names the side: you (you can fix it), them ("shared": a blank on their side may be a private one), or
   neither. */
function compatWhy(a,b){var _av=k=>{var o=(typeof AVAIL_SLOT_OPTS!=="undefined"?AVAIL_SLOT_OPTS:[]).find(x=>x[0]===k);return o?o[1].toLowerCase():k;};var _dl=d=>(CAT[d]||{}).label||d;var _who=(x,you,they,neither)=>(!x.mineSet&&!x.theirsSet)?neither:(!x.mineSet?you:they);var rows=compatParts(a,b).map(function(x){var t,tone;
  if(x.k==="disc"){if(x.shared.length){tone="good";t="You both climb "+x.shared.map(_dl).join(", ");}else if(!x.known){tone="unk";t=_who(x,"You have not listed your disciplines","They have not shared their disciplines","Neither of you has listed disciplines");}else{tone="bad";t="No discipline in common";}}
  else if(x.k==="grade"){if(!x.known){tone="unk";t=(x.mineSet&&x.theirsSet)?"Grades not compared — yours and theirs are on different scales":_who(x,"You have not set a grade","They have not shared a grade","Neither of you has set a grade");}else{var _g=" — you "+x.mine+", them "+x.theirs+(x.kind&&x.kind!=="bouldering"?" ("+x.kind+")":"");if(x.gap<=2){tone="good";t=(x.gap===0?"Same grade":"Close in grade")+_g;}else if(x.gap<=4){tone="part";t="Some grade gap"+_g;}else{tone="bad";t="Far apart in grade"+_g;}}}
  else if(x.k==="where"){var n=x.shared.length;if(x.hit){tone="good";t="You list the same area to climb"+(n?" and share "+n+" mountain objective"+(n===1?"":"s"):"");}else if(n){tone="good";t=n+" shared mountain objective"+(n===1?"":"s");}else if(!x.known){tone="unk";var _mi=x.mineObj||x.mineArea,_th=x.theirsObj||x.theirsArea;/* Both said something, of different kinds: areas against objectives share nothing either can score (compatUnknown's rule). */t=(_mi&&_th)?(x.mineArea?"You list areas and they save mountain objectives — nothing to compare yet":"You save mountain objectives and they list areas — nothing to compare yet"):(!_mi&&!_th?"Neither of you lists an area or a mountain objective":(!_mi?"You have not listed an area or a mountain objective":"They have not shared an area or a mountain objective"));}else{tone="bad";t=(x.objKnown&&x.areaKnown)?"No shared mountain objectives, and you list different areas":(x.objKnown?"No shared mountain objectives":"You list different areas");}}
  
  else if(x.k==="avail"){if(!x.known){tone="unk";t=_who(x,"You have not set when you are free","They have not shared when they are free","Neither of you has set when you are free");}else if(x.shared.length){tone=x.pts>=x.max?"good":"part";t=x.shared.length===4?"Both free any time of the week":"Both free "+x.shared.map(_av).join(", ");}else{tone="bad";t="No overlap in when you are free";}}
  else if(x.k==="pace"){if(!x.known){tone="unk";t=_who(x,"You have not set your hiking pace","They have not shared a hiking pace","Neither of you has set a hiking pace");}else if(x.gap<200){tone="good";t="Similar hiking pace";}else if(x.pts>0){tone="part";t="Somewhat different hiking pace";}else{tone="bad";t="Very different hiking pace";}}
  else if(x.k==="rel"){var _rt=reliabilityText(x.rec);if(!x.known||!_rt||!_rt.trips){tone="unk";t="Reliability: no crew trips on record yet";}else{tone=x.rate>=0.8?"good":(x.rate>=0.6?"part":"bad");t=_rt.trips;}}
  else if(x.k==="verif"){/* Both sides count (2026-11-23), so the row says whose ✓ it is. */if(x.hit&&x.mine){tone="good";t="You are both verified";}else if(x.hit){tone="part";t="They are verified; you are not yet";}else if(x.mine){tone="part";t="You are verified; they are not yet";}else{tone="unk";t="Neither of you is verified";}}
  return {k:x.k,max:x.max,tone:tone,text:t};});return rows.sort(function(p,q){return q.max-p.max;});}
/* THE MATCH IN ONE SENTENCE: "You both climb 5.10 sport, are free Saturday, and list Index to climb." Built from the SAME
   compatParts() rows the score sums, and it names only what the two climbers actually have in common: a term a side never
   filled in, or one that counts against the match, is left out rather than softened. Heaviest term first, three at most, and
   null when there is nothing in common to say (the caller then prints nothing). `areaNames` is an optional {path: name} of the
   OTHER climber's listed areas, so the shared area can be named; without it the clause says "the same area". "Close grades" is the checklist's own rule (two steps or fewer). No pace figure
   and no distance: either would need the climber's units. */
function compatSummary(a,b,areaNames){a=a||{};b=b||{};var by={};compatParts(a,b).forEach(function(x){by[x.k]=x;});var cl=[];var _and=function(xs){return xs.length<2?xs.join(""):xs.length===2?xs[0]+" and "+xs[1]:xs.slice(0,-1).join(", ")+", and "+xs[xs.length-1];};var _dl=function(d){return String((CAT[d]||{}).label||d).toLowerCase();};var _band=function(s){var m=String(s||"").match(/5\.\d+|V\d+|(?:WI|AI)\s*\d+|\bM\s*\d+|\b[AC]\s*\d/i);return m?m[0].replace(/\s+/g,"").toUpperCase():null;};
  /* GRADE, with its discipline: the same number band ("5.10 sport" covers 5.10a and 5.10d), else two grades the score counts as close. Otherwise the disciplines alone. */var g=by.grade,_gc=null;if(g.known){var _bm=_band(g.mine),_bt=_band(g.theirs),_kw=(g.kind&&g.kind!=="bouldering")?" "+g.kind:"",_vb=g.kind==="bouldering"?"boulder":"climb";if(_bm&&_bm===_bt)_gc=_vb+" "+_bm+_kw;else if(g.gap<=2)_gc=_vb+" close grades ("+g.mine+" and "+g.theirs+_kw+")";}
  if(_gc)cl.push(_gc);else if(by.disc.shared.length)cl.push("climb "+_and(by.disc.shared.slice(0,3).map(_dl)));
  var _n=by.where.shared.length;if(_n)cl.push(_n===1?"want the same mountain objective":"want "+_n+" of the same mountain objectives");
  if(by.where.hit){var _nm=null;if(areaNames){(Array.isArray(b.partnerAreaPaths)?b.partnerAreaPaths:[]).some(function(p){/* Named only when both list THAT area. One listed at Index and one across Washington overlap for the score, but "you both list Washington" would be false of the first. */if(p&&areaNames[p]&&(a.partnerAreaPaths||[]).indexOf(p)>=0){_nm=areaNames[p];return true;}return false;});}cl.push(_nm?"list "+_nm+" to climb":"list the same area to climb");}
  /* WHEN: the DAYS both are free in the same half of the day, from the week grid (weekOf spreads "weekends" / "flexible" onto it). Only where the score's own availability term found an overlap. */var av=by.avail;if(av.known&&(av.flex||av.shared.length)){var _wa=weekOf(a),_wb=weekOf(b);var _DN={mon:"Monday",tue:"Tuesday",wed:"Wednesday",thu:"Thursday",fri:"Friday",sat:"Saturday",sun:"Sunday"};var _days=Object.keys(_DN).filter(function(d){return ["_am","_pm"].some(function(h){return _wa.indexOf(d+h)>=0&&_wb.indexOf(d+h)>=0;});});var _wk=_days.filter(function(d){return d!=="sat"&&d!=="sun";}).length;var _lab=function(k){var o=AVAIL_SLOT_OPTS.find(function(x){return x[0]===k;});return o?o[1].toLowerCase():k;};
    if(_days.length===7)cl.push("are free any day of the week");else if(_days.length===5&&_wk===5)cl.push("are free weekdays");else if(_days.length>3)cl.push("are free on "+_days.length+" of the same days");else if(_days.length)cl.push("are free "+_and(_days.map(function(d){return _DN[d];})));else if(av.shared.length&&(!_wa.length||!_wb.length))/* No grid to read days from: the shared slots by name. Two grids that share no half-day say nothing, even where the coarse slots overlap. */cl.push("are free "+_and(av.shared.map(_lab)));}
  if(by.pace.known&&by.pace.gap<200)cl.push("hike at a similar pace");
  cl=cl.slice(0,3);if(!cl.length)return null;/* "You are both free Saturday", not "You both are free"; and two clauses take a comma when the first already holds an "and" ("climb sport and trad, and want..."). */var _lead=cl[0].indexOf("are ")===0?"You are both "+cl[0].slice(4):"You both "+cl[0];return (cl.length===2?_lead+(cl[0].indexOf(" and ")>=0?", and ":" and ")+cl[1]:_and([_lead].concat(cl.slice(1))))+".";}
/* How many of compat()'s four comparable signals — disciplines, shared objectives, pace,
   availability — neither side supplied. compat() itself still returns a plain number: an
   earlier attempt returned a Number OBJECT carrying this as a property, which would have
   been rejected as a React child and broken `===` at every call site. Separate function
   instead, so callers that want to say "based on limited info" can, and nothing else moves. */
function compatUnknown(a,b){a=a||{};b=b||{};var n=0;var ad=Array.isArray(a.disciplines)?a.disciplines:[],bd=Array.isArray(b.disciplines)?b.disciplines:[];if(!ad.length||!bd.length)n++;var ao=Array.isArray(a.objectiveIds)?a.objectiveIds:[],bo=Array.isArray(b.objectiveIds)?b.objectiveIds:[];/* WHERE YOU CLIMB is one signal with two sources: mountain objectives OR listed areas (0300). A crag climber with listed areas and no alpine objective is not "unknown". */var aa=Array.isArray(a.partnerAreaPaths)?a.partnerAreaPaths:[],ba=Array.isArray(b.partnerAreaPaths)?b.partnerAreaPaths:[];/* ...but only a COMPARABLE pair counts (retest 2026-11-18): objectives against objectives, or areas against areas. One climber with only mountain objectives and one with only listed areas share nothing either term can score -- both lines read "not ... by both of you" -- and counting it known under-stated "limited info" and could show a % three unknowns deep. */if(!((ao.length&&bo.length)||(aa.length&&ba.length)))n++;/* PACE THROUGH paceOf(), as compatParts() scores it: a signed-in climber's own pace lives in MY_PACE, not on ME, so reading the field counted every signed-in viewer's pace as missing -- "based on limited info" on a card whose every line had an answer, and one unknown nearer to hiding the % (browser pass 2026-11-18). */if(!paceOf(a)||!paceOf(b))n++;if(!availOf(a).length||!availOf(b).length)n++;return n;}
/* THE PACK SLOWS THE WALK SMOOTHLY, not in steps (owner's note, 2026-11-26: "does changing the pack weight ... affect the timing? From what I see it doesn't"). It used to be three tiers -- none up to 8 kg, 8% slower to 15 kg, 15% past it -- so every pack from 18 to 33 lb read the same time, and the one step at 15 kg jumped 8%. Load studies find speed falling about linearly with load (Mountain Tactical Institute: roughly 1% per 1% of body weight on the flat, more uphill), so the pace now falls ~0.9% per kg from an empty pack: anchored so the default 10 kg is EXACTLY the old 0.92 the route-time audits were calibrated at, 20 kg 0.85, 30 kg 0.79. Capped at 45 kg, past which no estimate is honest. */
const PACK_SLOW_PER_KG=(1/0.92-1)/10;function packPace(packKg){const kg=Math.min(45,Math.max(0,+packKg||0));return 1/(1+PACK_SLOW_PER_KG*kg);}
//
// SECTION: PLANNER TIME ESTIMATES.
// `scarfHrs` is the walking time (distance, gain, fitness, pack weight); `techHrs` is the climbing time,
// pitch by pitch with a slowdown by grade. Together they give the planner's trip length.
//
function scarfHrs(distKm,gainM,lossM,fit,packKg){distKm=+distKm||0;gainM=+gainM||0;lossM=+lossM||0;const fm={beginner:{sx:3.5,sy:400,sz:600},intermediate:{sx:4.8,sy:600,sz:800},advanced:{sx:5.5,sy:750,sz:900},expert:{sx:6.5,sy:900,sz:1000}};const f=fm[fit]||fm.intermediate;const pp=packPace(packKg);return(distKm/(f.sx*pp))+(gainM/(f.sy*pp))+(lossM/(f.sz*pp));}
/* What parties ACTUALLY took, from their own logs.
 *
 * The planner has always answered "how long will this take?" with Scarf's Rule plus a grade
 * penalty — a model, tuned by two dropdowns. Since #787 the app also collects and SHARES the
 * real thing: every trip report can carry approach / climb / descent minutes and a car-to-car
 * total, and other climbers can read them. Nothing joined the two, so the app held evidence of
 * how long a route takes and displayed a formula beside it.
 *
 * This does NOT feed the model, and that is deliberate. `scarfHrs` is parameterised by the
 * READER's fitness and pack weight; a logged time comes from one party whose fitness nobody
 * recorded. Blending them would produce a single number that is neither a measurement nor a
 * prediction, and would silently move when someone logged a slow day. A median with the spread
 * and the party count beside it says exactly what it is — see
 * [[fabricated-ui-counts-pitch-consensus]] for the shape this avoids.
 *
 * NUMERIC MINUTES ONLY, never the `carToCar` string. That field is prose in seed data ("3 days",
 * "Turned around", "7 hr") and a formatted "9h 30m" on the DB path, so parsing it would be the
 * rappels mistake again — a parse that reads "3" out of "3 days" is not wrong by a little
 * ([[rappel-counts-are-rope-configuration-dependent]], [[season-column-holds-prose-not-a-range]]).
 * `carToCarMin` is the integer column; the legs are integers too, and their sum is a real
 * car-to-car whenever the reporter filled them in.
 *
 * A turned-around party's legs are still true for the ground they covered, but their total is
 * not a car-to-car for the ROUTE, so rows whose tick type is a non-completion are excluded from
 * the total and kept out of the count. */
function loggedTimeStats(activity){
  var totals=[],legs={approachMin:[],climbMin:[],descentMin:[]};
  (activity||[]).forEach(function(a){
    if(!a||!a.cond)return;
    if(a.tickType&&NONCOMPLETION_TICKS.indexOf(a.tickType)>=0)return;
    var c=a.cond,n=null;
    if(c.carToCarMin!=null&&isFinite(+c.carToCarMin))n=+c.carToCarMin;
    else{var sum=0,any=false;["approachMin","climbMin","descentMin"].forEach(function(k){var v=c[k];if(v!=null&&v!==""&&isFinite(+v)){sum+=+v;any=true;}});if(any)n=sum;}
    if(n!=null&&n>0)totals.push(n);
    Object.keys(legs).forEach(function(k){var v=c[k];if(v!=null&&v!==""&&isFinite(+v)&&+v>0)legs[k].push(+v);});
  });
  if(!totals.length)return null;
  var med=function(xs){var s=xs.slice().sort(function(x,y){return x-y;});var m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
  return {n:totals.length,medianMin:med(totals),minMin:Math.min.apply(null,totals),maxMin:Math.max.apply(null,totals),
    legs:Object.keys(legs).reduce(function(o,k){if(legs[k].length)o[k]={n:legs[k].length,medianMin:med(legs[k])};return o;},{})};
}
/* "9h 30m", "45m", "1h". Minutes in, a human duration out. Not reused from the log form's
   inline version because that one is a display string built during editing; this is the only
   place a stored integer becomes prose, and rounding belongs with the reader. */
function fmtDurMin(min){var m=Math.round(+min||0);if(m<60)return m+"m";var h=Math.floor(m/60),r=m%60;return h+"h"+(r?" "+r+"m":"");}
/* How much of a pitch's time a party actually spends belaying, by grade. 0.5 means "moving
   together or soloing, not pitching it"; 1 means "belaying every pitch". Exported so the planner
   can tell the reader when a discount is being applied to their number rather than applying one
   silently — a factor below 1 is exactly the condition that needs disclosing. */
function pitchedFraction(gradeNum){
  var LOW=3.5,HIGH=6.5;                            // gn("5.3")=3.5, gn("5.6")=6.5
  if(!(gradeNum>LOW))return 0.5;                   // NaN-safe: an unparsed grade cannot land here
  if(gradeNum>=HIGH)return 1;
  return 0.5+0.5*((gradeNum-LOW)/(HIGH-LOW));
}
function techHrs(pitches,len,gradeNum){
  if(!pitches)return 0;
  const speed=130*Math.exp(-0.11*(gradeNum-5)); // m/hr of pitch progress, incl. belaying the follower; slower as grade rises
  let perPitch=0.17+(len/speed);                 // ~10 min belay transition + climb time
  // Easy terrain (≤5.6) is usually moved together or soloed rather than pitched. TWO THINGS
  // ABOUT THIS LINE ARE WORTH KNOWING BEFORE YOU TOUCH IT, because both look like bugs and only
  // one is.
  //
  // 1. It is the exact GRADE INFERENCE that simulMentioned() in RouteDetail.jsx documents itself
  //    as refusing -- "deriving it from 4th class and long would manufacture that claim on 415
  //    routes at once". So the app declines to SAY parties move together without the route's own
  //    words, while betting the time estimate on it here. That is a real inconsistency.
  // 2. It is a CLIFF, and the cliff is an artifact rather than terrain: measured on 50 m pitches,
  //    a 10-pitch route goes ~3h at 5.6 to 6h30 at 5.7 -- 2.17x for ONE grade step, where the
  //    underlying speed model only moves 1.04x. On a 20-pitch 60 m route the halving sits ~6h51
  //    below the pitched figure, and that number feeds Est. summit / Est. return.
  //
  // DO NOT simply delete the halving. Research (2026-08-13) found that on roughly half these
  // routes the alternative to belaying is SOLOING, not simul-climbing -- Terror West Ridge, West
  // McMillan and Boston Peak are documented unroped -- so the fast figure is the more correct one
  // there, and removing it would make the estimate worse on exactly those routes. Smoothing the
  // cliff is the obvious next move and needs data this repo does not have: how long parties
  // actually take on easy alpine rock. Guessing a curve here is the fabrication these files keep
  // warning about, one layer up.
  //
  // THE CLIFF IS NOW GONE, and here is exactly what did and did not change, because the
  // distinction is the whole justification.
  //
  // The step asserted TWO things: a 0.5 discount at 5.6 and below, and none above. It also
  // implied a THIRD thing nobody has ever claimed — that one grade step from 5.6 to 5.7 more
  // than doubles the climbing time. Measured with the app's own gn(): 2.17x, where the
  // underlying speed model moves 1.09x. That is an artifact of writing a gradual thing as a
  // step, not a fact about climbing.
  //
  // So the discount now FADES OUT as grade rises rather than vanishing at a boundary: full 0.5
  // at 5.3 and below, tapering to none by 5.6. Worst single-grade jump 2.17x -> 1.44x.
  //
  // THE DIRECTION WAS FORCED, not chosen. A curve can only lose the cliff by moving one side.
  // Moving the upper side (discounting 5.7-5.9) would SHORTEN estimates, and this number feeds
  // Est. summit / Est. return — the "am I down before dark" answer — where erring short is the
  // #641 direction, an affirmative that reads green. So the taper is on the lower side only, and
  // the measurement asserts it: ZERO estimates get shorter, and 5.6 doubles.
  //
  // WHY NOT FIT THE CURVE TO DATA: because there is none. `climb_logs` holds exactly ONE row,
  // measured with the service key rather than assumed from an anon read returning [] (a 200 with
  // an empty array is what RLS looks like too). Nothing here is fitted; the endpoints are the
  // author's own two assertions and only the shape between them changed.
  //
  // MEASURED LIMIT worth knowing before trusting any of this: gn() returns 7.5 for a grade it
  // cannot parse, and of 741 WA routes with pitches, 106 carry grades like "Class 3-4" or
  // "Grade II" and 132 carry none — so 32% are treated as 5.7 and get no discount at all,
  // whatever this curve says. They are over-estimated, which is the safe direction, but the
  // discount never reaches the easy routes it was written for. Fixing that means teaching gn()
  // bare ordinals, which also moves sorting and filtering, so it is reported rather than done here.
  //
  // What IS shipped is the disclosure: the planner states the assumption beside the number and
  // tells a party that intends to pitch it to double the figure. That neutralises the danger
  // without inventing a model. It lives in RouteDetail's estimate tiles, gated to exactly the
  // routes this line touches, and is proven to reach a screen by
  // scripts/oneoff/probe-techhrs-disclosure-reaches-the-planner.mjs -- which asserts it is
  // PRESENT at 5.6 and ABSENT at 5.10a and with no pitches, because a probe that matches nothing
  // reads identically to a real defect. Injection-tested: disabling the gate fails it.
  perPitch*=pitchedFraction(gradeNum);
  return pitches*perPitch;
}
const normTag=t=>{var s=String(t).trim();return s?s.charAt(0).toUpperCase()+s.slice(1).toLowerCase():s;};
/* What a climber row says under the name. A SEED climber has a level and vouches; a real
   profile has neither, and printing them yields "undefined · 0" (#715). Say what is actually
   known instead. */
const climberLine=c=>{if(!c)return "";if(c._conn||c._real||c._profile||typeof c.id==="string")return [c.location||null,c.username?("@"+c.username):null].filter(Boolean).join(" · ")||"On ClimbMatch";return c.level||"Climber";};
//
// SECTION: CONDITIONS CONSENSUS.
// Weighs a crew's report above any other (1 against 0.72), keeps recent reports apart, and summarises
// the top condition tags, hazards and best months for a route. Derived on the fly, never stored.
//
function buildConsensus(activity){if(!activity||!activity.length)return null;const wOf=it=>it.crewId?1:0.72;const byMonth={};activity.forEach(a=>{if(!a.date)return;const mo=new Date(String(a.date).slice(0,10)+"T12:00:00").getMonth();if(isNaN(mo))return;if(!byMonth[mo])byMonth[mo]={count:0,stars:0,rated:0};byMonth[mo].count++;if(a.stars>0){byMonth[mo].rated++;byMonth[mo].stars+=a.stars;}});const _rated=activity.filter(a=>a&&a.stars>0);const avgStars=_rated.length?_rated.reduce((s,a)=>s+a.stars,0)/_rated.length:0;const allTags={};/* WHO said each tag, one entry per report, so the Reports tab can say "3 of 5 reports" and open the row to its reporters. topTags' pct is a WEIGHTED share (a crew report counts for more), which read as a share of reports under a heading that counted reports. */const tagWho={};let wTot=0;activity.forEach(a=>{const w=wOf(a);wTot+=w;(a.condTags||[]).forEach(t=>{t=normTag(t);allTags[t]=(allTags[t]||0)+w;const who=tagWho[t]=tagWho[t]||[];if(who[who.length-1]!==a)who.push(a);});});const tagTally=Object.keys(tagWho).map(t=>{const rs=tagWho[t].slice().sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));return{label:t,count:rs.length,lastDate:rs[0].date||null,reports:rs.map(a=>({user:a.user,avatar:a.avatar,date:a.date||null}))};}).sort((a,b)=>b.count-a.count||String(b.lastDate||"").localeCompare(String(a.lastDate||"")));const topTags=Object.entries(allTags).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([t,w])=>({tag:t,pct:Math.min(100,Math.round(w/wTot*100))}));const bestMonths=Object.entries(byMonth).filter(([,v])=>v.rated&&v.stars/v.rated>=4).map(([m])=>MONTHS[parseInt(m)]);/* CONFIDENCE counts CLIMBERS, not reports (QA walk 2026-12-17): one climber who logs three times is one voice, and read "Medium confidence". A report with no author on it (a private one, handed back anonymously) cannot be matched to anyone, so each counts once. */const _voices=new Set();let _anonVoices=0;activity.forEach(a=>{const k=a&&!a._anon&&(a._authorId||a.user);if(k)_voices.add(k);else _anonVoices++;});const _nVoices=_voices.size+_anonVoices;const confidence=_nVoices>=5?"high":_nVoices>=3?"medium":"low";const recentReports=activity.filter(a=>isRecent(a.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||""));const rTags={};let rTot=0;recentReports.forEach(a=>{const w=wOf(a);rTot+=w;(a.condTags||[]).forEach(t=>{t=normTag(t);rTags[t]=(rTags[t]||0)+w;});});const recentTags=rTot?Object.entries(rTags).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([t,w])=>({tag:t,pct:Math.min(100,Math.round(w/rTot*100))})):[];/* VOTES NEVER HIDE A REPORTED HAZARD (owner, 2026-12-09): the card lists every hazard a recent report tagged. "Gone now" votes used to clear tags from it and print them as "Reported cleared", and each rule for which votes answered which report hid a fresh one somewhere (code reviews of #4204, #4275, #4295). The votes are a tally beside the hazard on the Reports tab. */const hazards=recentReports.filter(a=>(a.condTags||[]).some(t=>isHazardTag(t))).map(a=>({user:a.user,avatar:a.avatar,date:a.date,tags:(a.condTags||[]).filter(t=>isHazardTag(t))})).slice(0,4);const lastDate=activity.map(a=>a.date).filter(Boolean).sort().slice(-1)[0]||null;const verifiedCount=activity.filter(a=>{const ra=realAuthor(a._authorId);if(ra)return ra.verified===true;if(a._authorId)return false;const au=seedAuthor(a.user);return au&&au.verified;}).length;const photos=(activity.flatMap(a=>(a.photos||[]).map(p=>({url:typeof p==='string'?p:p.url,user:a.user,avatar:a.avatar,date:a.date})))).slice(0,12);var _CF=["tempF","carToCar","snow","water","bugs","trail","freezingFt","freezing","snowDepth","seepage","mud","protection","crowds"];var condAgg={};_CF.forEach(function(k){var vals=activity.filter(function(a){return a.cond&&a.cond[k]!=null&&a.cond[k]!=="";}).map(function(a){return{val:a.cond[k],w:wOf(a),date:a.date,recent:isRecent(a.date)};});if(!vals.length)return;var pool=vals.filter(function(v){return v.recent;});/* stale: nothing in the last RECENT_DAYS, so the value below comes from older reports. It is still shown -- an old answer beats none -- but the panel must SAY it is old rather than file it under "now". */var stale=!pool.length;if(!pool.length)pool=vals;var _newest=pool.map(function(v){return v.date;}).filter(Boolean).sort().slice(-1)[0]||null;if(k==="tempF"||k==="freezingFt"){pool=pool.filter(function(v){return isFinite(parseFloat(v.val));});if(!pool.length)return;var ws=pool.reduce(function(s,v){return s+v.w;},0);var mean=pool.reduce(function(s,v){return s+parseFloat(v.val)*v.w;},0)/ws;/* a freezing level is an ELEVATION in feet; averaged to the nearest 100 ft, since nobody reads one closer than that */condAgg[k]={value:k==="freezingFt"?Math.round(mean/100)*100:Math.round(mean),n:pool.length,mostRecent:_newest,stale:stale};}else if(k==="carToCar"){var srt=vals.slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date));});condAgg[k]={value:srt[0].val,n:vals.length,mostRecent:srt[0].date||null,stale:!isRecent(srt[0].date)};}else{var tal={};pool.forEach(function(v){tal[v.val]=(tal[v.val]||0)+v.w;});var winner=Object.entries(tal).sort(function(a,b){return b[1]-a[1];})[0][0];var agree=pool.filter(function(v){return v.val===winner;});var dates=agree.map(function(v){return v.date;}).filter(Boolean).sort();condAgg[k]={value:winner,n:agree.length,mostRecent:dates.length?dates[dates.length-1]:null,stale:stale};}});return{avgStars,ratedCount:_rated.length,topTags,tagTally,bestMonths,byMonth,confidence,reportCount:activity.length,hazards,lastDate,verifiedCount,recentTags,recentCount:recentReports.length,conditions:condAgg,photos};}



const DISC_GEAR={
 sport:["Rope","Quickdraws"],
 trad:["Rope","Trad rack / protection","Quickdraws"],
 bouldering:["Crash pad(s)"],
 hiking:["Water / filter"],
 scrambling:["Water / filter"],
 alpine:["Rope","Ice axe / tools","Crampons"],
 mountaineering:["Ice axe / tools","Crampons","Rope","Glacier / crevasse kit"],
 ice:["Ice axe / tools","Crampons","Ice screws","Rope"],
 mixed:["Ice axe / tools","Crampons","Ice screws","Trad rack / protection","Rope"],
 aid:["Trad rack / protection","Aiders / ascenders","Rope"]
};


//
// SECTION: CREWS.
// A crew is Ready when everyone confirmed has acked the same proposed day. `datesAgreed` and
// `agreedDate` answer that; the helpers below cover membership, who may read the chat, and `crewStage`.
//
function datesAgreed(c){if(!c)return false;const ds=(c.dates&&c.dates.length)?c.dates:(c.date?[c.date]:[]);if(!ds.length)return false;const need=[...new Set([0,...(c.members||[]).filter(m=>m.status==="confirmed").map(m=>m.climberId)])];if(c.dayAcks){return ds.some(d=>{const a=c.dayAcks[d]||[];return need.every(id=>a.includes(id));});}const a=c.dateAcks||[];return need.every(id=>a.includes(id));}
function relTime(ts){if(!ts)return "";var d=Date.now()-ts;var m=Math.floor(d/60000);if(m<1)return "now";if(m<60)return m+"m";var h=Math.floor(m/60);if(h<24)return h+"h";var dy=Math.floor(h/24);if(dy===1)return "yesterday";if(dy<7)return dy+"d";return new Date(ts).toLocaleDateString(DLOCALE,{month:"short",day:"numeric"});}
/* THE DAY THAT WAITS ONLY ON YOU: every other confirmed member can make it and you have not answered. A climber
   who joins after the crew agreed a day reopens it (the agreed day is live, worked out from who can make it --
   owner 2026-11-14); this names that day so the card, the Day sheet and Coming up ask "can you make it?"
   instead of starting the vote over. Null when the day is already agreed, or when anyone else is missing. */
/* Only a day still AHEAD can wait on you (second Calendar review, 2026-12-09): returning the first match among PAST days made the Calendar, the rail, the CrewCard and upcomingClimbs either name a day that had gone or drop a crew that still waits on you for a later one. */
function dayWaitingOnMe(c){if(!c||!c.dayAcks||agreedDate(c))return null;const ds=((c.dates&&c.dates.length)?c.dates:(c.date?[c.date]:[])).filter(function(d){const n=daysUntil(d);return n!=null&&n>=0;}).sort();/* YYYY-MM-DD: text order is date order, so find() returns the EARLIEST day ahead that waits on you (review 2026-12-09); the organiser's proposed day (c.date) still comes first when it is one of them */const others=[...new Set((c.members||[]).filter(m=>m.status==="confirmed"&&m.climberId!==0).map(m=>m.climberId))];if(!others.length)return null;const ok=d=>{const a=c.dayAcks[d]||[];return !a.includes(0)&&others.every(id=>a.includes(id));};return (c.date&&ds.includes(c.date)&&ok(c.date))?c.date:(ds.find(ok)||null);}
/* BACKUP DAYS (0483, owner 2026-11-19). crew.dayRanks is { day: { climberId: rank } }: each member's own
   ORDER of the proposed days, as crew_day_acks.rank holds it (1 = first choice). It is an order, not a
   score, so every reader asks for POSITIONS: a member's lowest rank is their 1st choice whatever the
   number, a gap left by taking a day back means nothing, and a rank on a day the member no longer says
   they can make is ignored. */
function dayRankPos(c){const out={};const dr=(c&&c.dayRanks)||{};const da=c&&c.dayAcks;const by={};Object.keys(dr).forEach(function(d){Object.keys(dr[d]||{}).forEach(function(id){const r=Number(dr[d][id]);if(!(r>0))return;if(da&&!(da[d]||[]).some(function(x){return String(x)===id;}))return;(by[id]=by[id]||[]).push([d,r]);});});Object.keys(by).forEach(function(id){by[id].sort(function(a,b){return a[1]-b[1]||(a[0]<b[0]?-1:1);}).forEach(function(p,i){(out[p[0]]=out[p[0]]||{})[id]=i+1;});});return out;}
/* What a position is called: 1st choice, Backup, 2nd backup, 3rd backup… (short: "1st" for the chip beside a name). */
function dayRankLabel(pos,short){if(!(pos>0))return "";if(pos===1)return short?"1st":"1st choice";if(pos===2)return "Backup";const n=pos-1;return (n===2?"2nd":n===3?"3rd":n+"th")+" backup";}
/* Several days everyone can make: the one the crew ranked best comes first -- the lowest total position,
   a day a member did not order counting as their last choice; a tie goes to the earlier day. */
function rankAgreedDays(c,days,need){const pos=dayRankPos(c);const last=(((c&&c.dates)||days||[]).length||1)+1;const score=function(d){return (need||[]).reduce(function(s,id){return s+(((pos[d]||{})[id])||last);},0);};return (days||[]).slice().sort(function(a,b){return score(a)-score(b)||(a<b?-1:a>b?1:0);});}
function agreedDate(c){if(!c)return null;const ds=(c.dates&&c.dates.length)?c.dates:(c.date?[c.date]:[]);if(!ds.length)return null;const need=[...new Set([0,...(c.members||[]).filter(m=>m.status==="confirmed").map(m=>m.climberId)])];if(c.dayAcks){const fullyAgreed=d=>{const a=c.dayAcks[d]||[];return need.every(id=>a.includes(id));};/* A day the DATABASE settled from everyone's ticks (dateAuto, 0560) is worked out again here, so a change of anyone's order moves it at once; only the organizer's pick wins. */if(c.date&&!c.dateAuto&&fullyAgreed(c.date))return c.date;const full=ds.filter(fullyAgreed);return (full.length>1?rankAgreedDays(c,full,need)[0]:full[0])||null;}const a=c.dateAcks||[];return need.every(id=>a.includes(id))?ds[0]:null;}
/* WHO IS ON THE CREW -- ONE PREDICATE, EXPORTED, because the crew card's own `inCrew` was a
   LOCAL and every other reader had to re-derive it. Nine did, across two files, and every one of
   them got it wrong the same way. A `pending` row is the climber's OWN REQUEST to join: until the
   organiser accepts it they are not a member, so they do not count toward the crew's size, do not
   consume a spot, are not somebody the crew is waiting on, and must never be DESCRIBED as being on
   the crew. `invited` is different and DOES count -- they are on the roster holding a spot.
   This is the `seedIdentity()` shape. #1554 fixed four readers and named them; #1647 read that list
   and found three more; #1664 read THAT list and found seven -- all of them inside CrewCard, because
   the sweep was scoped to its local `roster`. The enumeration stopped at the component and the rule
   did not: PartnerSearch, the invite prompt, the profile invite list, the crew-tab quick list, the
   inbox preview, the safety brief and `isReady` all read `crew.members` whole.
   crewSize() counts YOU once plus the others who are in. `members` carries a climberId 0 row on a
   DB-hydrated or app-created crew and NOT on three of the seed crews, so `members.length` is one
   convention and `members.length+1` is the other and each is wrong for half the data -- writing the
   rule once is what removes that too. Every caller is a crew YOU are in ("one of your crews",
   "crews you run"), which is what makes counting yourself in correct. */
function crewInCrew(c){return ((c&&c.members)||[]).filter(function(m){return m&&m.status!=="pending";});}
/* A DECLINE GIVES THE SEAT BACK (ten-climber probe 2026-11-25): the database holds a seat for confirmed and invited members only (0415/0499 held_members), but this counted a declined one too, so one "no thanks" made a 3-of-4 crew read Full -- no spot left on Join a crew, and no "+ Invite <name>" on any partner card. */function crewSize(c){return 1+crewInCrew(c).filter(function(m){return m.climberId!==0&&m.status!=="declined";}).length;}
/* THE ONE "is this crew full?" test: every accept, invite and "Crew full" label asks it, so they cannot disagree. A climber who already holds a spot (`id` invited or confirmed) is never kept out by it. A crew with no cap has no limit. The database enforces the same rule (0415), counting email invites too. */
function crewIsFull(c,id){return !!(c&&c.cap&&crewSize(c)>=c.cap&&!(id!=null&&crewInCrew(c).some(function(m){return m.climberId===id;})));}
/* The database's refusal (0415's cap triggers), so a save the app thought fit can say why it did not. */
function crewFullError(e){return !!(e&&/crew is full/i.test(String(e.message||"")));}
function crewAskedToJoin(c,id){return ((c&&c.members)||[]).some(function(m){return m&&m.climberId===id&&m.status==="pending";});}
/* EVERY MEMBER OF THIS CREW HAS CONFIRMED -- derived TWICE, and the two derivations disagreed
   about whose confirmation counts. `isReady` filtered `climberId===0` out before the test, so
   YOUR OWN row was never checked; the "Crew ready!" celebration in App did not filter, so it
   checked yours too.

   THAT IS REACHABLE, AND IT IS THE INVITE YOU HAVE NOT ANSWERED. The creator's own row is
   written as `confirmed` (by the 0408 trigger, in the same insert as the crew; formCrew no longer writes it), and
   the hydration PREPENDS `{climberId:0,"confirmed"}` whenever you have no row of your own --
   which means the only way your row is something else is
   that somebody put it there, i.e. you were invited. `isReady` then called that crew READY on the
   badge, the profile invite list and the archive test, while the celebration correctly withheld.

   One definition, and it is the STRICTER one: a crew you have not accepted is not ready, and your
   own confirmation is the one you can actually give. The length test comes from the celebration,
   which already carried `c.members.length>0` -- `[].every()` is vacuously true, so without it a
   crew whose every member is pending reads as unanimous.

   WHAT IS DELIBERATELY NOT SHARED is the rest of either expression. `isReady` accepts a FORCED
   date and the celebration does not, because the celebration's own copy claims everyone confirmed
   the day and a forced date is exactly the day an organiser locked without that; and the
   celebration additionally requires the chat to have started. Consolidating those would change
   WHEN it fires, which is a product question and not this rule. */
function crewAllConfirmed(c){var inC=crewInCrew(c);return inC.length>0&&inC.every(function(m){return m.status==="confirmed";});}
/* WHO CAN READ THE CREW CHAT IS THE DATABASE'S QUESTION, and its answer is STRICTER than
   `crewInCrew`. `crews_messages` carries its own SELECT policy in 0042 -- a CONFIRMED member,
   or the crew's creator:

     exists (select 1 from crew_members m where m.crew_id = crews_messages.crew_id
             and m.user_id = auth.uid() and m.status = 'confirmed')
     or exists (select 1 from crews c where c.id = crews_messages.crew_id
                and c.created_by = auth.uid())

   So an INVITED member cannot read the chat, and a climber who has only ASKED to join
   certainly cannot -- `crewInCrew` admits the first and the raw roster admits both. The chat
   header and the participant chips are a claim about who will see what you are about to type,
   so they read THIS; the trip roster keeps `crewInCrew`, because being on the trip and being
   able to read the chat are different questions and the database answers them differently.
   The creator arm is carried because the POLICY carries it: `_organizerId` is
   `mid(row.created_by)` on a DB crew and 0 on a seed one, so a creator whose own member row is
   not confirmed still reads. */
function crewChatReaders(c){var org=(c&&c._organizerId!=null)?c._organizerId:0;return ((c&&c.members)||[]).filter(function(m){return m&&(m.status==="confirmed"||m.climberId===org);});}
/* ...and once the strip is honest it can reach ZERO others, which "You + 0 climbers . group
   chat" describes as a group. A pure function so both branches are executable: the empty one
   says plainly that nothing typed here reaches anybody yet, rather than trading one wrong
   claim for another. */
function crewChatParticipantLine(n){return n>0?("You + "+n+" climber"+(n===1?"":"s")+" \u00b7 group chat"):"Just you so far \u00b7 nobody else can read this yet";}
const CREW_ARCHIVE_GRACE_DAYS=3;const CREW_UNSETTLED_GRACE_DAYS=14;
function isReady(c,hasMessages){return !!(c&&crewAllConfirmed(c)&&(datesAgreed(c)||(c.date&&c.dateForced))&&c.meetPlace&&c.meetTime&&hasMessages);}
/* THE CREW JOURNEY, ONE DERIVATION (2026-11-14, owner: "guided, not gated"). The crew card shows a
   7-step strip -- Crew, Day, Meet-up, Ready, Climb, Log, Vouch -- and ONE next step. Every step is
   derived here from data the crew already carries; nothing new is stored. Nothing is LOCKED either:
   a later step can be opened at any time, it just says what it waits on.
   READY LISTS ITS PARTS so the card cannot say "3 of 3" and "Not ready yet" at once (it did: the old
   tracker counted three steps while the verdict also required the crew chat). Ready is done exactly
   when every part is. A `pending` row is a request to join, not a member (crewInCrew), so it never
   holds a step up. CLIMB becomes the current step on the agreed day whatever is still open, because
   on the day the plan is what it is.
   ctx: {hasMessages, logged, vouched, backcountry, today:"YYYY-MM-DD", nameOf(id) -> display name
   (0 is you), fmtDate(ymd)}. `waitingOn` is climber ids (0 = you); `summary` is one line of copy. */
/* crews.meet_time is text; the card writes 24h "05:30" (what existing rows hold) and shows "5:30 AM". An older free-text value ("Morning") is shown as written. */
function crewTimeLabel(t){if(!t)return "";var s=String(t);var m=/^(\d{1,2}):(\d{2})$/.exec(s);if(!m)return s;var H=+m[1];var ap=H>=12?"PM":"AM";H=H%12||12;return H+":"+m[2]+" "+ap;}
function crewStage(c,ctx){
  ctx=ctx||{};c=c||{};
  var today=ctx.today||localYmd();
  var nameOf=ctx.nameOf||function(id){return id===0?"you":"a crewmate";};
  var fmt=ctx.fmtDate||function(d){try{return new Date(d+"T12:00:00").toLocaleDateString(DLOCALE,{weekday:"short",month:"short",day:"numeric"});}catch(e){return d;}};
  var list=function(ids){var n=ids.map(nameOf);return n.length<2?(n[0]||""):n.slice(0,-1).join(", ")+" and "+n[n.length-1];};
  var org=(c._organizerId!=null)?c._organizerId:0;
  var others=crewInCrew(c).filter(function(m){return m.climberId!==0;});
  var myRow=(c.members||[]).find(function(m){return m&&m.climberId===0;});
  var myStatus=c._myStatus||(myRow&&myRow.status)||"confirmed";
  var inIds=[0].concat(others.map(function(m){return m.climberId;}));
  /* 1 CREW: everyone on the roster (not requesters) has said yes. */
  var waitCrew=(myStatus==="confirmed"?[]:[0]).concat(others.filter(function(m){return m.status!=="confirmed";}).map(function(m){return m.climberId;}));
  /* A crew of just you is not a crew yet (walkthrough 2026-11-14: a new crew showed Crew ✓ "Just you so far" and sent its organiser straight to picking a day with nobody invited). */
  var crewDone=waitCrew.length===0&&others.length>0;
  /* 2 DAY: the test datesAgreed/agreedDate apply everywhere else, or a day the organiser locked anyway. */
  var ds=(c.dates&&c.dates.length)?c.dates:(c.date?[c.date]:[]);
  var need=[0].concat((c.members||[]).filter(function(m){return m&&m.status==="confirmed"&&m.climberId!==0;}).map(function(m){return m.climberId;}));
  var acks=c.dayAcks||{};
  var picked=function(id){return ds.some(function(d){return (acks[d]||[]).indexOf(id)>=0;});};
  var dayDone=!!(datesAgreed(c)||(c.date&&c.dateForced));
  var agreed=agreedDate(c)||((c.date&&c.dateForced)?c.date:null);
  var waitDay=dayDone?[]:(!ds.length?[org]:need.filter(function(id){return !picked(id);}));
  var daySum=dayDone?(agreed?("Locked in: "+fmt(agreed)):"A day is locked in"):(!ds.length?"No days proposed yet":(ds.length+" day"+(ds.length===1?"":"s")+" proposed"+(waitDay.length?" · waiting on "+list(waitDay):" · none works for everyone yet")));
  if(!dayDone&&ds.length&&!waitDay.length)waitDay=[org];
  /* 3 MEET-UP: a place AND a time, both saved on the crew. The summary says what IS set. */
  var mp=c.meetPlace||"",mt=c.meetTime||"";
  var meetDone=!!(mp&&mt);
  var meetSum=meetDone?(mp+" · "+crewTimeLabel(mt)):mp?(mp+" · no time yet"):mt?(crewTimeLabel(mt)+" · no place yet"):"No place or time yet";
  /* 4 READY: its parts, named. Backcountry adds the safety check for everyone on the crew. */
  var sd=c.safetyDone||[];
  var waitSafety=ctx.backcountry?inIds.filter(function(id){return sd.indexOf(id)<0;}):[];
  var parts=[
    {key:"in",label:"Everyone in",done:crewDone,waitingOn:waitCrew},
    {key:"day",label:"Day agreed",done:dayDone,waitingOn:waitDay},
    {key:"meet",label:"Meet place and time set",done:meetDone,waitingOn:meetDone?[]:[org]},
    {key:"chat",label:"Said hi in crew chat",done:!!ctx.hasMessages,waitingOn:[]}
  ];
  if(ctx.backcountry)parts.push({key:"safety",label:"Safety check ("+(inIds.length-waitSafety.length)+" of "+inIds.length+")",done:!waitSafety.length,waitingOn:waitSafety});
  var partsDone=parts.filter(function(p){return p.done;}).length;
  var readyDone=partsDone===parts.length;
  var firstOpen=parts.find(function(p){return !p.done;});
  /* 5-7 CLIMB, LOG, VOUCH: from the agreed day on. */
  var dayReached=!!(agreed&&today>=agreed),dayPassed=!!(agreed&&today>agreed);
  var climbDone=!!ctx.logged||dayPassed;
  var steps=[
    {key:"crew",label:"Crew",short:"Crew",done:crewDone,waitingOn:waitCrew,summary:crewDone?"Everyone’s in":(others.length?("Waiting on "+list(waitCrew)+" to accept"):"Just you so far — invite your partners")},
    {key:"day",label:"Day",short:"Day",done:dayDone,waitingOn:waitDay,summary:daySum},
    {key:"meet",label:"Meet-up",short:"Meet",done:meetDone,waitingOn:meetDone?[]:[org],summary:meetSum},
    {key:"ready",label:"Ready",short:"Ready",done:readyDone,parts:parts,waitingOn:firstOpen?firstOpen.waitingOn:[],summary:readyDone?"Ready to climb":(partsDone+" of "+parts.length+" done · next: "+firstOpen.label.toLowerCase())},
    {key:"climb",label:"Climb",short:"Climb",done:climbDone,waitingOn:[],summary:climbDone?(agreed?"Climbed "+fmt(agreed):"Climbed"):dayReached?"Today":agreed?("On "+fmt(agreed)):"Waits on the day"},
    {key:"log",label:"Log",short:"Log",done:!!ctx.logged,waitingOn:[],summary:ctx.logged?"Logged":dayReached?"Log how it went":"After the climb"},
    {key:"vouch",label:"Vouch",short:"Vouch",done:!!ctx.vouched,waitingOn:[],summary:ctx.vouched?"Vouched":"After the climb, vouch for your partners"}
  ];
  var open=steps.filter(function(s){return !s.done&&(!dayReached||s.key==="climb"||s.key==="log"||s.key==="vouch");});
  var cur=open.length?open[0].key:null;
  return {steps:steps,current:cur,index:cur?steps.findIndex(function(s){return s.key===cur;}):steps.length,ready:readyDone,parts:parts,agreed:agreed,dayReached:dayReached,organizerId:org};
}
/* A crew whose days NEVER SETTLED is past too, once the LAST day anyone put forward is behind it (audit 2026-11-23): it read only the agreed day, so a crew where one member never confirmed stayed "active" forever -- live, a crew whose last day was Sep 13 was still on both members' list in late November, and never reached the Past card's Log / Vouch / Climb with them again. A crew with no day at all stays active: nothing has passed. An unsettled crew waits LONGER (CREW_UNSETTLED_GRACE_DAYS) than a settled one: its members may still be finding a new day, and any day they put forward on the card moves the cutoff on. */
function isArchivedCrew(c,logs){if(!c)return false;/* CLEARED is the climber taking the crew off their lists (the Clear of 0370, and Remove this crew on a crew whose climb is gone), so it stays gone whatever its day says. */if(c.dismissed||c.cleared)return true;if((logs||[]).some(l=>l.crewId===c.id))return true;const settled=agreedDate(c)||c.date||null;const ad=settled||(c.dates||[]).slice().sort().pop()||null;const passed=!!ad&&Math.floor((Date.now()-new Date(String(ad).slice(0,10)+"T12:00:00").getTime())/86400000)>(settled?CREW_ARCHIVE_GRACE_DAYS:CREW_UNSETTLED_GRACE_DAYS);/* ARCHIVED files a past crew away, but yields to a day still ahead (review 2026-11-24): a crewmate who puts a new day forward brings the crew back to your active list, Calendar and reminders. */if(c.archived)return !ad||passed;return passed;}
/* THE NEXT MEETUP IS THE NEXT ONE, NOT THE FIRST ONE. Both group surfaces used to take
   `events.sort(byDate)[0]` and label it "Next meet", so a group whose meetups are all behind it
   advertised its OLDEST as upcoming -- observed on a CI capture as "Next meet Jun 27" on 4 Sep.
   The upcoming test is `daysUntil(d)>=0`, which is the app's own rule for crews rather than a
   second one invented here, and it counts TODAY as upcoming: a meet this evening has not gone.
   Returns null when nothing is ahead, so a caller renders nothing rather than a past date. */
/* "No events scheduled yet — plan the first one" is true of a group that has never held one and
   FALSE of a group whose meetups are simply all behind it -- which is what filtering the calendar
   to upcoming creates. Two states, two sentences, and neither invents a number. */
function groupEventsEmptyLine(total,upcoming){if(upcoming>0)return"";return total>0?"No upcoming events — plan the next one.":"No events scheduled yet — plan the first one.";}
function nextMeetup(evs){const up=(evs||[]).filter(function(e){return e&&e.date&&daysUntil(e.date)>=0;});if(!up.length)return null;return up.slice().sort(function(a,b){return a.date<b.date?-1:1;})[0];}
function daysUntil(ds){if(!ds)return null;try{const t=new Date();t.setHours(12,0,0,0);const d=new Date(ds+"T12:00:00");return Math.round((d-t)/86400000);}catch(e){return null;}}
function futLabel(ds){const n=daysUntil(ds);if(n==null)return "";return n<0?"past":n===0?"today":n===1?"tomorrow":"in "+n+" days";}










/* The onboarding "YOUR GRADES" selects — a climber's OWN level, not a route's. Given the
   modifier rungs the route scale gained (see ADDR_YDS), leaving these without a + would mean
   the app can record that a route is 5.9+ but not that you climb 5.9+. Safe to widen: these
   feed compat(), which parses the string with /5\.(\d+)([a-d]?)/ rather than indexing this
   array, so "5.9+" scores as 5.9 and no ranking shifts. */
const YDSL=["5.6","5.6+","5.7-","5.7","5.7+","5.8-","5.8","5.8+","5.9-","5.9","5.9+","5.10-","5.10a","5.10b","5.10","5.10c","5.10d","5.10+","5.11-","5.11a","5.11b","5.11","5.11c","5.11d","5.11+","5.12-","5.12a","5.12b","5.12","5.12c","5.12d","5.12+","5.13-","5.13a","5.13b","5.13","5.13c","5.13d","5.13+","5.14-","5.14a","5.14b","5.14","5.14c","5.14d","5.14+"];
const VL=["V0-","V0","V0+","V1-","V1","V1+","V2-","V2","V2+","V3-","V3","V3+","V4-","V4","V4+","V5-","V5","V5+","V6-","V6","V6+","V7-","V7","V7+","V8-","V8","V8+","V9-","V9","V9+","V10-","V10","V10+","V11","V12","V13","V14","V15","V16","V17"];
/* The route page's section header (RSL, below) is SL plus a visible rule and a wider gap, so one section reads as ended before the next begins.
   Its spacing is the route page's one rhythm: 12px from the header to the first card, as between any two cards (ROUTE_GAP);
   a FIRST header (the top of a sub-tab) takes no top margin, so the tab bar sits as far above it as above a card. */
const ROUTE_GAP=12;
/* A closed DROPDOWN row (Access & regulations, Active fire, Float plan) is its own topic, not one more card in the group above it. At ROUTE_GAP it hugged that
   unrelated card and read as part of it (owner, 2026-10-24: "clumping against box above"), so a fold takes twice the card gap on both sides. */
const FOLD_GAP=ROUTE_GAP*2;
/* On a route page (ConfidenceCtx is provided by App around RouteDetail) a heading whose text names an editable field carries that field's confidence level and a ⚑ Flag control (0307–0309) — the ONLY place the ⚑ Flag button renders; the Add or fix info sheet's field rows show the level alone (owner, 2026-10-15). Outside a route page the context is null and nothing is added.
   `wp` names a waypoint TYPE whose map-legend icon the heading carries: the same glyph in the same colour the route map's legend and pins draw (WP_STYLE), so a section that IS one of those things reads as the pin it describes — CAMPING & BIVY the Campsite tent, APPROACH the Approach arrow, GETTING THERE the Trailhead signpost (drawn icons, WP_SVG). Only where the whole section is that one type: a heading whose content spans several (WAYPOINTS, DESCENT) takes none, because one glyph would mislabel it. aria-hidden, because the heading text already names it. */
/** @param {{children?: import("react").ReactNode, action?: import("react").ReactNode, first?: boolean, divider?: boolean, wp?: string|null}} p — every field optional: Challenges.tsx renders `<MeH>` (= SL) with children alone, and a JS destructuring infers REQUIRED props. */
const SL=({children,action,first,divider,wp})=>{const _cx=useContext(ConfidenceCtx);const _k=_cx&&_cx.levels?headKey(children):null;const _lv=_k?_cx.levels[_k]:null;return <div data-section-head={divider?"":undefined} style={{display:"flex",alignItems:"center",gap:8,marginTop:first?(divider?0:2):(divider?30:18),marginBottom:divider?ROUTE_GAP:9,...(divider&&!first?{borderTop:"2px solid "+C.borderHi,paddingTop:16}:null)}}><span style={{flex:1,minWidth:0,display:"flex",alignItems:"center",flexWrap:"wrap",columnGap:7,rowGap:4,paddingLeft:wp?21:0}}><span style={{display:"flex",alignItems:"center",gap:8,minWidth:0,marginLeft:wp?-21:0}}>{wp?<span aria-hidden="true" style={{color:wpColor(wp),fontSize:14,lineHeight:1,flexShrink:0,width:14,textAlign:"center"}}>{wpGlyph(wp)}</span>:null}<span role="heading" aria-level={2} style={{fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,lineHeight:1.15,color:C.text,letterSpacing:0.7,textTransform:"uppercase",minWidth:0}}>{children}</span></span>{_k&&_cx.waiting&&_cx.waiting[_k]&&_cx.onWaiting?<WaitingMark label={children} onOpen={function(){_cx.onWaiting(_k);}}/>:null}{_lv||(_k&&_cx.onFlag)?<ConfChip level={_lv} label={children} onFlag={_cx.onFlag?function(){_cx.onFlag(_k,children);}:null}/>:null}</span>{action?<span style={{marginLeft:"auto",display:"inline-flex",alignItems:"center",flexShrink:0}}>{action}</span>:null}</div>;};
/* ONE LOOK FOR A CARD'S TITLE AND ONE FOR A LABEL INSIDE IT. The route page had 20 card titles in six
   colours of blue/red/green/teal/purple text and 8 in-card labels in three greys at three sizes, so no two
   cards read as one system — and a label at #8b949e over copy at #99a3ad could not be told from it. The
   title is now SL's look one size down (white, tracked, uppercase), and the colour a card used to carry in
   its text survives as `tone` on a bar, so KNOWN HAZARDS still reads red at a glance.
   2026-11-23 (owner, the new look): headings draw in the display face (lib/fonts.js) and the DEFAULT bar is
   gone — a coloured rail beside an uppercase title on a rounded card was the most recognisable template
   pattern in the app. A bar now appears only where a card passes `tone`, so it means something. */
const RSL=(p)=><SL divider {...p}/>;
export const SUB_LABEL={fontSize:10,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.6};
const MeH=SL;

/* ── Text boxes grow while you type. ─────────────────────────────────────────────────────
   Installed ONCE, globally, by useRichTextareas() rather than added to each text box by hand: a
   per-call-site version covers the boxes that existed the day it was written and silently misses
   every one added after. Delegation on the document covers modals and lazy chunks too.
   This used to pin a floating format bar above EVERY textarea as well. A textarea cannot draw
   bold, so the bar could only type markers ("**", "_", "- ") — and all but two of those boxes are
   printed as plain text, so the markers reached the screen as literal asterisks. Formatting now
   lives only where it renders: RichEditor (above renderMD), used by the trip report and comments. */
function _autosize(el){
  if(!el||el.dataset.noAutogrow==="1")return;
  const max=Math.max(160,Math.round((window.innerHeight||800)*0.5));
  el.style.height="auto";
  /* + the border: scrollHeight leaves it out, so every grown box was 2px short of its text and clipped it */
  const h=Math.min(el.scrollHeight+el.offsetHeight-el.clientHeight,max);
  el.style.height=h+"px";
  el.style.overflowY=el.scrollHeight>max?"auto":"hidden";
}
function _installRichTextareas(){
  if(typeof document==="undefined"||document.__cmRichInstalled)return function(){};
  document.__cmRichInstalled=true;
  const grow=function(e){if(e.target&&e.target.tagName==="TEXTAREA")_autosize(e.target);};
  document.addEventListener("focusin",grow,true);
  document.addEventListener("input",grow,true);
  return function(){
    document.removeEventListener("focusin",grow,true);
    document.removeEventListener("input",grow,true);
    document.__cmRichInstalled=false;
  };
}
function useRichTextareas(){useEffect(function(){return _installRichTextareas();},[]);}

/** @type {Record<string, string>} */
const EMOJI_ICON={"🤝":"crews","👥":"crews","👍":"award","🛡":"shield","📍":"pin","🧗":"flag","⚠":"alert","🚨":"alert","🏔":"mountain","⛰":"mountain","🪨":"mountain","📋":"doc","📝":"doc","📄":"doc","📅":"calendar","💬":"chat","📣":"megaphone","✅":"check","⬇":"download","🔗":"link","🗺":"map","🧭":"explore","🔍":"search","🎯":"target","🎉":"award","👏":"award","🏆":"award","🔔":"bell","📷":"camera","📸":"camera","💡":"bulb","🧠":"bulb","📊":"chart","⚙":"settings","✎":"log","✏":"log","🔖":"flag","🎒":"download"};
function notifIcon(n){var s=((((n&&n.text)||"")+" "+((n&&n.tab)||""))).toLowerCase();if(/kudos/.test(s))return "award";if(/vouch/.test(s))return "shield";if(/report|trip|climbed/.test(s))return "doc";if(/crew/.test(s))return "crews";if(/friend|request/.test(s))return "user";return "bell";}
















/* RAPPELS AS A CLIMBER REPORTED THEM -- three answers from the log form's descent section, kept
   on the report's `cond` beside the times: rapCount (how many), rapLongestM (the longest one, in
   METRES like every pitch length) and rapRope (which rope they used). rappelReportsOf() is what
   the route page's RAPPELS section shows under the catalog's own: the count most parties gave,
   the longest rappel ANY of them measured, and the rope most of them carried. It never replaces
   the catalog's headline count -- check:rappel-single-rope keeps that one honest. */
/* WHERE THE PARTY SLEPT, from the log form's GETTING THERE section: cond.nights is a count kept as a
   STRING ("0" = a day trip, so it survives the form's truthiness filter) and cond.camps the camps in the
   order slept in, by the names the route's CAMPING & BIVY list uses. campLabel() names the row the way
   the answer reads: a camp is "Camped", a bare count "Nights out", a zero "Trip". */
function nightsText(n){if(n==null||n==="")return "";var k=parseInt(n,10);if(isNaN(k))return "";return k===0?"Day trip":k+" night"+(k===1?"":"s");}
function campSummary(c){if(!c)return "";var camps=Array.isArray(c.camps)?c.camps.filter(Boolean):[];return [nightsText(c.nights),camps.join(" \u2192 ")].filter(Boolean).join(" \u00b7 ");}
function campLabel(c){return c&&Array.isArray(c.camps)&&c.camps.length?"Camped":(c&&String(c.nights)==="0"?"Trip":"Nights out");}
function rapSummary(c){if(!c||!c.rapCount)return "";var l=Number(c.rapLongestM);return c.rapCount+(l?" · longest "+uLenN(l)+" "+uLenUnit():"")+(c.rapRope?" · "+c.rapRope:"");}
function rappelReportsOf(activity){var rs=(activity||[]).filter(function(a){return a&&a.cond&&Number(a.cond.rapCount)>0;});if(!rs.length)return null;var mode=function(xs){var t={};xs.forEach(function(x){t[x]=(t[x]||0)+1;});var e=Object.entries(t).sort(function(a,b){return b[1]-a[1];});return e.length?{value:e[0][0],n:e[0][1]}:null;};var counts=rs.map(function(a){return Number(a.cond.rapCount);});var lens=rs.map(function(a){return Number(a.cond.rapLongestM);}).filter(function(n){return n>0;});var ropes=rs.map(function(a){return a.cond.rapRope;}).filter(Boolean);var dates=rs.map(function(a){return a.date;}).filter(Boolean).sort();return {n:rs.length,count:mode(counts),min:Math.min.apply(null,counts),max:Math.max.apply(null,counts),longestM:lens.length?Math.max.apply(null,lens):null,rope:mode(ropes),latest:dates.length?dates[dates.length-1]:null};}











/* The per-tab how-to, read by the full Help guide (Menu › How ClimbMatch works), a section per tab. The headline boxes used to carry a "?" that showed a tab's section on its own; they name the screen you are on instead now, so the guide is the one reader. Each entry is [icon, title, blurb, steps]; a title must match the nav label exactly (check:boot). */
const HELP_FEATS=[["","Home","Where you land — what needs doing, and what you were in the middle of.",["Along the top: the ★ opens your objectives, the bell your notifications, the calendar your upcoming climbs, the speech bubble your messages, and the three-line button the Menu.","Finish setting up lists what your profile is still missing — grades, bio, availability, your conditions — and Find jumps straight to climbs, climbs near you, partners or crews.","Jump back in takes you straight to your objectives, your crews, logging a climb, and everything you’ve saved.","Alerts collects everything in one place — what’s waiting on you first (friend requests, crew and group invites, requests to join your crews, unread messages, climbs to confirm), then your notifications.","For no-signal days, tap Manage areas, then Pin & download a state: its climbs are saved on this device. Pinned states stay on Home, with Update all when there is newer beta."]],["","Climbs","Find and research any objective — rock to ice to peaks.",["Pick a state, then drill into a range, peak or crag to see its climbs.","Missing something? Under an area’s list, Add a climb or Add an area — each is checked before it shows.",tx("In an area’s route list, tap a discipline chip, or Filters to narrow by discipline, grade, stars, pitches and length."),"Open any climb for its tabs: Overview, Plan, Conditions, Reports, Safety, Find and Photos. A climb with nothing to plan skips Plan, and one with no forecast to read skips Conditions.","Conditions reads the forecast for you: a score for each coming day on a crag, or flags and a suggested start time on an alpine, ice or mountaineering climb.","Reports holds trip reports and the community consensus, which sums up what recent reports agree on.","On Plan, see the route map (with Download GPX when the route has a line), the Gear list, a recommended day-by-day trip plan where one is on file, and build your own itinerary.","Safety lists known hazards, cell coverage and rescue notes, and holds a float plan for the climb. Find lists climbers who want to do it.",tx("Tap Save to add a climb to your objectives — the ★ in the header opens them."),tx("Tap ↗ Share to send a route into a partner’s chat, or copy its link and a summary to paste anywhere."),tx("Tap Log at the top of a climb for a Quick log (tick, date and stars) or a Full log (partners, notes and a report). Add a photo with + Add photo on its Photos tab, and use the edit pencils to suggest a correction."),tx("Tap Start a crew at the top of a climb to plan it with partners."),"For no-signal days, download a whole state from Manage areas on Home. Only climbs work offline — photos and map tiles aren’t saved. To keep one climb’s map, photos and topos too, tap Save offline under its map."]],["","Crews","Find a crew or a partner, then plan the climb together.",["Crews has two views: Mine, the crews you are in, and Find, where you look for open crews and climbers. Tapping Crews opens Mine once you have a crew, and Find while you have none.","Search any climber by name at the top of Find.","Choose where to look under Search by — your climbs and areas, a route, a peak, an area, or everyone — then set Distance to near your zip or near where you are now. Open crews come first, then climbers.","Add a zip in Edit profile to search near home. Nobody sees your zip — other climbers see only how far away you are.","Open a climber’s profile to check their vouches, then add them as a friend, message them, or invite them to a crew with a note.","Ask to join an open crew, or start one with Start a crew here at the end of the list. Turn off List me in partner browse to keep yourself out of the list.","Add partners as friends, then invite them to a crew — or invite anyone by email, no account needed yet. Your friends and pending requests are in the Menu, under Friends and Requests.",tx("Tap + Create a crew and pick one of your saved climbs — or an area, for a crag session — or start one with a friend from your friends list."),"Plan it in the crew chat: propose days, and the crew is Ready once every confirmed member picks the same day.","As organizer, accept or decline requests to join your crew."]],["","Groups","Standing communities with members and moderators.",["Open Groups from the Menu. Your groups leads with your next event, then your groups and their latest posts; Discover lets you search by name, focus, or area, then join — open or request-to-join.","Moderators can set a group Public (shown in search) or Private (hidden, invite-only).","The creator can add or remove moderators anytime; moderators approve requests, invite, and remove members.","Events lists what’s coming up across every group you’re in, and Going narrows it to the ones you said yes to. Your posts and the posts you’ve saved open from the foot of Your groups.",tx("In a group’s Discussion, sort posts by Most relevant, Recent activity or New posts. Tap Like, or press and hold it for every reaction; a post’s ⋯ menu saves it, reports it or blocks its author."),"Share sends a group post’s link to a friend or one of your crews, or copies it. The link carries no words from the post: only the group’s members can open it.","Every discussion — a climb, an area, a trip report, a photo or a group post — sorts by Most relevant, Newest or Oldest. A comment’s ⋯ edits, reports or blocks its author, and comments from climbers you’ve blocked are hidden.",tx("A group’s Events tab lists what’s coming up, then its past events; tap one to see who’s going and RSVP.")]],["","Logbook","Your objectives, completed climbs, challenges and everything you’ve saved — in one place.",["Objectives lists the climbs you’ve saved; each one’s button shows where its crew stands — Find partners, Forming, or Ready.","Log a climb and it’s added to Completed and ticked ✓ in Objectives.","Completed is your running tick list; Challenges tracks your milestones and recognized lists.","Saved gathers the routes, peaks and areas you’ve saved, and your itineraries.","Build your own tick-lists under Objectives, and share them or make them public.","When a friend tags you on a climb, it shows in Notifications with I was there and Wasn’t me — your answer decides how it counts on Ranks."]],["","Ranks","Leaderboards of real climbers, by discipline and metric.",["Pick a Climbing type (the discipline) and a Ranking — send points, onsight points, sends, peaks, vert, days, top climbs or contributions. Ranks opens on Days near you (Overall when your profile has no home zip we can place on the map).","This month: Days, Sends and Vert since the 1st of the month, for every logged climb. They start again on the 1st, so a good month puts anyone near the top.","Contributions are points for what you added that went live — a new climb 10, a photo or topo 5, a new area, a correction, area detail or topo line 2, a sun vote, start location or pairing 1 — each kind once per climb. A public trip report scores 2 (once per climb a month); logging a climb on its own scores nothing here, since it counts on the climbing boards. The same points make each area's Top contributors, and a route counts on its crag, its area and its state. The Top contributor badge needs first place there, at least 10 points, and someone else contributing there too.","Switch scope: Overall, Near me (by your home zip), Friends, or By area. A row shows your match % with that climber, as Find partners does, when they are listed for partners and you share enough to score.","Send points: only climbs a tagged partner confirmed, or that you recorded with GPS, score. Every different climb you send scores once, weighted by its grade, so a deep ladder of hard climbs outranks a single hard tick. Boulder, ice and mixed grades are converted to one scale, so every type compares fairly on All. A top-rope or a follow scores one letter grade lower.","Onsight points work the same way for climbs you onsighted or flashed on your first logged go, and also count only climbs a partner confirmed or GPS backs.",tx("Tap anyone’s number to see the climbs behind it: each climb, its grade and tick, and what it scored. Climbs a climber keeps private are counted but not named."),"A board reads the climbing type you picked. Vert adds the height of each climb you finished in the last 12 months: a peak’s gain from the trailhead, or a crag route’s length. Days counts days with a logged climb, and Peaks counts different summits logged as Summit. A conditions report is not a climb, so it counts on no board.","Only catalog climbs count. On Send and Onsight points a climb scores when a partner you tagged confirms it (that partner must be your friend, with a confirmed email, and any one partner covers up to 12 of your climbs a year) or when you attach a recorded GPS track of it. A photo alone, or a climb nobody backed, scores nothing there. Every other board counts every climb you log. Repeats count once, and a climb a tagged partner denies counts nowhere.","You appear on a board once you have scored on it, and tied scores share a rank. Each board lists the top 100, and your own row is pinned under the list when you are further down.",tx("Tap anyone to view their profile. See something off? Open their profile and tap Report. Turn off Show me on leaderboards in Settings to leave the boards.")]],["","Safety & vouches","What helps you judge a new partner.",["Your profile shows a verified tick once your email is confirmed, and the vouches partners have given you. Every vouch rests on a climb you did together, and shows it.","Vouches rate safety and judgment, communication, reliability, preparation, fitness and pace, and teamwork, and can tag skills like glacier travel or self-arrest.","Fill in a float plan under Float plans at the foot of Crews — every one you save is kept there — then share, email or save it as a PDF for someone staying home — ClimbMatch doesn’t alert anyone for you.","Routes surface known hazards and the latest conditions; download your state from Manage areas on Home to keep every climb on your phone for no-signal days.","Report or block anyone who doesn’t belong — a block takes effect right away. Settings › Privacy & safety › Blocked climbers lists everyone you have blocked, to unblock them."]],["","Profile","How you show up to other climbers.",["Profile is the last tab on the bottom bar.",tx("Tap Menu (the three-line button at the top right): your profile is the card at the top, with shortcuts, help, settings and sign in/out below it."),"Your Profile tab is the page other climbers see, in the same order: your grades, certifications, pace and availability, then your résumé and logged climbs. Where they see how well you match, you see what that match reads.",tx("Tap Edit on any section to change it, and Preview to see the page exactly as others do."),"That card, only for you, names each part of your profile the match % reads and which are still blank.",tx("Tap My climbing résumé for a one-page summary of your sends, courses and experience — you choose whether others can open it."),"Skills, Vouches and Objectives are tabs under your header. Your Year in Climbing recap and the reports you’ve filed sit near the bottom of Overview.",tx("Tap Settings for units, privacy and notifications.")]]];
/* The Partners tab's glossary, shown under its how-to in the full Help guide (lib/Help.jsx). */
const PARTNER_NUMBERS=[["Match %","Shown on partner cards: it blends where you climb (shared objectives or the areas you both list), grade range, disciplines, pace, availability overlap, reliability, and whether each of you is verified. Open a climber's profile to see how you match, line by line."],["Verified climber","Account email confirmed."]];



/* EMERGENCY & RESCUE is about the COUNTY the climb is in: US search and rescue is run by that county's sheriff. It used to list every Utah county it knew under a Utah climb, so Castleton Tower above Moab led with Utah County and Salt Lake County. The county is the route's own stored `emergency.county` (researched, or a climber's edit through the pencil), else the county its coordinate falls in (lib/rescueCounty.js); the dispatch line shown is THAT county's only, and a county with no verified number shows none rather than a neighbour's. *//* What the card says, worked out apart from drawing it: the printed route sheet (lib/routeSheet.js) prints the same facts. `_look` is useCountyAt's answer. */function emergencyFacts(route,mountain,_look){var st=mountain;var g=0;while(st&&st.areaType!=="state"&&st.parentId&&g<8){st=MOUNTAINS.find(function(x){return x.id===st.parentId;});g++;}var stateName=(st&&st.areaType==="state")?st.name:((mountain&&mountain.region)||"");var cst=mountain;var g2=0;while(cst&&cst.areaType!=="country"&&cst.parentId&&g2<10){cst=MOUNTAINS.find(function(x){return x.id===cst.parentId;});g2++;}var countryName=(cst&&cst.areaType==="country")?cst.name:"United States";var stored=route.emergency||{};var looked=_look.status==="ok"&&_look.value?_look.value:null;var _cp=countyPlace(stored.county||(looked?looked.county:null),(looked&&!stored.county&&looked.state)||stateName||(looked&&looked.state));var county=_cp?_cp.county:null;var cState=_cp&&_cp.state?_cp.state:stateName;var EM_NUM={"United States":["911",county&&/county$/i.test(county)?"dial 911 first — it reaches the "+county+" sheriff, who runs search and rescue here.":county?"dial 911 first — it reaches the dispatcher who coordinates search and rescue in "+county+".":"dial 911 first — it reaches the county sheriff, who coordinates search and rescue for this area."]};var em=EM_NUM[countryName]||["112","dial 112 — the EU-wide emergency number reaches local police, fire, and ambulance dispatch."];var local=countryName==="United States"?sarFor(cState,county):null;var place=county?county+(cState?", "+cState:""):stateName;return {stored:stored,county:county,em:em,local:local,place:place};}function EmergencyRescueCard({route,mountain,onEdit}){var _pt=climbPoint(route,mountain);var _look=useCountyAt(_pt[0],_pt[1]);return (function(){var _ef=emergencyFacts(route,mountain,_look);var stored=_ef.stored,county=_ef.county,em=_ef.em,local=_ef.local,place=_ef.place;return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:"1px solid "+C.border}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:place?2:8}}><CardHead tone={C.amber}>EMERGENCY & RESCUE</CardHead>{onEdit?<AreaEditIconButton onClick={onEdit} title="Edit emergency and rescue contacts" C={C}/>:null}</div>{place?<div style={{fontSize:12,color:C.textSub,marginBottom:8}}>{place}</div>:null}{(function(){var rows=[["Dispatch / ranger",stored.sheriffDispatch],["Ranger station",stored.rangerStation],["Nearest hospital",stored.nearestHospital],["County",stored.county]].filter(function(x){return x[1];});if(!rows.length&&!stored.notes)return null;return <div>{rows.map(function(x,i){return <div key={"re"+i} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"4px 0",borderBottom:"1px solid "+C.borderLight}}><span style={{fontSize:12,color:C.textSub,flexShrink:0}}>{x[0]}</span><span style={{fontSize:12,color:C.text,fontWeight:600,textAlign:"right"}}>{x[1]}</span></div>;})}{stored.notes?<div style={{fontSize:11.5,color:C.textMuted,padding:"4px 0",lineHeight:1.4}}>{stored.notes}</div>:null}</div>;})()}<div style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid "+C.borderLight}}><span style={{fontSize:12,color:C.textSub}}>Emergency</span><span style={{fontSize:12,color:C.amber,fontWeight:700}}>{em[0]}</span></div><div style={{fontSize:12,color:C.textSub,lineHeight:1.55,padding:"8px 0 2px"}}>{"In an emergency, "+em[1]}</div>{local&&!stored.sheriffDispatch?<div><div style={{fontSize:11.5,fontWeight:800,letterSpacing:0.4,color:C.label,margin:"6px 0 3px"}}>NON-EMERGENCY DISPATCH · VERIFY BEFORE YOU RELY ON IT</div><div style={{display:"flex",justifyContent:"space-between",gap:12,padding:"4px 0",borderBottom:"1px solid "+C.borderLight}}><span style={{fontSize:12,color:C.textSub}}>{local[0]}</span><span style={{fontSize:12,color:C.amber,fontWeight:600}}>{local[1]}</span></div></div>:null}<div style={{fontSize:11.5,color:C.textMuted,lineHeight:1.5,paddingTop:7}}>{"Save the "+(county&&/county$/i.test(county)?county+" sheriff":"local ranger or sheriff")+" dispatch number before you lose signal — and confirm it with the "+(county&&/county$/i.test(county)?"county":"agency")+" before you go."+(onEdit&&!stored.sheriffDispatch&&!stored.rangerStation&&!stored.nearestHospital?" Know the local ranger station, hospital or dispatch line? Add it with Edit above.":"")}</div></div>;})();}







/* `onRemove` is what makes this strip's own photos removable, and it is passed at ONE call site
   on purpose: your own profile. FullProfile and TripReport render other people's photos through
   this same component, so handing them a remove control would let one climber take down
   another's. Absence of the prop is the gate -- the same way `onAdd` already gates adding. */
/* ── Photo descriptions (WCAG 1.1.1) ────────────────────────────────────────────────────────
   A photo that IS the content needs a text alternative, and only the person who took it knows
   what it shows. So every upload flow offers this one optional field, and photoAlt() prefers
   those words over the fallback the app can build on its own (caption, route, author) — which
   labels a photo but cannot say what is in it. One component, so seven upload flows cannot
   drift into seven different labels. The label is VISIBLE, not placeholder-only: a placeholder
   vanishes as soon as you type, which is the 3.3.2 finding the audit made about sign-in. */
const PHOTO_ALT_MAX=250;
function photoAltsOf(ps){var o={};(ps||[]).forEach(function(p){var a=p&&typeof p.alt==="string"?p.alt.trim():"";if(p&&p.url&&a)o[p.url]=a;});return Object.keys(o).length?o:undefined;}
function photoAlt(desc,fallback){const d=String(desc||"").trim();return d?d.slice(0,PHOTO_ALT_MAX):(fallback||"");}
function ticksFor(name){const out=[];ROUTES.forEach(r=>{(r.activity||[]).forEach(a=>{if(a.user===name)out.push({route:r,mtn:MOUNTAINS.find(m=>m.id===r.mountainId)||{},date:a.date,tickType:a.tickType,stars:a.stars,user:a.user,avatar:a.avatar,condTags:a.condTags,text:a.text,partners:a.partners,cond:a.cond});});});return out.sort((a,b)=>(b.date||"").localeCompare(a.date||""));}
/* ticksFor matches on a DISPLAY NAME, which belongs to neither id space, so it will happily
   hand one person's climbing history to anyone who shares their name. Eleven names author
   seed activity (Maya Chen 11 rows, Alex Torres 8, Jordan Park 7 … and "Nathan Barber", the
   seed ME). Two real identities can collide with them:
     - ME. `ME.id` is never reassigned — it is `0` signed in or out — while `ME.name` becomes
       the real account's profile name. So a numeric-id test says "seed" for a real account.
       The sign-in reset already clears `ME.ticks`, which is what makes Resume/TickList fall
       through to this name scan in the first place.
     - A DB-backed friend. `{id,name,avatar,…}` under a uuid, and the friends list opens
       FullProfile with it (partner-search rows are inert on purpose, so they cannot).
   Attributing to the wrong person is not cosmetic here: the Classic climbs Leaderboards
   badge (classics_b) COUNTS these rows, so a collision scores. Same rule as
   everywhere else in this codebase — never invent identity, and keep the id spaces apart. */
/* ONE PREDICATE FOR "IS THIS A SEED IDENTITY". The gate below was inline, so it existed in
   exactly one place and every other reader had to re-derive it — and one did not. Home's
   friend feed matched seed activity by DISPLAY NAME (`connections.some(c=>c.name===x.a.user)`)
   with no identity check, so a DB-backed friend called "Maya Chen" was shown her 11 seed
   climbs as their recent activity. It never calls ticksFor and never writes `===ME.name`, so
   check:seed-history — the guard built for exactly this class — could not see it. Exported so
   a second reader gates the same way instead of re-deriving the rule. */
const seedIdentity=c=>!!(c&&typeof c.id==="number"&&(c.id!==0||!DB_UID));
const seedHistoryFor=c=>seedIdentity(c)?ticksFor(c.name):[];
/* How many climbs an example climber's RÉSUMÉ lists: the same source Resume's `baked` reads. The partner card's "N climbs" chip opens that résumé, and it printed `routesLogged` (a stored total, 156 for Maya) above a résumé listing 9 -- the owner's "check for other broken buttons" (2026-10-23). `routesLogged` still feeds Ranks, where it is a total and says so. */
const resumeClimbCount=c=>(c&&c.ticks)?c.ticks.length:seedHistoryFor(c).length;

/* THE SAME QUESTION AS pubName, asked of a RAW postgrest row. Profile rows reach the app in two
   spellings — `show_name` straight off an embed, `showName` once a hook has mapped it — and every
   consumer that guessed wrong answered "no" and fell through to a handle, or skipped the gate
   entirely and published the real name. #1619 fixed the useProfilesByIds path; the MESSAGE embeds
   are the other one, and they did not even select the column. Accepting both spellings is what
   stops a third reader inventing a fourth answer. */
function pubNameRow(p){return p?pubName({name:p.name,username:p.username,showName:!!(p.showName||p.show_name)}):"";}/* A `profiles` ROW AS A GROUP MEMBER, in ONE place. Two surfaces build this object -- the
group detail roster and the Groups explore card -- and they were not built the same way: the
detail view maps the row through pubNameRow(), and the card did not resolve DB rows at all.
A hoist is not a single source of truth until every site uses it, so both call this.
THE PUBLIC name, not the stored one: this object is a group's whole vocabulary for a person,
and `.name` is read by the roster row, the moderator chip, the mention picker, the text a
mention INSERTS and the "Notified X" toast. */function groupMemberFromRow(p){return p?{id:p.id,name:pubNameRow(p)||"Climber",avatar:p.avatar||"",username:p.username,showName:!!p.showName,_profile:true}:null;}
/* A SUGGESTED HANDLE for an account that has none (signup asks only for a name): the same lower-case letters pubName already shows others, cut to 16, plus four digits so it rarely collides on the unique column. The editor prefills it; the climber can change it. */
function suggestUsername(name){var b=(name||"").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,16);if(b.length<3)b="climber";return b+String(1000+Math.floor(Math.random()*9000));}
function pubName(p){if(!p)return "";if(p.showName&&p.name)return p.name;var u=p.username||((p.name||"").toLowerCase().replace(/[^a-z0-9]/g,""));return u?("@"+u):(p.name||"Climber");}
function pubFirst(p){if(!p)return "";if(p.showName&&p.name)return p.name.split(" ")[0];var u=p.username||((p.name||"").toLowerCase().replace(/[^a-z0-9]/g,""));return u?("@"+u):((p.name||"Climber").split(" ")[0]);}
function cById(id){return CLIMBERS.find(function(c){return c.id===id;})||(FILLER_CLIMBERS&&FILLER_CLIMBERS.find(function(c){return c.id===id;}))||null;}
const GROUPS=DEMO_FILLERS?[{id:"group_wasatch_trad",name:"Wasatch Trad Collective",disciplines:["Trad","Sport","Alpine"],kind:"Trad",accent:C.green,location:"Salt Lake City, UT",areaId:"ut_wasatch_range",areaName:"Wasatch Range",lat:40.698,lng:-111.677,blurb:"Crack addicts and multipitch partners across the Wasatch. Weekly Little Cottonwood meetups, beginner-friendly.",memberIds:[1,3,1002,1005,1011,1019,1027],moderatorIds:[1],ownerId:1},{id:"group_slc_boulder",name:"SLC Bouldering Collective",disciplines:["Bouldering"],kind:"Bouldering",accent:C.orange,location:"Salt Lake City, UT",areaId:"ut_wasatch_range",areaName:"Wasatch Range",lat:40.698,lng:-111.677,blurb:"Indoor sessions midweek, Joe’s Valley and Triassic on weekends. All grades.",memberIds:[2,1004,1007,1013,1031],moderatorIds:[2],ownerId:2},{id:"group_alpine_start",name:"Alpine Start · Big Cottonwood",disciplines:["Alpine","Ice","Mountaineering"],kind:"Alpine",accent:C.blue,location:"Big Cottonwood Canyon, UT",areaId:"ut_wasatch_range",areaName:"Wasatch Range",lat:40.698,lng:-111.677,blurb:"Pre-dawn objectives, long ridgelines, and early-season ice. Solid partners only.",memberIds:[1,1001,1009,1021,1033,1042],moderatorIds:[1],ownerId:1},{id:"group_women_climb",name:"Women Who Climb SLC",disciplines:["Sport","Bouldering","Trad"],kind:"Community",accent:C.teal,location:"Salt Lake City, UT",areaId:"ut_wasatch_range",areaName:"Wasatch Range",lat:40.698,lng:-111.677,blurb:"Skills nights, mentorship, and a welcoming crew for every discipline.",memberIds:[3,1006,1015,1023],moderatorIds:[3],ownerId:3}]:[];
const REACTIONS=[{k:"psych",e:"🤩",l:"Psych"},{k:"fire",e:"🔥",l:"Fire"},{k:"helpful",e:"💡",l:"Helpful"},{k:"solid",e:"👍",l:"Solid"},{k:"concern",e:"⚠️",l:"Concern"},{k:"relate",e:"🤝",l:"Relate"},{k:"send",e:"🏆",l:"Send"},{k:"sketchy",e:"😬",l:"Sketchy"},{k:"classic",e:"⭐",l:"Classic"},{k:"question",e:"❓",l:"Question"},{k:"respect",e:"🙏",l:"Respect"},{k:"funny",e:"😂",l:"Funny"},{k:"beta",e:"🔍",l:"Beta"},{k:"gripped",e:"😱",l:"Gripped"},{k:"pumped",e:"💪",l:"Pumped"},{k:"type2fun",e:"😅",l:"Type 2 Fun"},{k:"whipper",e:"🤯",l:"Whipper"},{k:"dialed",e:"🎯",l:"Dialed"},{k:"relief",e:"😮‍💨",l:"Relief"},{k:"defeated",e:"😩",l:"Defeated"},{k:"awe",e:"😲",l:"Awe"}];/* Reactions are emoji again (owner, 2026-11-05: "Emojis for comment and discussion reactions should be added back"): this table is the ONE place check:no-emoji lets an emoji be drawn from, as Facebook's reactions are. A post's or comment's top reactions, as Facebook stacks them: up to three emoji on small discs, overlapping, the most given on top. */const reactionEmoji=(counts,size)=>{const s=size||16;const solid=REACTIONS.find(x=>x.k==="solid");return counts.slice(0,3).map((rc,ix)=>{const rr=REACTIONS.find(x=>x.k===rc.k)||solid;return <span key={rc.k} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:s+4,height:s+4,borderRadius:"50%",background:C.surface,boxShadow:"0 0 0 1.5px "+C.card,fontSize:Math.round(s*0.78),lineHeight:1,marginLeft:ix?-Math.round(s*0.3):0,position:"relative",zIndex:3-ix}}>{rr.e}</span>;});};
function reactionCounts(reactions){var o={};Object.keys(reactions||{}).forEach(function(cid){var k=reactions[cid];o[k]=(o[k]||0)+1;});return Object.keys(o).map(function(k){return {k:k,n:o[k]};}).sort(function(a,b){return b.n-a.n;});}
/* The name a mention is offered, matched and written under. A REAL climber is offered by their PUBLIC name -- the candidates are often `connections`, whose `name` is the raw profile name, so the picker chip showed a hidden real name and inserted it into a comment everyone reads. Seed climbers keep their own name. */
function mentionName(c){return c&&realProfileId(c.id)?pubName(c):((c&&c.name)||"");}
function groupMentionMatch(text,members){/* any letter, accents included, then letters, digits, _ . ' - and spaces: usernames hold digits and underscores (lib/username.js) */var m=/@([\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .'’-]*)$/u.exec(text||"");if(!m)return null;var q=m[1].toLowerCase();var matches=(members||[]).filter(function(c){return mentionName(c).toLowerCase().replace(/^@/,"").indexOf(q)>=0;}).slice(0,5);return matches.length?{frag:m[0],matches:matches}:null;}
/* The text a mention is written as, for ONE person. `name` may now be a handle (`@robinb`)
   rather than a first name, and both the inserter and the extractor used its first token
   raw — which produced "@@robinb" on one side and a regex nothing could match on the other.
   Sharing this helper is what stops them drifting; a mention that inserts fine and resolves
   to nobody is invisible until somebody wonders why they were never notified. */
function mentionToken(c){return ((mentionName(c)).split(" ")[0]||"").replace(/^@/,"");}
function extractMentionIds(text,members){var out=[];(members||[]).forEach(function(c){var fn=mentionToken(c).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");if(fn&&new RegExp("@"+fn+"(?![\\p{L}\\p{N}_])","u").test(text||""))out.push(c.id);});return out;}
/* MUTUAL FRIENDS. The second argument used to be "my friend ids" and is now the RESOLVED
   mutual friends per climber -- {climberId: [friendObject, ...]} -- built by App from the
   0182 RPC joined against the connections it already holds. `mutualIds` returned a literal
   [] before, so mutualCount was 0 for everyone and every consumer, which renders as
   `mutualCount(...) ? control : null`, drew nothing; the Mutual friends sheet had no
   reachable entry point at all as a result.

   PASSING OBJECTS RATHER THAN IDS IS WHAT REMOVES A SEED-ONLY RESOLUTION. The old
   mutualFirstNames did `CLIMBERS.find(x => x.id === f)`, which matches an INTEGER seed id and
   never a uuid -- so on a real account it would have returned null for every mutual friend and
   the names would have silently vanished. That is the check:crew-member-readers class, and it
   was latent here only because the list was always empty.

   AND A NAME GOES THROUGH pubFirst, never `.name.split(" ")`. A mutual friend is by definition
   somebody the reader is already connected to, but a climber who asked to be shown as a handle
   asked everywhere -- publishing their real name here is the "named the way they asked" defect
   that has already caught four mappings. */
function mutualsFor(id,mutuals){return (mutuals&&mutuals[id])||[];}
function mutualIds(id,mutuals){return mutualsFor(id,mutuals).map(function(c){return c.id;});}
function mutualCount(id,mutuals){return mutualsFor(id,mutuals).length;}
function mutualLabel(id,mutuals){var n=mutualCount(id,mutuals);return n?(n+" mutual friend"+(n!==1?"s":"")):"";}
function mutualFirstNames(id,mutuals){return mutualsFor(id,mutuals).map(pubFirst).filter(Boolean);}
function gdisc(cl){return (cl.disciplines&&cl.disciplines.length)?cl.disciplines:(cl.kind?[cl.kind]:[]);}
function gdlabel(cl){var d=gdisc(cl);return d.length<=2?d.join(" · "):d.slice(0,2).join(" · ")+" +"+(d.length-2);}
/* Is this climber a real account rather than a seed one? The id is the only reliable
   signal: a memo may set _real, but a browse row object need not carry it. */
export function realProfileId(id){return (typeof id==="string"&&/^[0-9a-f]{8}-/.test(id))?id:null;}
const BADWORDS=["fuck","shit","bitch","cunt","asshole","nigger","faggot","whore","slut","dick","pussy","bastard","retard","wank","twat","prick","cock"];
function hasVulgarity(str){const t=(str||"").toLowerCase().replace(/[^a-z0-9]/g,"");return !!t&&BADWORDS.some(w=>t.indexOf(w)>=0);}





/* The words match AVAIL_SLOT_OPTS, which the profile, the editor and the filters draw: "Weekday mornings", never "Weekday AM" (owner 2026-11-23, "make it consistent"). */const AVAIL_OPTS=[["weekends","Weekends"],["weekday_am","Weekday mornings"],["weekday_pm","Weekday evenings"],["flexible","Flexible"]];
/* THE WEEK GRID IS THE SCHEDULE (2026-11-23). Every save writes `avail_week` and derives `availability` from it (toggleAvail, setMyWeekExact), but a row written any other way kept a stale `availability`: a test account read "Usually free: Weekends" on its partner card while its profile, built from the grid, showed weekday evenings and weekend mornings, and the match % scored the stale tags. So a climber who has a grid is read from it, through the same availTagsOf() the saves use; one without a grid keeps their tags. */
const availOf=c=>{if(c&&Array.isArray(c.availWeek)&&c.availWeek.length)return availTagsOf(c.availWeek);return (c&&Array.isArray(c.availability))?c.availability:[];};
const availMatch=(A,B)=>{if(!A||!A.length||!B||!B.length)return true;if(A.indexOf("flexible")>=0||B.indexOf("flexible")>=0)return true;return A.some(x=>B.indexOf(x)>=0);};
const availLabel=k=>{const o=AVAIL_OPTS.find(x=>x[0]===k);return o?o[1]:k;};
const DOW=[["mon","Mon","M"],["tue","Tue","T"],["wed","Wed","W"],["thu","Thu","T"],["fri","Fri","F"],["sat","Sat","S"],["sun","Sun","S"]];
//
// SECTION: AVAILABILITY, SAFETY ALIGNMENT AND FLOAT PLANS.
// Which days a climber is free, whether a crew has answered its safety questions, and the plain-text
// float plan a climber can send.
//
const weekOf=c=>{if(c&&Array.isArray(c.availWeek)&&c.availWeek.length)return c.availWeek;const a=availOf(c);const out=[];if(a.indexOf("flexible")>=0){DOW.forEach(d=>{out.push(d[0]+"_am");out.push(d[0]+"_pm");});return out;}if(a.indexOf("weekends")>=0)["sat","sun"].forEach(d=>{out.push(d+"_am");out.push(d+"_pm");});if(a.indexOf("weekday_am")>=0)["mon","tue","wed","thu","fri"].forEach(d=>out.push(d+"_am"));if(a.indexOf("weekday_pm")>=0)["mon","tue","wed","thu","fri"].forEach(d=>out.push(d+"_pm"));return out;};
const hasSlot=(c,d,p)=>weekOf(c).indexOf(d+"_"+p)>=0;
/* PARTNER SEARCH's availability chips: weekends split AM/PM like weekdays. They match the WEEK GRID (weekOf), which is
   what a climber actually ticks -- the coarse availability tags are derived from it on save and cannot tell a
   Saturday morning from a Saturday afternoon. A climber who shared no availability fits no chip. */
/* WHEN YOU'RE FREE TO CLIMB: the same four groups are what a climber TICKS on the Menu card and the Profile tab, and what
   their profile shows -- each one a block of the week grid, so ticking "Weekend mornings" stores sat_am + sun_am. All four
   on is the whole grid, which the coarse tags call "flexible". */
const AVAIL_SLOT_OPTS=[["weekday_am","Weekday mornings"],["weekday_pm","Weekday evenings"],["weekend_am","Weekend mornings"],["weekend_pm","Weekend evenings"]];
const AVAIL_FILTER_OPTS=AVAIL_SLOT_OPTS.concat([["flexible","Flexible"]]);
const AVAIL_FILTER_SLOTS={weekend_am:["sat_am","sun_am"],weekend_pm:["sat_pm","sun_pm"],weekday_am:["mon_am","tue_am","wed_am","thu_am","fri_am"],weekday_pm:["mon_pm","tue_pm","wed_pm","thu_pm","fri_pm"]};
const availSlotOn=(w,k)=>(AVAIL_FILTER_SLOTS[k]||[]).some(x=>(w||[]).indexOf(x)>=0);
/* WHEN A CLIMBER IS FREE, in the words of the profile's Availability chips: the AVAIL_SLOT_OPTS labels the profile lights for this week, all four for a flexible climber (weekOf spreads "flexible" over the week, and the profile lights all four; the editor no longer offers "Flexible"). The partner card printed the coarse tags instead ("Weekends · Weekday PM") beside a profile reading "Weekday evenings" and "Weekend mornings" (owner 2026-11-23). */
const availSlotLabels=c=>{const w=weekOf(c);return AVAIL_SLOT_OPTS.filter(o=>availSlotOn(w,o[0])).map(o=>o[1]);};
const availSlotToggle=(w,k)=>{const s=AVAIL_FILTER_SLOTS[k]||[],a=w||[];return availSlotOn(a,k)?a.filter(x=>s.indexOf(x)<0):a.concat(s.filter(x=>a.indexOf(x)<0));};
/* The coarse profiles.availability tags (0209's check constraint allows only these four) derived from the week grid. */
const availTagsOf=aw=>{aw=aw||[];const wd=["mon","tue","wed","thu","fri"],sm=[];if(aw.length>=14)return ["flexible"];if(["sat","sun"].some(x=>aw.indexOf(x+"_am")>=0||aw.indexOf(x+"_pm")>=0))sm.push("weekends");if(wd.some(x=>aw.indexOf(x+"_am")>=0))sm.push("weekday_am");if(wd.some(x=>aw.indexOf(x+"_pm")>=0))sm.push("weekday_pm");return sm;};
const availFits=(c,keys)=>{if(!keys||!keys.length)return true;const w=weekOf(c);if(!w.length)return false;return keys.some(k=>k==="flexible"?(availOf(c).indexOf("flexible")>=0||w.length>=14):(AVAIL_FILTER_SLOTS[k]||[]).some(x=>w.indexOf(x)>=0));};
/* ANONYMOUS, AS THE QUESTIONNAIRE PROMISES ("No one sees your exact answers. Only group-level flags").
   These flags used to name the member ("Robin flagged fitness concerns"), which made that promise false
   on every crew. They are counts now, on every path: example crews count locally (analyzeAlignment), and
   a real crew's counts come from the server (crew_alignment, 0314) which never sends anyone's answers.
   Both build the result here, so the two cannot drift. Who has NOT finished may still be named:
   completion is not an answer. */
function alignmentFromCounts(c){
  const flags=[];const who=n=>n===1?"A member":n+" members";const has=(n,one,many)=>n===1?one:many;
  if(c.risk.conservative>0&&c.risk.aggressive>0)flags.push({severity:"critical",category:"Risk Tolerance",msg:"Conservative and Aggressive members in same party. Explicit conversation required before confirming.",icon:""});
  if(c.flags.physical)flags.push({severity:"warning",category:"Fitness",msg:`${who(c.flags.physical)} flagged fitness concerns. Discuss pacing.`,icon:""});
  if(c.flags.gear)flags.push({severity:"warning",category:"Gear",msg:`${who(c.flags.gear)} ${has(c.flags.gear,"has","have")} gear gaps. Resolve before departure.`,icon:""});
  if(c.flags.communication)flags.push({severity:"info",category:"Team",msg:`${who(c.flags.communication)} ${has(c.flags.communication,"finds","find")} it hard to voice concerns. Proactively check in.`,icon:""});
  if(c.flags.experience)flags.push({severity:"warning",category:"Experience",msg:`${who(c.flags.experience)} flagged experience concerns. Plan clear guidance.`,icon:""});
  const pendingN=Math.max(0,c.members-c.done);
  if(pendingN)flags.push({severity:"info",category:"Pending",msg:(c.pendingNames&&c.pendingNames.length===pendingN?c.pendingNames.join(", "):who(pendingN))+" "+has(pendingN,"has","have")+" not completed the questionnaire.",icon:""});
  const allDone=c.members>0&&pendingN===0;const crit=flags.filter(f=>f.severity==="critical").length,warn=flags.filter(f=>f.severity==="warning").length;
  return{flags,ready:allDone&&crit===0&&warn===0,discussion:allDone&&(crit>0||warn>0),allDone,crit,warn,riskCounts:c.risk};
}
function analyzeAlignment(members){
  const done=members.filter(m=>m.preClimbAnswers);const n=k=>done.filter(m=>m.preClimbAnswers[k]>=2).length;const r=k=>members.filter(m=>m.riskTolerance===k).length;
  return alignmentFromCounts({members:members.length,done:done.length,pendingNames:members.filter(m=>!m.preClimbAnswers).map(m=>m.name),risk:{conservative:r("conservative"),moderate:r("moderate"),aggressive:r("aggressive")},flags:{physical:n("physical"),gear:n("gear"),experience:n("experience"),communication:n("communication")}});
}
/* A real crew's alignment, from crew_alignment()'s row (0314). `nameOf` names who has not finished. */
function alignmentFromServer(row,memberIds,nameOf){
  if(!row)return null;const done=new Set(row.done_ids||[]);const pending=(memberIds||[]).filter(id=>!done.has(id));
  /* doneIds: WHO has answered (never what) -- the Safety screen's member rows say Answered / Not yet from it. */
  return Object.assign({doneIds:row.done_ids||[]},alignmentFromCounts({members:row.member_count||0,done:(row.done_ids||[]).length,pendingNames:pending.length===Math.max(0,(row.member_count||0)-(row.done_ids||[]).length)?pending.map(nameOf):null,risk:{conservative:row.risk_conservative||0,moderate:row.risk_moderate||0,aggressive:row.risk_aggressive||0},flags:{physical:row.flag_fitness||0,gear:row.flag_gear||0,experience:row.flag_experience||0,communication:row.flag_communication||0}}));
}
/* THE ELEVEN FIELDS SURVIVE AN UNMOUNT NOW, because both render sites are conditional and
   React discards the state of a branch it leaves. `{tab==="safety"?<div>...</div>:null}` in
   RouteDetail means tapping Plan to check the descent — the obvious thing to do while filling
   a float plan in — wiped everything typed; SafetyTab's `{view==="float"?<FloatPlan/>:...}` is
   worse, since the button that clears it sits directly beside the one that opens it. The copy
   invites exactly that workflow: "File a float plan below before you lose cell service."

   `plan`/`onPlan` are OPTIONAL and the internal state is the fallback, so SafetyTab is
   untouched and no call site is obliged to own this. `floatPlanState()` is exported so the
   shape is declared in ONE place — a parent re-typing those eleven keys is a second copy that
   drifts the moment a field is added.

   `showShare`/`copyState` stay local on purpose: they are transient UI about the share sheet,
   not progress a climber would be upset to lose. `saved` and `checkedIn` are lifted with the
   form because losing them re-presents a filled plan as unsaved and an already-checked-in party
   as overdue. */
/* THE FLOAT PLAN AS TEXT, and back. One format for Share, Email, copy and the crew chat, so a plan a crewmate
   posts can be read back into fields: parseFloatPlanText is the inverse of floatPlanText and nothing else, keyed on
   the labels this function writes. A message that is not one (no title line, no HARD RETURN line) parses to null and
   renders as ordinary chat text. "—" is how an empty field is written, so it reads back as empty. */
const FP_LINES=[["partner","Partner"],["party","Party size"],["vehicle","Vehicle"],["lot","Trailhead/parking"],["depart","Depart"],["ret","HARD RETURN"],["comms","Comms plan"]];
const FP_TAIL="If not back by the hard return time, call 911 and ask for county Search and Rescue — give them this plan and the coordinates.";
/* A float plan time is picked from a calendar (datetime-local, owner 2026-11-05) and stored as its ISO value; every surface that prints one goes through here, so it reads in the climber's date preference. A value that is not ISO — a crew's "Nov 7, 2026 · Morning" prefill, a plan typed before the picker — prints as it is. */
function fpWhen(v){var s=String(v||"");if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s))return s;var d=new Date(s);if(isNaN(d.getTime()))return s;return d.toLocaleDateString(DLOCALE,{weekday:"short",month:"short",day:"numeric"})+" "+d.toLocaleTimeString(DLOCALE,{hour:"numeric",minute:"2-digit"});}
function floatPlanText(form,coords){var f=form||{};return "FLOAT PLAN — "+(f.route||"climb")+"\n"+FP_LINES.map(function(l){return l[1]+": "+(fpWhen(f[l[0]])||"—")+"\n";}).join("")+(coords?("Objective coords: "+coords.lat.toFixed(4)+", "+coords.lng.toFixed(4)+(coords.name?" ("+coords.name+")":"")+"\n"):"")+"Emergency contact: "+(f.contact||"—")+"\n"+(f.notes?("Notes: "+f.notes+"\n"):"")+FP_TAIL;}
/** @param {string|null|undefined} text @returns {{route:string,partner:string,party:string,vehicle:string,lot:string,depart:string,ret:string,comms:string,contact:string,notes:string,coords:{lat:number,lng:number,name:string}|null}|null} */
function parseFloatPlanText(text){var t=String(text||"").replace(/\r/g,"");var m=t.match(/^FLOAT PLAN — (.*)\n/);if(!m||!/\nHARD RETURN: /.test(t))return null;var val=function(v){v=(v||"").trim();return v==="—"?"":v;};var out={route:val(m[1])==="climb"?"":val(m[1])};var lines=t.split("\n");FP_LINES.concat([["contact","Emergency contact"]]).forEach(function(l){var hit=lines.find(function(x){return x.indexOf(l[1]+": ")===0;});out[l[0]]=hit?val(hit.slice(l[1].length+2)):"";});var c=t.match(/\nObjective coords: (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)(?: \((.*)\))?\n/);out.coords=c?{lat:parseFloat(c[1]),lng:parseFloat(c[2]),name:c[3]||""}:null;var n=t.match(/\nNotes: ([\s\S]*?)\n(?=If not back by)/);out.notes=n?n[1].trim():"";return out;}
function floatPlanState(defaults){return {form:Object.assign({route:"",partner:"",party:"",vehicle:"",lot:"",depart:"",ret:"",comms:"",contact:"",notes:""},defaults||{}),saved:false,checkedIn:false};}

//
// SECTION: AREA TREE HELPERS AND SEARCH.
// `inArea` walks parents to test membership, `areaPathNames` builds the breadcrumb, `fuzzyMatch` is the
// search test.
//
function inArea(mid,sid){if(!sid)return true;let m=MOUNTAINS.find(x=>x.id===mid),_g=0;while(m&&_g++<64){if(m.id===sid)return true;m=m.parentId?MOUNTAINS.find(x=>x.id===m.parentId):null;}return false;}
function _lev(a,b){const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let prev=Array.from({length:n+1},(_,i)=>i),cur=new Array(n+1);for(let i=1;i<=m;i++){cur[0]=i;for(let j=1;j<=n;j++){const cost=a[i-1]===b[j-1]?0:1;cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);}const t=prev;prev=cur;cur=t;}return prev[n];}
function _tol(w){return w.length<=4?1:w.length<=7?2:3;}
function fuzzyMatch(q,text){q=searchClean(q);if(!q)return true;text=searchNorm(text);if(text.includes(q))return true;const tw=text.split(/[^a-z0-9]+/).filter(Boolean),qw=q.split(/[^a-z0-9]+/).filter(Boolean);if(!qw.length||!tw.length)return false;return qw.every(qq=>tw.some(w=>w.startsWith(qq)||qq.startsWith(w)||_lev(qq,w)<=_tol(qq)));}
function fuzzyMatchAny(q){var t=[];for(var i=1;i<arguments.length;i++){if(arguments[i])t.push(String(arguments[i]));}return fuzzyMatch(q,t.join(" "));}
function areaPathNames(mid){const out=[];let cur=MOUNTAINS.find(m=>m.id===mid),g=0;while(cur&&g++<12){out.push(cur.name);if(cur.region)out.push(cur.region);cur=cur.parentId?MOUNTAINS.find(m=>m.id===cur.parentId):null;}return out.join(" ");}
function hlMatch(text,q){q=(q||"").trim();if(!q||!text)return text;const i=text.toLowerCase().indexOf(q.toLowerCase());if(i<0)return text;return <>{text.slice(0,i)}<b style={{color:C.blue}}>{text.slice(i,i+q.length)}</b>{text.slice(i+q.length)}</>;}
function mtnOf(r){const m=MOUNTAINS.find(x=>x.id===r.mountainId);return m?m.name:(r._dbArea?r._dbArea.name:"");}
/* WHERE A CLIMB IS, for a row in a list: its area, the area above that, and the state. mtnOf
   answers only the first, and ListsManager used to answer all three from the SEED tree alone, so
   every DB-backed objective rendered an empty 📍 and filed under "Other". A DB route carries the
   same three facts on `_dbArea` (name, parentName, region = the state), so both trees are read. */
function routeLoc(r){if(!r)return {area:"",parent:"",state:""};let m=MOUNTAINS.find(x=>x.id===r.mountainId);if(m){let area=m.name,parent="",state="",cur=m.parentId?MOUNTAINS.find(x=>x.id===m.parentId):null,g=0;if(m.areaType==="state"||m.areaType==="country")return {area:area,parent:"",state:area};while(cur&&g++<12){if(cur.areaType==="state"||cur.areaType==="country"){state=cur.name;break;}if(!parent)parent=cur.name;cur=cur.parentId?MOUNTAINS.find(x=>x.id===cur.parentId):null;}return {area:area,parent:parent,state:state};}const a=r._dbArea;if(!a)return {area:"",parent:"",state:""};/* the STATE comes from the area's path, not `region`: some areas keep a sub-region there ("Chilliwack / Picket"), which then headed an Objectives section as if it were a state. That sub-region still shows, as the parent line, when there is no parent name. */const st=stateFromPath(a.path)||a.region||"";const sub=(a.region&&a.region!==st&&a.region!==a.name)?a.region:"";const par=(a.parentName&&a.parentName!==a.name&&a.parentName!==st)?a.parentName:"";return {area:a.name||"",parent:par||sub,state:st};}
/* WHERE A SEARCH HIT IS, for every route search in the app (owner, 2026-11-24: "it needs to show the exact state, region, etc where that route is ... there could be many routes with the same name"): the area, up to two levels above it, then the state, "Washington Pass › Liberty Bell Group › Liberty Bell Mountain, Washington" (placeLine, the same rule areaWhere uses on the scoped searches). A seed route walks MOUNTAINS; a DB route reads the chain dbRouteToCamel put on _dbArea. */
/* A DB row is read FIRST: dbRouteToCamel sets mountainId to the catalog area_id, and a few catalog ids are also seed ids (co_telluride), so the seed tree would print its own, shorter place for a real climb. */function routePlace(r){if(!r)return "";if(r._dbArea)return routePlaceDb(r);const m=MOUNTAINS.find(x=>x.id===r.mountainId);if(m){const chain=[];let st="",cur=m,g=0;while(cur&&g++<12){if(cur.areaType==="state"){st=cur.name;break;}if(cur.areaType==="country"||cur.areaType==="world")break;chain.unshift(cur.name);cur=cur.parentId?MOUNTAINS.find(x=>x.id===cur.parentId):null;}return placeLine(chain,st);}return routePlaceDb(r);}
function routeLocText(r){const l=routeLoc(r);return [l.area,l.parent,l.state].filter(function(x,i,xs){return x&&xs.indexOf(x)===i;}).join(" · ");}
function condRep(r){return (r.activity||[]).length;}

/* Removed: a module-scope `popOf` that called `popInterest`, which the three-way file
   split left behind in RouteDetail.jsx. It was exported but imported by nobody, and the
   only live `popOf` is the local one in the area browser below — so this never ran, and
   would have thrown ReferenceError the moment anyone imported it. Deleted rather than
   repaired: a broken export is a trap for the next caller. */




/* These lists are the app's grade SCALE, not just a picker menu: gradeVal(), routeGradeVal()
   and the area browser's diffOf() all rank a route by `list.indexOf(grade)`, and the Climbs
   filter builds its min/max from the same array. So a grade missing here is not merely
   un-offerable — it is unrankable and unfilterable.

   Every modifier form was missing. 30,507 catalog routes store a grade ending in + or −
   (5.9+ 4,025 · 5.10+ 2,741 · 5.8+ 2,580 · 5.11+ 1,755 · 5.7+ 1,512 · V0- 1,401 · V0+ 1,296 …),
   so indexOf returned -1 for all of them: they sorted as unknown difficulty, the grade filter
   could never match them, and a climber correcting a 5.9+ in the contribute flow had to round
   it to 5.9 or 5.10a because the picker had no + to press.

   Modifiers are placed where each system places them, so the sequence stays monotone:
   5.10- ≈ a/b, bare 5.10 ≈ b/c, 5.10+ ≈ c/d. Below 5.10 YDS is letterless, so those take only
   −/+. 5.15 keeps a/b — there is no consensus 5.15c/d to rank against, and inventing the rungs
   would let the filter claim a precision the scale does not have. */
const ADDR_YDS=["5.4-","5.4","5.4+","5.5-","5.5","5.5+","5.6-","5.6","5.6+","5.7-","5.7","5.7+","5.8-","5.8","5.8+","5.9-","5.9","5.9+","5.10-","5.10a","5.10b","5.10","5.10c","5.10d","5.10+","5.11-","5.11a","5.11b","5.11","5.11c","5.11d","5.11+","5.12-","5.12a","5.12b","5.12","5.12c","5.12d","5.12+","5.13-","5.13a","5.13b","5.13","5.13c","5.13d","5.13+","5.14-","5.14a","5.14b","5.14","5.14c","5.14d","5.14+","5.15a","5.15b"];
const ADDR_VS=["VB","V0-","V0","V0+","V1-","V1","V1+","V2-","V2","V2+","V3-","V3","V3+","V4-","V4","V4+","V5-","V5","V5+","V6-","V6","V6+","V7-","V7","V7+","V8-","V8","V8+","V9-","V9","V9+","V10-","V10","V10+","V11-","V11","V11+","V12-","V12","V12+","V13-","V13","V13+","V14","V15","V16","V17"];
const ADDR_WIS=["WI1","WI2","WI2+","WI3","WI3+","WI4","WI4+","WI5","WI5+","WI6","WI6+","WI7"];
const ADDR_MS=["M1","M2","M3","M3+","M4","M4+","M5","M5+","M6","M6+","M7","M7+","M8","M8+","M9","M10","M11","M12"];
const ADDR_AIDS=["A0","A1","A2","A2+","A3","A3+","A4","A4+","A5","C1","C2","C2+","C3","C3+","C4"];
const ADDR_CLS=["Class 1","Class 2","Class 3","Class 4"];
/* The headline grade each discipline actually carries (add-a-climb audit, 2026-11-18, 1,000 live routes a discipline): alpine is a YDS grade (5.8, 5.10a; the I-VI commitment is its own field), mountaineering a class or a snow grade (Class 3, Mod. Snow). ADDR_ALPS offered neither, and offered a walk-up "Class 5". */const ADDR_ALPINE=["Class 3","Class 4","5.0","5.1","5.2","5.3"].concat(ADDR_YDS);const ADDR_MTN=["Class 1","Class 2","Class 3","Class 4","Easy Snow","Mod. Snow","Steep Snow"];const ADDR_GRADES={sport:ADDR_YDS,trad:ADDR_YDS,rock:ADDR_YDS,bouldering:ADDR_VS,ice:ADDR_WIS,mixed:ADDR_MS,aid:ADDR_AIDS,mountaineering:ADDR_MTN,alpine:ADDR_ALPINE,scrambling:ADDR_CLS,hiking:ADDR_CLS};
/* Adding the modifier rungs took YDS from 28 chips to 55, and 55 chips in a flat wrap is a
   wall you scan rather than a control you use. Split each scale into (stem, suffix) so the
   picker can ask the two questions a climber actually asks in order — which number, then how
   hard within it — instead of listing every rung at once. Purely presentational: the value
   written is still one string straight out of the scale array, so ordering is untouched.

   The suffix class is deliberately narrow (a-d, + and −). "Class 3", "Grade II", "VB" and
   "C4" end in characters outside it and stay whole, which is what we want: they have no
   within-grade refinement to ask about. */
function gradeGroups(list){
  const order=[],by={};
  (list||[]).forEach(function(g){
    const m=/^(.+?)([+−-]|[a-d])$/.exec(g);
    const stem=m?m[1]:g,suf=m?m[2]:"";
    if(!by[stem]){by[stem]=[];order.push(stem);}
    by[stem].push([suf,g]);
  });
  return order.map(function(s){return {stem:s,variants:by[s]};});
}

const ADDR_HAZ=["Rockfall","Loose rock","Runout","Lightning / storms","Avalanche terrain","Crevasse hazard","Cornices","River / creek crossing","Serious exposure","Complex route-finding","Bad landing zone","Warms up / sun-affected"];
/* The COMMITMENT GRADE, I-VI: what routes.commitment holds (II x327, III x283... live) and what the edit sheet and TECH STATS read. It was four time buckets ("Half day"), which printed as "Commitment: Half day". */const ADDR_COMMIT=["I","II","III","IV","V","VI"];
/* ── THE AREA PICKER READ THE SEED TREE WHILE THE APP BROWSES THE DATABASE ──────────────
   `MOUNTAINS` holds 29 areas worldwide and exactly ONE selectable leaf in Washington
   (Mount Baker, under North Cascades), against 2,525 Washington areas in the live catalog
   — 1,676 crags and 404 peaks — and 47,638 catalog-wide. Every other screen browses the
   database; this one form browsed the seed array, which is what a climber sees as "adding
   a climb only offers North Cascades".

   THE HALF THAT COULD NOT BE SEEN FROM THE FORM WAS WORSE: whatever you picked here was
   DISCARDED. The submit sent `area_id: dbAreaId||null`, and `dbAreaId` is set only when the
   form was opened from a DB area page — so a climb added from anywhere else carried a NULL
   area, and `approve_new_route` (0135) raises "proposal names no area, so it cannot be
   filed anywhere" on precisely that. The climber got "Submitted for review" over a proposal
   no moderator could ever approve.

   ONLY A LEAF CAN HOLD A ROUTE, and that is the schema rather than a house style: measured
   against the live catalog, 0 of 47,638 areas both have child areas and host a route
   (trg_areas_leaf_xor), and every area that hosts one is a `crag` or a `peak`. So a non-leaf
   is a step and never a destination — the picker keeps offering the next level down until
   the chosen area has no children, and the submit stays shut on a container.

   Seed mode is untouched: `!USE_DB` still walks MOUNTAINS, so the seed build and the render
   guards that run with no database behave exactly as before. */


function numsClose(a,b,pct,abs){var an=parseFloat(a),bn=parseFloat(b);if(isNaN(an)||isNaN(bn))return an===bn||(isNaN(an)&&isNaN(bn));var tol=Math.max(abs||0,(pct||0)*Math.max(Math.abs(an),Math.abs(bn)));return Math.abs(an-bn)<=tol;}
var NUM_FIELD_TOL={length:[0.08,0],dist:[0.1,0],gain:[0.1,0],loss:[0.1,0],angle:[0,5],draws:[0,1],screws:[0,1],pads:[0,1],pitchCount:[0,1]};
function wpClose(a,b){a=a||{};b=b||{};if((a.type||"")!==(b.type||""))return false;/* the NAME is typed, so "Colchuck Lake" and "colchuck lake " are one pin. */if(normEditStr(a.name||"")!==normEditStr(b.name||""))return false;if(a.lat!=null&&b.lat!=null&&a.lng!=null&&b.lng!=null){if(Math.hypot(a.lat-b.lat,a.lng-b.lng)>0.0015)return false;}else if((a.lat!=null)!==(b.lat!=null)){return false;}if(!numsClose(a.elev||0,b.elev||0,0,150))return false;if(!numsClose(a.distMi||0,b.distMi||0,0,0.25))return false;return true;}
/* WHAT COUNTS AS TWO CLIMBERS AGREEING. The gate is `win.n>=3||wasEmpty`, so for a field that
   already has a value THREE contributors must land in the same cluster or the correction sits
   pending forever. That makes the clustering rule, not the form, the thing that decides whether
   a correction can ever go live — and it was EXACT for everything except numbers.

   Numbers already had per-field tolerance (NUM_FIELD_TOL) because nobody expects two people to
   measure 4,850 ft identically. The same argument applies to everything else a human types, and
   it had never been made:

     ORDER. `togMulti` appends in CLICK order (`arr.concat([o])`) and _stableJson preserves array
     order, so two climbers picking the same hazards in a different order produced different JSON
     and NEVER clustered. This is the identical defect the comment under _stableJson describes for
     object KEY order — fixed there, left here. A chip set is a set; the order is how somebody
     clicked.

     WORDING. "Northwest Forest Pass" / "northwest forest pass" / "Northwest Forest Pass." are one
     fact and three clusters. This app writes CURLY apostrophes, so "climber’s" typed in the form
     and "climber's" pasted from elsewhere never matched either.

   NORMALISATION IS FOR GROUPING ONLY, WHICH IS WHY IT IS SAFE. The merge stores `win.value` — one
   contributor's verbatim text — so nothing here changes what a climber sees. It only decides who
   is counted as agreeing with whom.

   DELIBERATELY NOT FUZZY. No edit distance, no stemming, no synonyms. Those would cluster
   genuinely different statements, and a big enough cluster WINS — so a loose rule does not
   under-report, it publishes a value three people never agreed on. Case, whitespace, quote style
   and a trailing full stop are differences in typing; anything beyond that is a difference in
   claim. */
function normEditStr(v){
  return String(v==null?"":v)
    .replace(/[\u2018\u2019\u02BC]/g,"'").replace(/[\u201C\u201D]/g,'"')
    .replace(/[\u2010-\u2015]/g,"-")
    .replace(/\s+/g," ").trim().replace(/[.;,]+$/,"").toLowerCase();
}
/* Fields whose value is a SET of chips. Declared rather than global because order is a FACT
   elsewhere: waypoints are a sequence along the route, pitchDetail is pitch order, itinerary is
   days. Sorting those would make two different routes compare equal, which is the opposite
   failure. check:consensus-clustering asserts this covers every `multi` field in the form, so a
   new chip field cannot quietly go back to being order-sensitive. */
var SET_FIELDS={haz:1,objHaz:1,condWindow:1};
function _agreeJson(v){
  if(v===null||v===undefined)return "null";
  if(typeof v==="string")return JSON.stringify(normEditStr(v));
  if(typeof v!=="object")return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(_agreeJson).join(",")+"]";
  return "{"+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+":"+_agreeJson(v[k]);}).join(",")+"}";
}
function _agreeSet(v){
  if(!Array.isArray(v))return _agreeJson(v);
  return "["+v.map(_agreeJson).slice().sort().join(",")+"]";
}
//
// SECTION: CONTRIBUTIONS AND ITINERARIES.
// Helpers that decide when two climbers' suggested edits agree (so they count together), and that
// convert itineraries between what is stored and what the climber sees and shares.
//
function sameEditValue(k,a,b){if(k==="waypoints"){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;return a.every(function(w,i){return wpClose(w,b[i]);});}if(k==="pitchDetail"){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;/* Every key the pitch editor collects, not just three: two climbers who agree on the grade, gear and length but describe a different anchor or crux are not sending the same table (0307–0309: the owner's queue clusters on this). */return a.every(function(p,i){var q=b[i]||{};return normEditStr(p.grade||"")===normEditStr(q.grade||"")&&normEditStr(p.gear||"")===normEditStr(q.gear||"")&&numsClose(p.lengthM||0,q.lengthM||0,0.1,3)&&normEditStr(p.note||p.notes||"")===normEditStr(q.note||q.notes||"")&&normEditStr(p.anchor||"")===normEditStr(q.anchor||"")&&Number(p.bolts||0)===Number(q.bolts||0)&&!!p.crux===!!q.crux;});}if(NUM_FIELD_TOL[k])return numsClose(a,b,NUM_FIELD_TOL[k][0],NUM_FIELD_TOL[k][1]);/* NESTED numbers compare EXACTLY through _agreeJson, because JSON.stringify(4.8) and
   JSON.stringify(4.9) are different strings. NUM_FIELD_TOL only reaches top-level field keys, so
   an approach variant measured at 4.8 and 4.9 miles was two clusters for one walk — the precise
   thing pitchDetail already solves one branch up with numsClose on lengthM. A distance and a gain
   are the two facts here that different parties genuinely measure differently, so they get the
   same treatment; `hours` stays a string because 27% of stored values are ranges ("3-4"). */
if(k==="approachVariants"){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
  return a.every(function(v,i){var w=b[i]||{};
    return normEditStr(v.name||"")===normEditStr(w.name||"")
      &&String(v.viaRouteId||"")===String(w.viaRouteId||"")/* two edits pointing the way in at different routes are not agreeing */
      &&normEditStr((v.trip&&v.trip.approachLogistics&&v.trip.approachLogistics.trailhead)||"")===normEditStr((w.trip&&w.trip.approachLogistics&&w.trip.approachLogistics.trailhead)||"")/* ...nor are two naming different trailheads */
      &&(function(){var cs=function(x){return ((x.trip&&Array.isArray(x.trip.bivy)?x.trip.bivy.map(function(c){return c&&c.name;}):Array.isArray(x.camps)?x.camps:[])).map(function(n){return normEditStr(n||"");}).sort().join("|");};return cs(v)===cs(w);})()/* ...nor two giving this way in different camps */
      &&normEditStr(v.season||"")===normEditStr(w.season||"")
      &&normEditStr(v.notes||"")===normEditStr(w.notes||"")
      &&_agreeSet(Array.isArray(v.hazards)?v.hazards:[])===_agreeSet(Array.isArray(w.hazards)?w.hazards:[])
      &&numsClose(v.distMi==null?0:v.distMi,w.distMi==null?0:w.distMi,0.1,0.2)
      &&numsClose(v.gainFt==null?0:v.gainFt,w.gainFt==null?0:w.gainFt,0.1,50);});}
if(SET_FIELDS[k]){try{return _agreeSet(a)===_agreeSet(b);}catch(e){return a===b;}}if(Array.isArray(a)||Array.isArray(b)||(a&&typeof a==="object")||(b&&typeof b==="object")){try{return _agreeJson(a)===_agreeJson(b);}catch(e){return a===b;}}if(typeof a==="string"||typeof b==="string")return normEditStr(a)===normEditStr(b);return a===b;}
/* Object comparison used to be a bare JSON.stringify, which is KEY-ORDER SENSITIVE. That was
   harmless while the only object fields were `rap` ({count,lengthM}) and `topo` ({photo}), both
   built by one code path in one order. It stops being harmless the moment a climber can author
   an object: two people reporting the same road closure with the boxes filled in a different
   order produce {name,status} and {status,name}, which never cluster, so the 3-agree gate can
   never be reached and both suggestions sit pending forever. Nothing would error; the field
   would simply never go live. Same key-order trap as [[jsonb-key-order-breaks-reconcile]],
   one layer up. Sorting keys at every level makes the comparison about the facts. */
function _stableJson(v){if(v===null||typeof v!=="object")return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(_stableJson).join(",")+"]";return "{"+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+":"+_stableJson(v[k]);}).join(",")+"}";}
// The stored itinerary is canonical feet/miles/pounds and the builder asks in whatever the
// climber reads, so these four fields convert on both edges. `_orig` carries the numbers the
// draft was seeded from, because converting an UNTOUCHED field loses a rounding step every time
// it is saved (500 ft shows as 152 m and comes back as 499 ft) — so editing one day's note would
// quietly move every figure on the plan. An imperial climber takes neither branch: the value is
// passed through and parsed exactly as it always was, so nothing about that reading changes.
/* `distMi` is the APPROACH-VARIANTS editor's distance field, not an itinerary key. These
   three maps and the two functions under them are not itinerary-specific in behaviour --
   they answer "what does a canonical-unit number show in a draft box, and what does that box
   store back" -- so the variants editor uses them rather than carrying a second copy of the
   rule. The NAMES are now narrower than the contents; the rename is deliberately not done in
   the same change, the precedent check:topo-outage-copy records. */
const _itinDisp={gainFt:uElevN,lossFt:uElevN,miles:uDistMiN,distMi:uDistMiN,packLb:uMassN};
const _itinStore={gainFt:uElevIn,lossFt:uElevIn,miles:uDistMiIn,distMi:uDistMiIn,packLb:uMassIn};
const _itinParse={gainFt:parseInt,lossFt:parseInt,miles:parseFloat,distMi:parseFloat,packLb:parseInt};
const itinDraftVal=(d,k)=>d[k]!=null?(uImp()?String(d[k]):String(_itinDisp[k](d[k]))):"";
function itinStoreVal(d,k){if(!d[k])return null;if(uImp())return _itinParse[k](d[k]);
  const o=d._orig&&d._orig[k];
  // Still exactly the string seeding this original produces: nobody typed here, so write it back.
  if(o!=null&&String(d[k])===String(_itinDisp[k](o)))return o;
  return _itinStore[k](d[k]);}
function blankItinDay(){return {title:"",objective:"",gainFt:"",lossFt:"",hours:"",miles:"",packLb:"",note:"",schedule:[]};}
function itinDaysToDraft(days){return (days&&days.length)?days.map(function(d){return {title:d.title||"",objective:d.objective||"",gainFt:itinDraftVal(d,"gainFt"),lossFt:itinDraftVal(d,"lossFt"),hours:d.hours!=null?String(d.hours):"",miles:itinDraftVal(d,"miles"),packLb:itinDraftVal(d,"packLb"),_orig:{gainFt:d.gainFt,lossFt:d.lossFt,miles:d.miles,packLb:d.packLb},note:d.note||"",schedule:(d.schedule||[]).map(function(st){return {time:st.time||"",label:st.label||"",detail:st.detail||""};})};}):[blankItinDay()];}
function itinDraftToStructured(itin){var days=((itin&&itin.days)||[]).map(function(d,i){return {n:i+1,title:d.title||"",objective:d.objective||"",gainFt:itinStoreVal(d,"gainFt"),lossFt:itinStoreVal(d,"lossFt"),hours:d.hours?(_r1.test(String(d.hours))?String(d.hours).trim():parseFloat(d.hours)):null,miles:itinStoreVal(d,"miles"),packLb:itinStoreVal(d,"packLb"),note:d.note||"",schedule:(d.schedule||[]).filter(function(st){return st.time||st.label||st.detail;}).map(function(st){return {time:st.time||"",label:st.label||"",detail:st.detail||""};})};}).filter(function(d){return d.title||d.objective||d.note||d.gainFt||d.lossFt||d.hours||d.miles||d.packLb||d.schedule.length;});return {days:days,cal:(itin&&itin.cal)||undefined,totalNote:(itin&&itin.totalNote)||undefined};}

var PACE_TIERS=[["slow","Slower pace",1.35],["medium","Medium pace",1],["fast","Faster pace",0.75]];
// Day hours are authored as ranges ("3-4.5") wherever a real party's time is
// genuinely a range, so anything numeric must go through these two helpers:
// scaleHours keeps the range shape, hoursNum collapses it for arithmetic.
const _r1=/^\s*(\d+(?:\.\d+)?)\s*[-\u2013]\s*(\d+(?:\.\d+)?)\s*$/;
function scaleHours(h,mult){if(h==null||h==="")return h;const r=Math.round;if(typeof h==="number")return r(h*mult*10)/10;const m=String(h).match(_r1);if(m)return (r(+m[1]*mult*10)/10)+"-"+(r(+m[2]*mult*10)/10);const n=parseFloat(h);return isNaN(n)?h:r(n*mult*10)/10;}
function hoursNum(h){if(h==null||h==="")return 0;if(typeof h==="number")return isNaN(h)?0:h;const m=String(h).match(_r1);if(m)return (+m[1]+ +m[2])/2;const n=parseFloat(h);return isNaN(n)?0:n;}
function scaleItinPace(itin,mult){return {cal:itin.cal,totalNote:itin.totalNote,days:(itin.days||[]).map(function(d){return Object.assign({},d,{hours:scaleHours(d.hours,mult)});})};}
function getAvailableItineraries(route){var out=[];var canon=(route&&route.itinerary&&route.itinerary.days&&route.itinerary.days.length)?route.itinerary:null;if(canon){PACE_TIERS.forEach(function(p){var scaled=scaleItinPace(canon,p[2]);var totH=scaled.days.reduce(function(s,d){return s+hoursNum(d.hours);},0);out.push({key:"pace_"+p[0],label:p[1]+(p[0]==="medium"?" (recommended)":""),sub:scaled.days.length+" day"+(scaled.days.length!==1?"s":"")+(totH?" · ~"+(Math.round(totH*10)/10)+" hr total":""),itin:scaled});});}(route&&route.activity||[]).forEach(function(a,i){if(a&&a.itinerary&&a.itinerary.days&&a.itinerary.days.length){out.push({key:"log"+i,label:(a.user||"A climber")+"’s plan",sub:(a.date?a.date+" · ":"")+a.itinerary.days.length+" day"+(a.itinerary.days.length!==1?"s":""),itin:a.itinerary});}});return out;}
function itinToText(it,routeName){var lines=[(routeName||"Route")+" — day-by-day plan",""];(it&&it.days||[]).forEach(function(d,i){lines.push("Day "+(d.n||i+1)+(d.title?": "+d.title:""));if(d.objective)lines.push("  Objective: "+d.objective);var stats=[];if(d.gainFt)stats.push("Gain "+uElev(d.gainFt));if(d.lossFt)stats.push("Loss "+uElev(d.lossFt));if(d.hours)stats.push(d.hours+" hr");if(d.miles)stats.push(uDistMi(d.miles));if(d.packLb)stats.push(uMass(d.packLb)+" pack");if(stats.length)lines.push("  "+stats.join(" · "));if(d.note)lines.push("  "+d.note);(d.schedule||[]).forEach(function(st){lines.push("  "+(st.time?st.time+" — ":"")+st.label+(st.detail?" ("+st.detail+")":""));});lines.push("");});return lines.join("\n");}
/* SHARING A LIST OR A PLAN WITH SOMEONE WHO IS NOT IN THE APP. "Share this list (copies it)" used to
   flip the list public and silently write "Name\n- route (raw grade)" to the clipboard: no toast, the
   raw `grade` column (77 characters on some routes), an internal route id for any climb not loaded,
   and no way back into the app — the app had no link that opened anything. These build the three
   things a climber actually sends: a readable digest for a text or email, a link that opens the
   climb or the list, and a printable sheet the browser can save as a PDF. */
/* THE ADDRESS EVERY SHARED LINK STARTS WITH. Today that is wherever the app is served (GitHub Pages); when
   the website gets its own domain, set VITE_PUBLIC_URL to it at build time (e.g. "https://climbmatch.app/")
   and every link the app hands out -- climbs, lists, plans, trip reports, group posts, the PDF's footer,
   "Invite a climber" -- moves with it, because none of them spells an address of its own. The site must
   answer the same ?route= / ?list= / ?report= / ?group= params the app reads. */
function appLink(q){try{var pub=import.meta.env&&import.meta.env.VITE_PUBLIC_URL;var base=pub?String(pub).replace(/\/?$/,"/"):window.location.origin+((import.meta.env&&import.meta.env.BASE_URL)||"/");return base+(q?"?"+q:"");}catch(e){return "";}}
/* `ap` is the way in (lib/approaches.js): a trip plan shared from the Fisher Chimneys pick must open on Fisher Chimneys, not on the default approach whose trailhead it does not use. */function routeLink(id,ap){return appLink("route="+encodeURIComponent(id)+(ap?"&approach="+encodeURIComponent(ap):""));}
function listLink(id){return appLink("list="+encodeURIComponent(id));}
/* A GROUP POST'S LINK, written by its Share sheet. It carries two ids and nothing the post says: a real group's posts are members-only (0230), so whoever opens it is shown the post only if they are in the group. App reads it at load and from a tap in a chat. */function groupPostLink(gid,pid){return appLink("group="+encodeURIComponent(gid)+(pid?"&post="+encodeURIComponent(pid):""));}
/* A LINK INTO THIS APP, in a chat message, is tappable -- a shared group post, climb, list or trip report arrives as one, and reads as what it opens. Only this app's own address becomes a link: chat text is climber-written and stored verbatim, and a tappable link to anywhere else is what a phishing message needs. App catches the tap (data-cm-applink) and opens the post in place; the href alone would still load it. */function chatText(t){var base=appLink("");if(!t||!base||String(t).indexOf(base)<0)return t;t=String(t);var out=[],re=/https?:\/\/[^\s<>"]+/g,last=0,m,k=0;while((m=re.exec(t))){var u=m[0].replace(/[.,!?;:)]+$/,"");if(u.indexOf(base)!==0)continue;var g=null,po=null,rt=null,li=null,rp=null;try{var _u=new URL(u);g=_u.searchParams.get("group");po=_u.searchParams.get("post");rt=_u.searchParams.get("route");li=_u.searchParams.get("list");rp=_u.searchParams.get("report");}catch(e){}if(m.index>last)out.push(t.slice(last,m.index));out.push(<a key={"l"+(k++)} href={safeHref(u)} data-cm-applink="1" style={{color:"inherit",fontWeight:700,textDecoration:"underline",overflowWrap:"anywhere"}}>{g?(po?"View the post ›":"View the group ›"):(rt?"Open the climb ›":li?"Open the list ›":rp?"Open the trip report ›":u)}</a>);last=m.index+u.length;}if(!out.length)return t;if(last<t.length)out.push(t.slice(last));return out;}
/* displayGrade (via gradeLabel), never raw `grade`: see the pill note in renderList. */
function routeShareBits(r){var b=[gradeLabel(r),DL[catOf(r)]||"",mtnOf(r)];if(typeof r.pitches==="number"&&r.pitches>1)b.push(r.pitches+" pitches");return b.filter(Boolean);}
/* `items` is [{id, r}] in list order, r null when the climb could not be resolved. A PUBLIC list gets ONE
   link to itself (the recipient sees the live list); a private one gets a link per climb, because the
   list link would open "this list is private" for everyone but its owner. */
function listShareText(l,items,publicLink){var ok=items.filter(function(x){return x.r;});var miss=items.length-ok.length;var lines=[l.name+" — "+items.length+(items.length===1?" climb":" climbs")];if(l.description)lines.push(l.description);lines.push("");ok.forEach(function(x,i){lines.push((i+1)+". "+x.r.name+" — "+routeShareBits(x.r).join(" · "));if(!publicLink)lines.push("   "+routeLink(x.r.id));});if(miss)lines.push((miss===1?"1 more climb":miss+" more climbs")+" couldn’t be loaded to include here.");if(publicLink){lines.push("");lines.push("Open the list: "+listLink(l.id));}return lines.join("\n");}
function itinShareText(it,r){return itinToText(it,r.name)+"Open the climb: "+routeLink(r.id,r._approach&&r._approach.key);}
/* The phone's own share sheet (Messages, Mail, WhatsApp…) where there is one; otherwise the clipboard.
   Each outcome is SAID: the old button copied with no confirmation and swallowed a refusal. Cancelling
   the share sheet is a choice, not a failure, so AbortError says nothing. */
/* "Free this weekend" (0239): free_until holds the coming Sunday as a LOCAL calendar date, and the status reads as on while that date is today or later -- so it lapses on its own on Monday. */
function localYmd(d){d=d||new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function weekendEndYmd(){var d=new Date();d.setDate(d.getDate()+(7-d.getDay())%7);return localYmd(d);}
function shareOrCopy(title,text,toast){var say=function(t){if(toast)toast(t);};var copy=function(){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){say("Copied — paste it into a text, an email or a chat");},function(){say("Couldn’t copy — your browser blocked clipboard access");});}else{say("Couldn’t copy — your browser blocked clipboard access");}};if(navigator.share){navigator.share({title:title,text:text}).catch(function(e){if(e&&e.name==="AbortError")return;copy();});}else{copy();}}
function escHtml(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];});}
/* A print-ready page in a NEW TAB, so the app stays exactly where the climber left it; the page's own "← Back to ClimbMatch" closes that tab (or, opened on its own, loads the app). And the browser's own print dialog — every phone and desktop can
   "Save as PDF" from there, so no PDF library ships in the bundle. Light on white: it is for paper.
   Every string that reaches the page is escaped; a list name is climber-written text. */
var PRINT_CSS="body{font:14px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111;background:#fff;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:18px 0 4px}h3{font-size:13px;margin:12px 0 0;color:#333;text-transform:uppercase;letter-spacing:.04em}.sub{color:#555;margin:0 0 14px}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;padding:7px 6px;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#555}td.box{width:18px}td.box span{display:inline-block;width:13px;height:13px;border:1.5px solid #333;border-radius:2px}a{color:#0b57d0;text-decoration:none}.day{border-top:1px solid #ddd;padding-top:4px}.stats{color:#333;font-weight:600}.sched td:first-child{width:90px;color:#0b57d0;font-weight:600;white-space:nowrap}.note{color:#444}.foot{color:#777;font-size:12px;margin-top:28px}.bar{margin:0 0 16px}.bar .back{display:inline-block;margin-left:10px;padding:4px 8px;font-size:22px;line-height:1;font-weight:700;text-decoration:none}.bar button{font:inherit;font-weight:700;padding:9px 14px;border-radius:8px;border:1px solid #0b57d0;background:#0b57d0;color:#fff;cursor:pointer}@media print{.bar{display:none}body{margin:0}}";
/* `opened`: a window the caller already opened INSIDE the tap. A sheet that must first read the database (the crag
   guide) cannot open its window after the await, where the browser counts it as an unasked pop-up and blocks it. */
function printSheet(title,bodyHtml,toast,opened){var w=opened||null;if(!w){try{w=window.open("","_blank");}catch(e){}}if(!w){if(toast)toast("Your browser blocked the print page — allow pop-ups for this site and try again");return;}w.document.open();w.document.write("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+escHtml(title)+"</title><style>"+PRINT_CSS+"</style></head><body><div class=\"bar\"><button type=\"button\" id=\"cm-print\">Print or save as PDF</button> <a class=\"back\" id=\"cm-back\" aria-label=\"Back to ClimbMatch\" title=\"Back to ClimbMatch\" href=\""+escHtml(appLink(""))+"\">←</a></div>"+bodyHtml+"<p class=\"foot\">Made with ClimbMatch · <a href=\""+escHtml(appLink(""))+"\">"+escHtml(appLink(""))+"</a></p></body></html>");w.document.close();/* The two controls are wired from HERE, not by onclick="" in the written HTML: the popup inherits this page's Content-Security-Policy, which refuses inline handlers (security audit 2026-11-26). */try{var pb=w.document.getElementById("cm-print");if(pb)pb.addEventListener("click",function(){w.print();});var bk=w.document.getElementById("cm-back");if(bk)bk.addEventListener("click",function(ev){try{if(w.opener){ev.preventDefault();w.close();}}catch(e){}});}catch(e){}/* The print dialog waits for the page's IMAGES (a crag guide's topo photos): WebKit prints what has loaded, so a photo still on its way printed as a blank, collapsed box. Each image counts once, loaded or failed, and 8s is the most it waits. */var _done=false,_go=function(){if(_done)return;_done=true;setTimeout(function(){try{w.focus();w.print();}catch(e){}},400);};try{var _imgs=[].slice.call(w.document.images||[]).filter(function(im){return !im.complete;}),_left=_imgs.length;if(!_left)_go();else{_imgs.forEach(function(im){var f=function(){_left--;if(_left<=0)_go();};im.addEventListener("load",f,{once:true});im.addEventListener("error",f,{once:true});});setTimeout(_go,8000);}}catch(e){_go();}}
function listSheetHtml(l,items,publicLink){var ok=items.filter(function(x){return x.r;});var miss=items.length-ok.length;var rows=ok.map(function(x,i){var r=x.r;return "<tr><td class=\"box\"><span></span></td><td>"+(i+1)+"</td><td><a href=\""+escHtml(routeLink(r.id))+"\">"+escHtml(r.name)+"</a></td><td>"+escHtml(gradeLabel(r))+"</td><td>"+escHtml(DL[catOf(r)]||"")+"</td><td>"+escHtml(mtnOf(r))+"</td><td>"+((typeof r.pitches==="number"&&r.pitches>0)?r.pitches:"")+"</td></tr>";}).join("");return "<h1>"+escHtml(l.name)+"</h1><p class=\"sub\">"+items.length+(items.length===1?" climb":" climbs")+(publicLink?" · <a href=\""+escHtml(listLink(l.id))+"\">open this list in ClimbMatch</a>":"")+"</p>"+(l.description?"<p>"+escHtml(l.description)+"</p>":"")+"<table><thead><tr><th></th><th>#</th><th>Climb</th><th>Grade</th><th>Type</th><th>Area</th><th>Pitches</th></tr></thead><tbody>"+rows+"</tbody></table>"+(miss?"<p class=\"note\">"+(miss===1?"1 more climb":miss+" more climbs")+" couldn’t be loaded to include here.</p>":"");}
function itinDaysHtml(it){var days=(it&&it.days)||[];return days.map(function(d,i){var st=[];if(d.gainFt)st.push("Gain "+uElev(d.gainFt));if(d.lossFt)st.push("Loss "+uElev(d.lossFt));if(d.hours)st.push(d.hours+" hr");if(d.miles)st.push(uDistMi(d.miles));if(d.packLb)st.push(uMass(d.packLb)+" pack");var sch=(d.schedule||[]).map(function(s){return "<tr><td>"+escHtml(s.time||"")+"</td><td>"+escHtml(s.label||"")+(s.detail?" <span class=\"note\">("+escHtml(s.detail)+")</span>":"")+"</td></tr>";}).join("");return "<div class=\"day\"><h2>Day "+(d.n||i+1)+(d.title?": "+escHtml(d.title):"")+"</h2>"+(d.objective?"<p><b>Objective:</b> "+escHtml(d.objective)+"</p>":"")+(st.length?"<p class=\"stats\">"+escHtml(st.join(" · "))+"</p>":"")+(d.note?"<p class=\"note\">"+escHtml(d.note)+"</p>":"")+(sch?"<table class=\"sched\"><tbody>"+sch+"</tbody></table>":"")+"</div>";}).join("");}
function itinSheetHtml(it,r){var body=itinDaysHtml(it);return "<h1>"+escHtml(r.name)+" — day-by-day plan</h1><p class=\"sub\">"+escHtml([mtnOf(r),gradeLabel(r)].filter(Boolean).join(" · "))+" · <a href=\""+escHtml(routeLink(r.id))+"\">open in ClimbMatch</a></p>"+body;}
/* One row of export controls, shared by a list and an itinerary so the two read the same. */
/* The float plan as a page for paper or a PDF — every field, with "—" for one left empty rather than a dropped row, because a blank on a safety document should read as blank, not as missing. */
function floatPlanSheetHtml(form,coords){var f=form||{};var rows=[["Route / objective",f.route],["Climbing partner",f.partner],["Party size",f.party],["Vehicle",f.vehicle],["Trailhead / parking",f.lot],["Departure",fpWhen(f.depart)],["HARD RETURN",fpWhen(f.ret)],["Communication plan",f.comms],["Emergency contact",f.contact]];if(coords)rows.splice(5,0,["Objective coordinates",coords.lat.toFixed(4)+", "+coords.lng.toFixed(4)+(coords.name?" ("+coords.name+")":"")]);return "<h1>Float plan — "+escHtml(f.route||"climb")+"</h1><p class=\"sub\">Leave this with someone staying home.</p><table><tbody>"+rows.map(function(r){return "<tr><th style=\"width:38%\">"+escHtml(r[0])+"</th><td>"+escHtml(r[1]||"—")+"</td></tr>";}).join("")+"</tbody></table>"+(f.notes?"<h2>Notes</h2><p>"+escHtml(f.notes)+"</p>":"")+"<h2>If we are not back</h2><p>If we are not back by the hard return time, call 911 and ask for county Search and Rescue — give them this plan and the coordinates.</p>";}



const ATYPE={world:"World",country:"Country",state:"State",range:"Range",canyon:"Canyon",peak:"Peak",crag:"Crag",region:"Region",wall:"Wall"};
function areaClimbCount(areaId,disc,seen){seen=seen||new Set();if(seen.has(areaId))return 0;seen.add(areaId);let n=ROUTES.filter(r=>r.mountainId===areaId&&(!disc||disc==="All"||rDiscs(r).includes(disc))).length;MOUNTAINS.filter(m=>m.parentId===areaId).forEach(c=>{n+=areaClimbCount(c.id,disc,seen);});return n;}
function areaChildNoun(areaId){const ch=MOUNTAINS.filter(m=>m.parentId===areaId);const t=[...new Set(ch.map(c=>c.areaType))];const m={crag:"Areas",peak:"Peaks",canyon:"Canyons",range:"Ranges",region:"Areas",wall:"Areas",state:"States",country:"Countries"};return (t.length===1&&m[t[0]])?m[t[0]]:"Areas";}
function areaCover(areaId){const d=ROUTES.find(r=>r.mountainId===areaId);if(d)return d.cover;for(const ch of MOUNTAINS.filter(m=>m.parentId===areaId)){const c=areaCover(ch.id);if(c)return c;}return null;}
function gradeSystemFor(disc){if(disc==="bouldering")return "v";if(disc==="scrambling"||disc==="mountaineering"||disc==="hiking")return "class";if(disc==="trad"||disc==="sport"||disc==="alpine"||disc==="toprope"||disc==="rock")return "yds";if(disc==="ice")return "wi";if(disc==="mixed")return "m";if(disc==="aid")return "aid";return null;}
function routeGradeSystem(r){if(!r)return null;var g=String(r.grade||"").trim();
  if(/^5\.\d/.test(g))return "yds";
  if(/^v\d/i.test(g))return "v";
  if(/^wi\s*\d/i.test(g))return "wi";
  if(/^m\d/i.test(g))return "m";
  if(/^class\s*\d/i.test(g))return "class";
  var stored=String(r.gradeSystem||"").toLowerCase();
  if(stored&&GRADE_BANDS[stored])return stored;
  return gradeSystemFor(catOf(r));}
const GRADE_BANDS={yds:[["any","Any"],["le8","≤ 5.8"],["g9","5.9"],["g10a","5.10a"],["g10b","5.10b"],["g10c","5.10c"],["g10d","5.10d"],["g11a","5.11a"],["g11b","5.11b"],["g11c","5.11c"],["g11d","5.11d"],["g12a","5.12a"],["g12b","5.12b"],["g12c","5.12c"],["g12d","5.12d"],["g13","5.13+"]],v:[["any","Any"],["v0","V0–V2"],["v3","V3–V5"],["v6","V6–V8"],["v9","V9+"]],class:[["any","Any"],["c2","≤ Class 2"],["c3","Class 3"],["c4","Class 4"],["c5","Class 5"]],wi:[["any","Any"],["wi2","≤ WI2"],["wi3","WI3"],["wi4","WI4"],["wi5","WI5"],["wi6","WI6"]],m:[["any","Any"],["m4","≤ M4"],["m6","M5–M6"],["m8","M7–M8"],["m10","M9+"]],aid:[["any","Any"],["a1","A1/C1"],["a2","A2/C2"],["a3","A3"],["a4","A4+"]]};
function routeBandIdx(sys,grade){if(!grade)return -1;var g=String(grade);function hi(p){var rx=new RegExp(p+"\\s*(\\d+)(?:\\s*[-–—/]\\s*(\\d+))?","g"),m,h=-1;while((m=rx.exec(g))!==null){var a=parseInt(m[1]);if(a>h)h=a;if(m[2]){var b=parseInt(m[2]);if(b>h)h=b;}}return h;}if(sys==="yds"){var mm=g.match(/5\.(\d+)([a-d]?)/g);if(!mm)return -1;var best=-1;mm.forEach(function(s){var x=s.match(/5\.(\d+)([a-d]?)/),n=parseInt(x[1]),li="abcd".indexOf(x[2]),idx=n<=8?1:n===9?2:n===10?3+(li<0?1:li):n===11?7+(li<0?1:li):n===12?11+(li<0?1:li):15;if(idx>best)best=idx;});var sl,srx=/5\.(\d+)[a-d]?[+-]?\s*\/\s*(\d{1,2})([a-d]?)(?![\d.\w])/g;while((sl=srx.exec(g))!==null){var a1=parseInt(sl[1]),n2=parseInt(sl[2]),l2="abcd".indexOf(sl[3]);if(n2>a1&&n2-a1<=2){var i2=n2<=8?1:n2===9?2:n2===10?3+(l2<0?1:l2):n2===11?7+(l2<0?1:l2):n2===12?11+(l2<0?1:l2):15;if(i2>best)best=i2;}}return best;}/* a slash is a range too: "5.9/10" files at 5.10, "V1/2" at V2 (2026-10-30, as lib/grade.js) */if(sys==="v"){var n=hi("V");return n<0?-1:n<=2?1:n<=5?2:n<=8?3:4;}if(sys==="class"){var n=hi("Class");if(n<0){var c=g.match(/(\d)\s*(?:rd|nd|th)?\s*class/i);n=c?parseInt(c[1]):-1;}return n<0?-1:n<=2?1:n===3?2:n===4?3:4;}if(sys==="wi"){var n=Math.max(hi("WI"),hi("AI"));return n<0?-1:n<=2?1:n===3?2:n===4?3:n===5?4:5;}if(sys==="m"){var n=hi("M");return n<0?-1:n<=4?1:n<=6?2:n<=8?3:4;}if(sys==="aid"){var n=hi("[AC]");return n<0?-1:n<=1?1:n===2?2:n===3?3:4;}return -1;}
function seasonMonths(str){const all=new Set([0,1,2,3,4,5,6,7,8,9,10,11]);if(!str||/year|round/i.test(str))return all;/* ONE reader of the season window (seasonWindowMonths, which the SEASONAL GUIDANCE panel already uses). The dash-split this did read "Late June – September" as ["lat","sep"] and returned EVERY month, and "June to September" (no dash) as June alone — so the month filter and UNFINISHED BUSINESS let a route through, or hid it, on the spelling of its season. A window the strict reader refuses (season words, prose) is still unknown and still passes. */const w=seasonWindowMonths(str);return w?new Set(w.months):all;}
function areaNearMi(id){const a=MOUNTAINS.find(m=>m.id===id);if(a&&a.lat!=null&&a.lng!=null)return distMiles(ME,a);let best=Infinity;for(const k of MOUNTAINS.filter(m=>m.parentId===id)){const d=areaNearMi(k.id);if(d<best)best=d;}return best;}
function areaSort(list,countIn){return [...list].sort((a,b)=>{const da=areaNearMi(a.id),db=areaNearMi(b.id);if(da!==db&&(Number.isFinite(da)||Number.isFinite(db)))return da-db;return countIn?countIn(b.id)-countIn(a.id):0;});}
const US_ST=[["Alabama","AL"],["Alaska","AK"],["Arizona","AZ"],["Arkansas","AR"],["California","CA"],["Colorado","CO"],["Connecticut","CT"],["Delaware","DE"],["Florida","FL"],["Georgia","GA"],["Hawaii","HI"],["Idaho","ID"],["Illinois","IL"],["Indiana","IN"],["Iowa","IA"],["Kansas","KS"],["Kentucky","KY"],["Louisiana","LA"],["Maine","ME"],["Maryland","MD"],["Massachusetts","MA"],["Michigan","MI"],["Minnesota","MN"],["Mississippi","MS"],["Missouri","MO"],["Montana","MT"],["Nebraska","NE"],["Nevada","NV"],["New Hampshire","NH"],["New Jersey","NJ"],["New Mexico","NM"],["New York","NY"],["North Carolina","NC"],["North Dakota","ND"],["Ohio","OH"],["Oklahoma","OK"],["Oregon","OR"],["Pennsylvania","PA"],["Rhode Island","RI"],["South Carolina","SC"],["South Dakota","SD"],["Tennessee","TN"],["Texas","TX"],["Utah","UT"],["Vermont","VT"],["Virginia","VA"],["Washington","WA"],["West Virginia","WV"],["Wisconsin","WI"],["Wyoming","WY"]];
/* The catalog holds CANADA too, and homeStatePath (lib/db.js) already resolves these codes, but Edit profile offered US states only -- so a climber in Squamish could not say so. */
const CA_PROV=[["Alberta","AB"],["British Columbia","BC"],["Manitoba","MB"],["New Brunswick","NB"],["Newfoundland and Labrador","NL"],["Northwest Territories","NT"],["Nova Scotia","NS"],["Nunavut","NU"],["Ontario","ON"],["Prince Edward Island","PE"],["Quebec","QC"],["Saskatchewan","SK"],["Yukon","YT"]];

const US_STATES=["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];
function fmtAgo(ts){if(!ts)return "saved offline";var mins=Math.round((Date.now()-ts)/60000);if(mins<1)return "updated just now";if(mins<60)return "updated "+mins+"m ago";var hrs=Math.round(mins/60);if(hrs<24)return "updated "+hrs+"h ago";return "updated "+Math.round(hrs/24)+"d ago";}
function AreaBrowse({onOpenArea,countIn,filtersActive,onManage}){
  const active=filtersActive;
  let root=MOUNTAINS.find(a=>!a.parentId);
  while(root){const kids=MOUNTAINS.filter(m=>m.parentId===root.id);if(kids.length===1&&!ROUTES.some(r=>r.mountainId===root.id)){root=kids[0];}else break;}
  const tops=root?areaSort(MOUNTAINS.filter(a=>a.parentId===root.id&&(countIn(a.id)>0)),countIn):[];
  return <div style={{marginBottom:14}}>
    <SL>Pick a state</SL>
    <div style={{position:"relative"}}>
      <select aria-label="Jump to a state" value="" onChange={e=>{const a=tops.find(t=>t.id===e.target.value);if(a)onOpenArea(a);}} style={{width:"100%",WebkitAppearance:"none",appearance:"none",background:C.card,color:C.text,border:`1px solid ${C.field}`,borderRadius:8,padding:"13px 34px 13px 13px",fontSize:15,fontWeight:600,cursor:"pointer"}}>
        <option value="">Select a state…</option>
        {tops.map(a=><option key={a.id} value={a.id}>{a.name} · {countIn(a.id)} climb{countIn(a.id)!==1?"s":""}</option>)}
      </select>
      
    </div>
    <div style={{fontSize:12,color:C.textMuted,marginTop:9,lineHeight:1.5}}>{tx("Tap a state to drill in to its crags and climbs. Open any area's route list to filter and search by type, grade, stars and more.")}</div><div style={{marginTop:16}}><button onClick={onManage} style={{width:"fit-content",margin:"6px auto 0",minHeight:40,padding:"8px 18px",borderRadius:20,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>Manage areas<span style={{color:C.blue}}>{" →"}</span></button></div>
    {active&&tops.length===0?<EmptyState C={C} icon="search" style={{marginTop:8}}>No states match your filters. Loosen them to see more.</EmptyState>:null}
  </div>;
}
function AreaLatest({area,onOpenReport}){if(!area||!(area.areaType==="canyon"||ROUTES.some(r=>r.mountainId===area.id)))return null;const ar=ROUTES.filter(r=>inArea(r.mountainId,area.id));const acts=ar.flatMap(r=>(r.activity||[]).map(a=>({a,r}))).filter(x=>x.a&&x.a.date).sort((x,y)=>(y.a.date||"").localeCompare(x.a.date||""));if(!acts.length)return null;const recentActs=acts.filter(x=>isRecent(x.a.date));const show=(recentActs.length?recentActs:acts).slice(0,4);const hazCount=acts.filter(x=>isRecent(x.a.date)&&(x.a.condTags||[]).some(t=>isHazardTag(t))).length;return <div style={{background:C.card,borderRadius:12,border:`1px solid ${hazCount?C.red+"55":C.border}`,padding:"12px 16px",marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:9}}><div style={{fontSize:13,fontWeight:800,color:C.text,letterSpacing:0.4,textTransform:"uppercase",...knotHead(C.brand)}}>Latest from this area</div>{hazCount?<span style={{fontSize:12,fontWeight:700,color:C.red,background:C.redBg,padding:"2px 8px",borderRadius:12}}>{hazCount+" hazard report"+(hazCount!==1?"s":"")+" · last "+RECENT_DAYS+" days"}</span>:<span style={{fontSize:12,color:C.textMuted}}>{recentActs.length?recentActs.length+" in the last "+RECENT_DAYS+" days":"recent reports"}</span>}</div>{show.map((x,i)=>{const a=x.a,r=x.r,mtn=MOUNTAINS.find(m=>m.id===r.mountainId)||{};const summ=/summit/i.test(a.tickType||"");const att=/attempt|bail|retreat|turn/i.test(a.tickType||"");const haz=(a.condTags||[]).some(t=>isHazardTag(t));const _out=summ?"✓ Summited":att?"Attempt":a.tickType;return <div key={i} aria-label={a.user+", "+String(_out||"report").replace("✓ ","")+", "+r.name+", "+ago(a.date)} {...clickable(()=>onOpenReport&&onOpenReport({route:r,mtn,user:a.user,avatar:a.avatar,date:a.date,tickType:a.tickType,stars:a.stars,condTags:a.condTags,text:a.text,partners:a.partners,cond:a.cond,photos:a.photos,photoAlts:a.photoAlts,gpxName:a.gpxName}))} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:i?`1px solid ${C.borderLight}`:"none",cursor:"pointer"}}><Av src={a.avatar} size={30}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,overflowWrap:"anywhere"}}>{a.user}<span style={{marginLeft:7,fontSize:12,fontWeight:700,color:summ?C.green:att?C.amber:C.blue}}>{_out}</span>{haz?<span style={{marginLeft:6,fontSize:12}}><Lbl s={"⚠️"}/></span>:null}</div><div style={{fontSize:12,color:C.textMuted,overflowWrap:"anywhere"}}>{r.name+" · "+ago(a.date)}</div></div><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></div>;})}</div>;}
function AreaCrags({area,countIn,onOpenArea}){
  if(!area)return null;
  const children=areaSort(MOUNTAINS.filter(m=>m.parentId===area.id),countIn);
  if(!children.length)return null;
  return <div style={{marginBottom:10}}><SL>{areaChildNoun(area.id)}</SL>{children.map(ch=>{const n=countIn(ch.id);return <div key={ch.id} {...clickable(()=>onOpenArea(ch))} style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:11,border:`1px solid ${C.borderHi}`,cursor:"pointer"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:ch.blurb?5:0}}><span style={{fontWeight:700,fontSize:15}}>{ch.name}</span><span style={{fontSize:12,color:n>0?C.blue:C.textMuted,fontWeight:600,flexShrink:0,marginLeft:8}}>{n} climb{n!==1?"s":""} →</span></div>{ch.blurb?<div style={{fontSize:12,color:C.textSub,lineHeight:1.5}}>{ch.blurb}</div>:null}</div>;})}</div>;
}
function SuggestedClimbs({area,profile,completedIds,wishlist,onOpen}){
  /* Collapsed until the climber opens it — the user's call (2026-09-30). It briefly auto-opened
     on objectives/recents; the rows stay one tap away behind the "Suggested climbs · N" header. */
  const [open,setOpen]=useState(false);
  const recentIds=useRecentRouteIds();
  if(!area)return null;
  const inScope=ROUTES.filter(r=>inArea(r.mountainId,area.id));
  const byId={};inScope.forEach(r=>{byId[r.id]=r;});
  const objectives=inScope.filter(r=>wishlist.indexOf(r.id)>=0&&!completedIds.has(r.id));
  const objIds=new Set(objectives.map(r=>r.id));
  /* Climbs opened recently, in THIS area — the "I was just looking at that" row. Anything
     already completed or already an objective is dropped: those have their own rows and the
     same climb listed twice under two headings reads as a bug. */
  const recent=recentIds.map(id=>byId[id]).filter(r=>r&&!completedIds.has(r.id)&&!objIds.has(r.id)).slice(0,5);
  const recentSet=new Set(recent.map(r=>r.id));
  const pool=inScope.filter(r=>!completedIds.has(r.id)&&wishlist.indexOf(r.id)<0&&!recentSet.has(r.id));
  /* Discipline slots read views from the WHOLE catalog, not just this area: someone
     researching ice in another range should still get an ice row here. The suggested climbs
     themselves stay in-area — only the taste is global. */
  const viewedAll=recentIds.map(id=>ROUTES.find(r=>r.id===id)).filter(Boolean);
  const slots=suggestDiscSlots(profile,viewedAll);
  /* One climb, one row. Two slots can rank the same route (a trad slot and an alpine slot
     overlap on a route whose catOf lands in one but which suits both), and the same name
     appearing twice under different reasons looks broken. First slot wins. */
  const claimed={};
  const bands=slots.map(s=>{const rows=rankSimilarRoutes(pool.filter(r=>!claimed[r.id]),s,{limit:5});rows.forEach(r=>{claimed[r.id]=1;});return {slot:s,rows:rows};}).filter(b=>b.rows.length);
  const popular=(!objectives.length&&!recent.length&&!bands.length)?[...pool].sort((a,b)=>(b.activity||[]).length-(a.activity||[]).length).slice(0,5):[];
  const total=objectives.length+recent.length+bands.reduce((n,b)=>n+b.rows.length,0)+popular.length;
  if(!total)return null;
  const discLabel=d=>(CAT[d]||{}).label||d;
  const bandTitle=s=>s.src==="viewed"?("Because you've been looking at "+discLabel(s.disc)):("Because you've been climbing "+discLabel(s.disc));
  const lbl={fontSize:11.5,fontWeight:700,color:C.label,textTransform:"uppercase",letterSpacing:0.3,margin:"2px 0 7px"};
  const row=r=>{const m=MOUNTAINS.find(x=>x.id===r.mountainId);return <div key={r.id} {...clickable(()=>onOpen(r))} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 12px",marginBottom:8,background:C.card,border:"1px solid "+C.border,borderRadius:12,cursor:"pointer"}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{r.name}</div><div style={{fontSize:11,color:C.textMuted,overflowWrap:"anywhere"}}>{[m?m.name:null,r.pitches>1?r.pitches+"p":null].filter(Boolean).join(" · ")}</div></div><span style={{fontSize:12,color:C.textMuted,flexShrink:0,fontWeight:700,overflowWrap:"anywhere"}}>{gradeLabel(r)}</span></div>;};
  return <div style={{marginTop:14}}>
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} style={{minHeight:44,width:"100%",display:"flex",alignItems:"center",gap:8,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"12px 12px",cursor:"pointer"}}>
      <span style={{flex:1,textAlign:"left",fontSize:13.5,fontWeight:700,color:C.text}}>{"Suggested climbs · "+total}</span>
      <Chevron open={open} color={C.blue}/>
    </button>
    {open?<div style={{marginTop:9}}>
      {objectives.length?<div><div style={lbl}>{"From your objectives"}</div>{objectives.map(row)}</div>:null}
      {recent.length?<div><div style={lbl}>{"Pick up where you left off"}</div>{recent.map(row)}</div>:null}
      {bands.map(b=><div key={b.slot.src+":"+b.slot.disc}><div style={lbl}>{bandTitle(b.slot)}</div>{b.rows.map(row)}</div>)}
      {popular.length?<div><div style={lbl}>{"Popular in this area"}</div>{popular.map(row)}</div>:null}
    </div>:null}
  </div>;
}
function topContributors(areaId,contribs,sunReports,limit){limit=limit||3;var rs=ROUTES.filter(function(r){return inArea(r.mountainId,areaId);}),ids={};rs.forEach(function(r){ids[r.id]=1;});var T={};function bump(name,avatar){if(!name)return;var k=T[name]||(T[name]={name:name,avatar:avatar||"",count:0});k.count++;if(avatar&&!k.avatar)k.avatar=avatar;}rs.forEach(function(r){(r.activity||[]).forEach(function(a){bump(a.user,a.avatar);});(r.comments||[]).forEach(function(c){bump(c.user,c.avatar);});(r.photos||[]).forEach(function(p){bump(p.user||p.by,p.avatar);});});(contribs||[]).forEach(function(c){if(c.routeId&&ids[c.routeId])bump(ME.name,ME.avatar);});if(sunReports)Object.keys(sunReports).forEach(function(rid){if(!ids[rid])return;(sunReports[rid]||[]).forEach(function(rp){/* a private report's vote is "A climber", nobody to rank */if(rp._anon||rp.uid==null&&!rp.name)return;var cl=rp.uid===0?ME:(CLIMBERS.find(function(x){return x.id===rp.uid;})||(rp.name?{name:rp.name,avatar:rp.avatar||""}:null));if(cl)bump(cl.name,cl.avatar);});});return Object.keys(T).map(function(k){return T[k];}).sort(function(a,b){return b.count-a.count;}).slice(0,limit);}
function topContribBadges(name){if(!name)return [];var areaSet={};ROUTES.forEach(function(r){var hit=(r.activity||[]).some(function(a){return a.user===name;})||(r.comments||[]).some(function(c){return c.user===name;})||(r.photos||[]).some(function(p){return (p.user||p.by)===name;});if(!hit)return;var m=MOUNTAINS.find(function(x){return x.id===r.mountainId;});while(m){areaSet[m.id]=1;m=m.parentId?MOUNTAINS.find(function(x){return x.id===m.parentId;}):null;}});var out=[];Object.keys(areaSet).forEach(function(aid){var top=topContributors(aid,null,null,5);if(top.length>1&&top[0].name===name){var a=MOUNTAINS.find(function(x){return x.id===aid;});if(a)out.push(a);}});return out;}
/* A real profile asks the contributions ledger by uid (0222). Only a seed climber, in the signed-out demo, is still scored from the
   seed ROUTES by display name — which is how a real climber who shared a seed author's name used to be handed that author's badge. */
/* `routes` is a resolver (App's routeById) or an array. It was ROUTES, so a real climber's attempt on a catalog route never
   reached Unfinished business or the Logbook badge. A catalog route carries no trip reports, so its `season` window stands in. */
function unfinishedRoutes(logs,routes){var ND={Attempt:1,"Turned around":1,Fell:1,Hung:1,Project:1},DN={Summit:1,Send:1,Onsight:1,Flash:1,Redpoint:1,Lead:1,Follow:1,"Top-rope":1,Repeat:1};var cur=MONTHS[new Date().getMonth()],byR={};(logs||[]).forEach(function(l){if(l&&l.routeId!=null)(byR[l.routeId]=byR[l.routeId]||[]).push(l);});var u=[];Object.keys(byR).forEach(function(k){var ls=byR[k];if(!ls.some(function(l){return DN[l.tickType];})&&ls.some(function(l){return ND[l.tickType];})){var r=typeof routes==="function"?routes(k):(routes||[]).find(function(x){return String(x.id)===String(k);});if(r){var bm=(buildConsensus(r.activity||[])||{}).bestMonths||[];if(!bm.length&&r.season){var sm=seasonMonths(r.season);if(sm.size<12)bm=MONTHS.filter(function(m,i){return sm.has(i);});}u.push({r:r,inSeason:bm.indexOf(cur)>=0,bm:bm});}}});return u;}
function routeCompleted(routeId,logs){var DN={Summit:1,Send:1,Onsight:1,Flash:1,Redpoint:1,Lead:1,Follow:1,"Top-rope":1,Repeat:1};return (logs||[]).some(function(l){return l.routeId===routeId&&DN[l.tickType];});}
/* PITCHES CLIMBED, for the "Climb 100 pitches" challenge and the "50 pitches" badge. Both used to add `route.pitches||1` for EVERY log: a turned-around attempt, a boulder problem and a walk-up each counted as a pitch, and a log whose route had not loaded yet counted 1 too. Mountain Project's tick stats count each tick's own pitches, repeats included; so does this, with three rules: an Attempt / Turned around / Project climbed no whole pitch and adds 0 (Fell and Hung did climb it, roped); the route's own pitch count wins; a route with no count is ONE pitch only when it is a roped crag climb, and 0 for a boulder, scramble, hike or alpine/mountaineering line whose pitches nobody recorded. A route we cannot resolve adds nothing rather than a guess. */
/* A climb the party did not finish can say how far it got (owner 2026-11-23, 0500): `pitchesClimbed` on an Attempt, Turned around, Fell or Hung log of a 2+ pitch route counts that many, capped at the route's own count -- three of five pitches before turning back adds 3, not 0. Unstated, the rule above holds. */
function pitchesClimbed(logs,routeById){var NOPITCH={Attempt:1,"Turned around":1,Project:1,Conditions:1},ROPED={rock:1,trad:1,sport:1,toprope:1,aid:1,ice:1,mixed:1};return (logs||[]).reduce(function(a,l){if(!l||l.scoutOnly||l.tickType==="Project"||l.tickType==="Conditions")return a;var r=routeById?routeById(l.routeId):ROUTES.find(function(x){return x.id===l.routeId;});if(!r)return a;var p=parseInt(r.pitches,10);var said=parseInt(l.pitchesClimbed,10);if(said>0&&p>=2)return a+Math.min(said,p);if(NOPITCH[l.tickType])return a;return a+(p>0?p:(ROPED[catOf(r)]?1:0));},0);}
/* CHALLENGE COUNTS (owner 2026-11-23): what one log adds to Challenges (this year) and to Badges (lifetime). ONE reader for both, so a row and the badge beside it cannot disagree.
   A log counts when it is a climb: never a Conditions-only report. A day, an area, a state and a partner count on any climb, an attempt included -- you were out climbing there.
   A ROUTE counts once it is finished: a Send-style tick (the same words as routeCompleted), or, for alpine, mountaineering and scrambling, a summit (summitedLog), the rule the summit badge uses (owner 2026-10-22).
   `fam` groups catOf's disciplines as the rows do: ice and mixed are one row; alpine, mountaineering and scrambling are the summit row. Grades are kept for the crag disciplines and ice / mixed, whose grade_num is one scale each (lib/grade.js). */
const CH_FAM={sport:"sport",trad:"trad",toprope:"toprope","top-rope":"toprope",bouldering:"bouldering",ice:"icemixed",mixed:"icemixed",aid:"aid",alpine:"summit",mountaineering:"summit",scrambling:"summit"},CH_DONE={Summit:1,Send:1,Onsight:1,Flash:1,Redpoint:1,Lead:1,Follow:1,"Top-rope":1,Repeat:1},CH_GRADED={sport:1,trad:1,toprope:1,bouldering:1,ice:1,mixed:1};
function challengeKeys(l,r){if(!l||l.scoutOnly||l.tickType==="Conditions")return null;var pk=(l.partners&&l.partners.length)?l.partners.map(function(n){var s=String(n||"").trim().toLowerCase();return s?"n:"+s:null;}):(l.partnerIds||[]).map(function(id){return id!=null&&id!==""?"i:"+id:null;});var k={day:_logDay(l),partners:pk.filter(Boolean),area:null,state:null,fam:null,pitched:false,route:null,multi:null,grade:null};if(!r)return k;k.area=r.mountainId!=null?String(r.mountainId):null;k.state=routeLoc(r).state||null;var c=catOf(r);k.fam=CH_FAM[c]||null;var p=parseInt(r.pitches,10)||0;k.pitched=p>=2;var fin=k.fam==="summit"?summitedLog(l):!!CH_DONE[l.tickType];if(!fin)return k;k.route=String(r.id);if(p>=2)k.multi=k.route;var gk=c==="top-rope"?"toprope":c;if(CH_GRADED[gk]){var n=gradeNumFor(r.grade,gk);if(n!=null)k.grade={disc:gk,n:n,grade:displayGrade(r)||String(r.grade)};}return k;}
/* `opts.year` counts only logs dated in that year; `opts.before` only logs dated before Jan 1 of that year (a NEW HARDEST GRADE beats that); neither, the lifetime. */
/** @param {ReadonlyArray<object>|null|undefined} logs @param {((id: string|number) => object|null|undefined)|null|undefined} routeById @param {{year?: string|number, before?: string|number}} [opts]
    @returns {{climbs: number, pitches: number, days: number, areas: number, states: number, partners: number, routes: number, multipitch: number, by: Record<string, number>, fams: Record<string, number>, sends: Record<string, Array<{n: number, grade: string}>>, best: Record<string, {n: number, grade: string}>}} */
//
// SECTION: LOGBOOK STATS, TICK LISTS AND BADGES.
// Turns a climber's logs into challenge progress, curated tick lists and earned badges.
//
function challengeStats(logs,routeById,opts){var o=opts||{},yr=o.year!=null?String(o.year):null,bf=o.before!=null?String(o.before):null;var rOf=function(id){return routeById?routeById(id):ROUTES.find(function(x){return x.id===id;});};var ls=(logs||[]).filter(function(l){if(!l||l.scoutOnly||l.tickType==="Conditions")return false;var y=(_logDay(l)||"").slice(0,4);if(yr&&y!==yr)return false;if(bf&&!(y&&y<bf))return false;return true;});var S={days:{},areas:{},states:{},partners:{},routes:{},multi:{},by:{},fams:{},grades:{}};ls.forEach(function(l){var k=challengeKeys(l,rOf(l.routeId));if(!k)return;if(k.day)S.days[k.day]=1;k.partners.forEach(function(p){S.partners[p]=1;});if(k.area)S.areas[k.area]=1;if(k.state)S.states[k.state]=1;if(k.fam)S.fams[k.fam]=1;if(k.pitched)S.fams.multipitch=1;if(!k.route)return;S.routes[k.route]=1;if(k.fam)(S.by[k.fam]=S.by[k.fam]||{})[k.route]=1;if(k.multi)S.multi[k.multi]=1;if(k.grade){var g=(S.grades[k.grade.disc]=S.grades[k.grade.disc]||{});if(!g[k.route]||g[k.route].n<k.grade.n)g[k.route]={n:k.grade.n,grade:k.grade.grade};}});var cnt=function(m){return Object.keys(m).length;};var by={};Object.keys(S.by).forEach(function(f){by[f]=cnt(S.by[f]);});var sends={},best={};Object.keys(S.grades).forEach(function(d){var arr=Object.keys(S.grades[d]).map(function(id){return S.grades[d][id];});sends[d]=arr;arr.forEach(function(x){if(!best[d]||x.n>best[d].n)best[d]=x;});});return {climbs:ls.length,pitches:pitchesClimbed(ls,routeById),days:cnt(S.days),areas:cnt(S.areas),states:cnt(S.states),partners:cnt(S.partners),routes:cnt(S.routes),multipitch:cnt(S.multi),by:by,fams:S.fams,sends:sends,best:best};}
function AreaView({area,onOpenArea,countIn,booked,onBook,onMap,onFinder,onObjectives,onAllAreas,onQuickMatch}){
  const children=areaSort(MOUNTAINS.filter(m=>m.parentId===area.id),countIn);
  
  const crumbs=(()=>{const c=[];let cur=area;while(cur){c.unshift(cur);cur=(cur.parentId&&cur.parentId!=="usa"&&cur.parentId!=="world")?MOUNTAINS.find(m=>m.id===cur.parentId):null;}return c;})();
  const cover=SHOW_COVERS?(ROUTES.find(r=>inArea(r.mountainId,area.id)&&r.cover)||{}).cover:null;
  const _dc={};ROUTES.filter(r=>inArea(r.mountainId,area.id)).forEach(r=>{const c=catOf(r);_dc[c]=(_dc[c]||0)+1;});const domDisc=Object.keys(_dc).sort((a,b)=>_dc[b]-_dc[a])[0];
  return <div>
    <div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,marginBottom:12,background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"8px 12px"}}><button title="Back" aria-label="Back" onClick={()=>onOpenArea(crumbs.length>1?crumbs[crumbs.length-2]:null)} style={Object.assign({},POP_BACK,{marginRight:4})}>{"←"}</button>{[null,...crumbs].map((c,i)=>{const last=i===crumbs.length;return <span key={c?c.id:"root"} style={{display:"inline-flex",alignItems:"center",gap:4}}>{i>0?<span style={{color:C.textSub,fontSize:16,fontWeight:700}}>›</span>:null}{last?<span style={{color:C.text,fontWeight:800,fontSize:15.5}}>{c?c.name:""}</span>:<button onClick={()=>onOpenArea(c)} style={{background:"transparent",border:"none",color:C.blue,fontSize:15,cursor:"pointer",fontWeight:700,padding:0}}>{c?c.name:"All areas"}</button>}</span>;})}</div>
    <div style={{background:cover?`linear-gradient(180deg,rgba(7,13,26,0.55),rgba(24,38,46,0.94)),url(${cover})`:HERO_BG,boxShadow:HERO_SHEEN,backgroundSize:"cover",backgroundPosition:"center",borderRadius:12,padding:16,marginBottom:14,position:"relative",border:`1px solid ${C.border}`}}>{!(area.areaType==="country"||area.areaType==="state")&&<button onClick={onBook} aria-label={booked?"Remove from Saved":area.areaType==="peak"?"Save this peak":"Save this area"} style={{position:"absolute",top:13,right:13,display:"flex",alignItems:"center",gap:4,height:34,padding:"0 12px",background:booked?C.amber:"rgba(255,255,255,0.08)",border:`1px solid ${booked?C.amber:C.border}`,borderRadius:8,fontSize:12,fontWeight:800,color:booked?"#1a1200":C.text,cursor:"pointer",lineHeight:1,whiteSpace:"nowrap",boxShadow:booked?"0 1px 4px rgba(0,0,0,0.3)":"none"}}>{""+(booked?"Saved":area.areaType==="peak"?"Save peak":"Save area")}</button>}<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap",paddingRight:118}}><div style={{fontSize:19,fontWeight:700}}>{area.name}</div><Pill label={ATYPE[area.areaType]||"Area"} color={C.blue} bg={C.blueBg} sm/></div><div style={{fontSize:12,color:C.textSub}}>{<Lbl s={"📍 "+area.region}/>}{area.elevation?` · ${uElev(area.elevation)}`:""}</div><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:9}}>{[(domDisc&&(area.areaType==="crag"||area.areaType==="wall"||area.areaType==="peak"))?<><DiscIcon d={domDisc} size={12} color={C.text}/>{(CAT[domDisc]||{}).label||domDisc}</>:null,headerValue(area.avyZone)?"Avalanche zone: "+headerValue(area.avyZone):null].filter(Boolean).map((t,i)=><span key={i} style={{fontSize:11.5,fontWeight:600,color:C.text,background:"rgba(255,255,255,0.12)",border:`1px solid ${C.border}`,borderRadius:8,padding:"3px 8px",display:"inline-flex",alignItems:"center",gap:4}}>{t}</span>)}</div>{area.blurb&&area.parentId!=="usa"?<div style={{marginTop:8}}>{splitParagraphs(area.blurb).map((p,i)=><p key={i} style={{fontSize:13,color:C.textSub,lineHeight:1.6,margin:i===0?"0 0 8px":"8px 0 0"}}>{p}</p>)}</div>:null}<div style={{fontSize:13,color:C.blue,marginTop:8}}>{children.length?`${children.length} ${areaChildNoun(area.id).toLowerCase()} · ${countIn(area.id)} climb${countIn(area.id)===1?"":"s"}`:`${countIn(area.id)} climb${countIn(area.id)!==1?"s":""}`}</div></div>{(function(){var n=ROUTES.filter(function(r){return inArea(r.mountainId,area.id);}).length;return n?<button onClick={onFinder} style={{width:"100%",padding:"16px 8px",marginBottom:8,borderRadius:8,border:"1px solid "+C.blue,background:C.blueBg,color:C.onSolid,fontSize:16,fontWeight:800,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>{"View all "+n+" routes"}<span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={14} color={"currentColor"}/></span></button>:null;})()}<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}><button onClick={onMap} style={{padding:"16px 8px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:16,fontWeight:700,cursor:"pointer"}}>{"Near me"}</button><button onClick={onQuickMatch} style={{padding:"16px 8px",borderRadius:8,border:"1px solid "+C.greenDim,background:C.greenBg,color:C.green,fontSize:16,fontWeight:700,cursor:"pointer"}}>{"Quick match"}</button><button onClick={onObjectives} style={{gridColumn:"span 2",padding:"16px 8px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:16,fontWeight:700,cursor:"pointer"}}>{"My objectives"}</button></div><button onClick={onAllAreas} style={{width:"100%",padding:"16px 8px",borderRadius:8,border:"1px solid "+C.blue,background:C.blueBg,color:C.onSolid,fontSize:16,fontWeight:800,cursor:"pointer",marginBottom:14}}>{"All areas"}</button>
    
    
    
  </div>;
}
const crewMax=r=>{const d=r&&r.discipline;return (d==="hiking"||d==="scrambling"||d==="bouldering")?6:4;};
/* A CREW HAS ONE PLACE: a route, or an area (a crag session, 0301). Every reader that used to resolve
   `crew.routeId` to a route and print its name goes through here, so an area crew reaches every surface
   a route crew does — card, finder, chat header, Inbox thread, float plan label, Home rows — without
   each of them learning the second shape (check:crew-place pins that).
     null              -> the place is not resolved YET (an area card still loading): render a skeleton, never "undefined"
     {kind:"missing"}  -> the read answered and the row is gone: the "no longer available" card
     {kind:"route"|"area", id, name, lat, lng, disc, discs, route|null, area, grade, cover, areaId, parentName}
   `routeById` is App's seed+DB resolver; `areaById(id)` returns {name,type,lat,lng,parentName} once an
   area card has loaded, `undefined` while it loads and `null` once the read says it does not exist. The
   seed MOUNTAINS tree answers for the demo's own areas. A route crew with no route is `missing` at once,
   exactly as before (routeById is synchronous over what is loaded). */
function crewPlace(crew,o){o=o||{};if(!crew)return null;
  if(crew.areaId){var a=crew._area!==undefined?crew._area:(o.areaById?o.areaById(crew.areaId):undefined);if(a===undefined){var sm=MOUNTAINS.find(function(m){return m.id===crew.areaId;});if(sm)a={name:sm.name,type:sm.areaType,lat:sm.lat,lng:sm.lng,parentName:(MOUNTAINS.find(function(m){return m.id===sm.parentId;})||{}).name};}
    if(a===undefined)return crew._areaMissing?{kind:"missing"}:null;if(a===null)return {kind:"missing"};
    var disc=crew.discipline||"sport";return {kind:"area",id:crew.areaId,areaId:crew.areaId,name:a.name||crew.areaId,lat:a.lat,lng:a.lng,disc:disc,discs:[disc],route:null,area:{id:crew.areaId,name:a.name,type:a.type,lat:a.lat,lng:a.lng},grade:null,cover:null,parentName:a.parentName||null};}
  var r=crew._route||(o.routeById?o.routeById(crew.routeId):ROUTES.find(function(x){return x.id===crew.routeId;}));if(!r)return {kind:"missing"};
  var mtn=MOUNTAINS.find(function(m){return m.id===r.mountainId;})||r._dbArea||{};var d=catOf(r);
  return {kind:"route",id:r.id,areaId:r.mountainId||null,name:r.name,lat:mtn.lat,lng:mtn.lng,disc:d,discs:rDiscs(r),route:r,area:{id:r.mountainId||null,name:mtn.name,type:mtn.areaType,lat:mtn.lat,lng:mtn.lng},grade:r.grade||null,cover:r.cover||null,parentName:mtn.name||null};}
/* The route-or-pseudo-route the discipline helpers read: tripOf/crewMax/catOf look only at `discipline`
   (plus the peak rule for trad and the grade rule for mountaineering, which an area crew never trips). */
const placeRouteLike=p=>p&&p.kind==="route"?p.route:{discipline:p&&p.disc};
const placeTrip=p=>tripOf(placeRouteLike(p));
const placeCap=p=>crewMax(placeRouteLike(p));
const placeLabel=p=>p&&p.kind==="area"?"Crew session at":"Crew objective";
const placeSub=p=>{if(!p||p.kind==="missing")return "";if(p.kind==="area")return (p.parentName?p.parentName+" · ":"")+((CAT[p.disc]||{}).label||p.disc);return (p.parentName||"")+(p.grade?(p.parentName?" · ":"")+p.grade:"");};
/* Does this log belong to this crew's place? A route crew: the same route. An area crew: a route filed on
   that area, or on an area whose ancestry (o.areaPaths, from useAreaPaths) includes it. */
const placeMatchesLog=(p,log,o)=>{if(!p||!log)return false;if(p.kind==="route")return log.routeId===p.id;if(p.kind!=="area")return false;var r=o&&o.routeById?o.routeById(log.routeId):ROUTES.find(function(x){return x.id===log.routeId;});if(!r)return false;if(r.mountainId===p.areaId)return true;var anc=o&&o.areaPaths&&o.areaPaths[r.mountainId];return !!(anc&&anc.some(function(a){return a.id===p.areaId;}));};


const _discIconCache={};
function getDiscIconMarkup(d,sz){const key=d+":"+sz;if(!_discIconCache[key])_discIconCache[key]=renderToStaticMarkup(<DiscIcon d={d} size={sz} color="#fff"/>);return _discIconCache[key];}
//
// SECTION: PRESENTATIONAL COMPONENTS.
// The larger panels still defined here (the area map, badge watcher, quick match, classic climbs,
// getting-there card). Smaller ones live in src/components/.
//
function OverviewMap({onOpenClimb,onOpenArea,disc,filters,wishlist,scope}){useEffect(function(){locate();},[]); // eslint-disable-line react-hooks/exhaustive-deps -- ask for the position once on mount, not whenever the follow-me hook rebuilds locate
  const [sel,setSel]=useState(null);const [selCrag,setSelCrag]=useState(null);
  const [mq,setMq]=useState("");
  const [mapDisc,setMapDisc]=useState(null);
  const [mapZoom,setMapZoom]=useState(4);
  const [mapBounds,setMapBounds]=useState(null);
  const mapDiv=useRef(null),mapRef=useRef(null),markRef=useRef(null),searchMarkRef=useRef(null),tileRef=useRef(null);const [ready,setReady]=useState(false),[mapFail,setMapFail]=useState(false);const me=useFollowMe(mapRef,{C,zoom:14}),locate=me.locate,geoErr=me.err;const [baseLayer,setBaseLayer]=useState("street");
  const coordOf=r=>{const w=(r.waypoints||[]).find(x=>wpIs(x,"Trailhead"))||(r.waypoints||[])[0];if(wpPlaced(w))return [w.lat,w.lng];if(r.gpxPts&&r.gpxPts.length)return r.gpxPts[0];const m=MOUNTAINS.find(x=>x.id===r.mountainId);return m&&m.lat!=null?[m.lat,m.lng]:null;};
  const labelOf=r=>{let m=MOUNTAINS.find(x=>x.id===r.mountainId),g=0;while(m&&m.parentId&&["crag","wall"].includes(m.type)&&g<4){m=MOUNTAINS.find(x=>x.id===m.parentId);g++;}return m?m.name:"";};
  const clusterLabel=climbs=>{if(!climbs.length)return "";const chains=climbs.map(r=>{const out=[];let m=MOUNTAINS.find(x=>x.id===r.mountainId),g=0;while(m&&g<9){out.push(m.id);m=m.parentId?MOUNTAINS.find(x=>x.id===m.parentId):null;g++;}return out;});const first=chains[0];for(let qi=0;qi<first.length;qi++){const id=first[qi];if(chains.every(ch=>ch.indexOf(id)>=0)){const mm=MOUNTAINS.find(x=>x.id===id);if(mm)return mm.name;}}return labelOf(climbs[0]);};
  const effDisc=mapDisc!=null?mapDisc:disc;const SRC=ROUTES.filter(r=>((!effDisc||effDisc==="All")||rDiscs(r).includes(effDisc))&&(filters?passesFilters(r,filters):true));
  const cl={};
  const _prec=2.2*Math.pow(0.6,mapZoom);const _rk=v=>(Math.round(v/_prec)*_prec).toFixed(3);
  SRC.forEach(r=>{const c=coordOf(r);if(!c)return;const k=_rk(c[0])+","+_rk(c[1]);if(!cl[k])cl[k]={lat:0,lng:0,climbs:[],n:0};cl[k].lat+=c[0];cl[k].lng+=c[1];cl[k].n++;cl[k].climbs.push(r);});
  const domOf=climbs=>{const t={};climbs.forEach(r=>{const c=catOf(r);t[c]=(t[c]||0)+1;});var _e=Object.entries(t).sort((a,b)=>b[1]-a[1]);return _e.length?_e[0][0]:"";};
  let pins=Object.entries(cl).map(([k,v])=>{const lat=v.lat/v.n,lng=v.lng/v.n,dom=domOf(v.climbs);return {key:k,lat,lng,climbs:v.climbs,label:clusterLabel(v.climbs)||((CAT[dom]||{}).label||dom),dom,color:(CAT[dom]||{}).color||C.blue,dist:distMiles(ME,{lat,lng})};});
  pins.sort((a,b)=>a.dist-b.dist);
  const visiblePins=mapBounds?pins.filter(p=>p.lat<=mapBounds.n+0.02&&p.lat>=mapBounds.s-0.02&&p.lng<=mapBounds.e+0.02&&p.lng>=mapBounds.w-0.02):pins;
  const discsPresent=[...new Set(pins.map(p=>p.dom))];
  const pinSig=pins.map(p=>p.key+":"+p.climbs.length).join("|");const srcSig=SRC.map(r=>r.id).join("|");useEffect(()=>{let cancelled=false;const init=()=>{if(cancelled||!mapDiv.current||mapRef.current||!window.L)return;const L=window.L;const map=L.map(mapDiv.current,{attributionControl:false}).setView([39.5,-98.5],4);applyBaseLayer(map,tileRef,baseLayer);markRef.current=L.layerGroup().addTo(map);mapRef.current=map;setReady(true);setMapZoom(map.getZoom());map.on("zoomend",()=>setMapZoom(map.getZoom()));map.on("movestart",()=>{setSel(null);setSelCrag(null);});const _ub=()=>{try{const b=map.getBounds();setMapBounds({n:b.getNorth(),s:b.getSouth(),e:b.getEast(),w:b.getWest()});}catch(e){}};_ub();map.on("moveend",_ub);setTimeout(()=>{try{map.invalidateSize();}catch(e){}},150);};loadLeaflet(init,()=>setMapFail(true));const ft=setTimeout(()=>{if(!cancelled&&!mapRef.current)setMapFail(true);},9000);return ()=>{cancelled=true;clearTimeout(ft);if(mapRef.current){try{mapRef.current.remove();}catch(e){}mapRef.current=null;markRef.current=null;tileRef.current=null;}};},[]);useEffect(()=>{if(!mapRef.current)return;applyBaseLayer(mapRef.current,tileRef,baseLayer);},[baseLayer]);useEffect(()=>{if(!ready||!scope||!window.L)return;var tm=setTimeout(function(){if(!mapRef.current)return;var L=window.L;try{if(scope.lat!=null){var z=({world:3,country:4,region:7,state:6,range:8,canyon:11,crag:13,peak:12,wall:13,boulder:14})[scope.areaType]||10;mapRef.current.setView([scope.lat,scope.lng],z,{animate:false});}else{var pts=ROUTES.filter(function(r){return inArea(r.mountainId,scope.id);}).map(coordOf).filter(function(c){return c&&c[0]!=null;});if(pts.length){mapRef.current.fitBounds(L.latLngBounds(pts),{padding:[45,45],maxZoom:13,animate:false});}}}catch(e){}},180);return function(){clearTimeout(tm);};},[ready,scope]);useEffect(()=>{const L=window.L,map=mapRef.current,grp=markRef.current;if(!L||!map||!grp)return;grp.clearLayers();if(mapZoom>=12){const crags={};SRC.forEach(r=>{const c=coordOf(r);if(!c)return;if(!crags[r.mountainId])crags[r.mountainId]={c:c,rs:[]};crags[r.mountainId].rs.push(r);});Object.keys(crags).forEach(mid=>{const g=crags[mid],n=g.rs.length,area=MOUNTAINS.find(x=>x.id===mid)||{};const onL=g.rs.some(r=>wishlist&&wishlist.includes(r.id));const dom=catOf(g.rs[0]);const col=(CAT[dom]||{}).color||C.blue,brd=onL?C.amber:"#ffffff",nm=(area.name||(g.rs[0]&&g.rs[0].name)||"").replace(/[<>&]/g,"");const d=Math.max(44,Math.min(40+Math.sqrt(n)*6,66));const html=pinHtml(nm,n,d,col,brd,getDiscIconMarkup(dom,13));const ll=(area.lat!=null&&area.lng!=null)?[area.lat,area.lng]:g.c;const mk=L.marker([ll[0],ll[1]],{icon:L.divIcon({html:html,className:"",iconSize:[d,d],iconAnchor:[d/2,d/2]})});mk.bindTooltip(nm+" · "+n+" climb"+(n!==1?"s":"")+tx(" — tap to list"),{direction:"top"});mk.on("click",()=>{if(area&&area.id&&onOpenArea){onOpenArea(area);}else{setSel(null);setSelCrag({name:(area.name||nm),rs:g.rs.slice()});}});grp.addLayer(mk);});return;}pins.forEach((p)=>{const onList=p.climbs.some(r=>wishlist&&wishlist.includes(r.id));const n=p.climbs.length;const brd=onList?C.amber:"#ffffff";let mk;if(n>1){const sz=Math.max(42,Math.min(34+Math.sqrt(n)*7,64));const html=pinHtml(p.label,n,sz,p.color,brd,getDiscIconMarkup(p.dom,13));mk=L.marker([p.lat,p.lng],{icon:L.divIcon({html:html,className:"",iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]})});mk.bindTooltip(p.label+" · "+n+" climbs"+(onList?" · ★ on your list":"")+tx(" · tap to zoom in"),{direction:"top"});mk.on("click",()=>{try{const lls=p.climbs.map(coordOf).filter(Boolean);if(lls.length>1){map.fitBounds(L.latLngBounds(lls),{padding:[55,55],maxZoom:15});}else{map.setView([p.lat,p.lng],Math.max((map.getZoom()||4)+2,14));}}catch(e){}});}else{const nm1=(p.climbs[0]&&p.climbs[0].name)||p.label;const sz=42;const html=pinHtml(nm1,1,sz,p.color,brd,getDiscIconMarkup(p.dom,18));mk=L.marker([p.lat,p.lng],{icon:L.divIcon({html:html,className:"",iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]})});mk.bindTooltip(nm1+(onList?" · ★ on your list":""),{direction:"top"});mk.on("click",()=>{setSel(p.key);setTimeout(()=>{try{var el=document.getElementById("maprow-"+p.key.replace(/[^0-9a-z]/gi,"_"));if(el&&el.scrollIntoView)el.scrollIntoView({behavior:"smooth",block:"center"});}catch(e){}},40);});}grp.addLayer(mk);});},[pinSig,ready,mapZoom]);useEffect(()=>{const L=window.L,map=mapRef.current;if(!L||!map||scope)return;const cs=SRC.map(coordOf).filter(Boolean);if(cs.length){try{map.fitBounds(L.latLngBounds(cs),{padding:[36,36],maxZoom:11});}catch(e){}}},[srcSig,ready,scope]); // eslint-disable-line react-hooks/exhaustive-deps -- the map is created once on mount (baseLayer is applied by its own effect); the pin effect re-runs on the pinSig/ready/zoom signature, not on the per-render pins, SRC, wishlist or unmemoised onOpenArea; the fit effect re-runs on srcSig
  if(!pins.length) return <div><div style={{fontSize:12,color:C.textMuted,marginBottom:10,lineHeight:1.5}}>Climbs nearest you, by distance.</div><div style={{textAlign:"center",padding:"26px 16px",color:C.textMuted,fontSize:13.5,background:C.card,borderRadius:12,border:`1px solid ${C.border}`}}>{<Lbl s={"📍 No climbs match your current filters."}/>}<div style={{fontSize:12,marginTop:6}}>Clear a few filters back in Explore to see more here.</div></div></div>;
  
  const flyTo=(h)=>{try{const map=mapRef.current;if(!map||!h||h.lat==null)return;map.flyTo([h.lat,h.lng],h.z||13);const L=window.L;if(searchMarkRef.current){map.removeLayer(searchMarkRef.current);searchMarkRef.current=null;}if(L){const mk=L.marker([h.lat,h.lng],{icon:L.divIcon({html:"<div style='width:18px;height:18px;border-radius:50%;background:"+C.actionSolid+";border:3px solid #fff;box-shadow:0 0 0 4px "+C.actionSolid+"55,0 2px 7px rgba(0,0,0,0.6);'></div>",className:"",iconSize:[18,18],iconAnchor:[9,9]}),zIndexOffset:1000});mk.bindTooltip((h.name||"")+tx(" — tap to open"),{direction:"top"});mk.on("click",()=>{if(h.kind==="route"){const rr=ROUTES.find(x=>"r"+x.id===h.id);if(rr&&onOpenClimb)onOpenClimb(rr);}else{const aa=MOUNTAINS.find(x=>x.id===h.id);if(aa&&onOpenArea)onOpenArea(aa);}});mk.addTo(map);searchMarkRef.current=mk;}}catch(e){}};const areaLL=m=>{if(m.lat!=null)return [m.lat,m.lng];const inn=ROUTES.filter(r=>inArea(r.mountainId,m.id)).map(coordOf).filter(Boolean);if(!inn.length)return null;return [inn.reduce((a,c)=>a+c[0],0)/inn.length,inn.reduce((a,c)=>a+c[1],0)/inn.length];};const _zof={range:9,region:9,state:6,country:4,canyon:12,crag:14,peak:14,route:15};const mqHits=mq.trim()?(()=>{const out=[];MOUNTAINS.forEach(m=>{if(!["range","region","state","canyon","crag","peak"].includes(m.areaType))return;if(!(fuzzyMatchAny(mq,m.name,m.region)))return;const ll=areaLL(m);if(ll)out.push({id:m.id,name:m.name,sub:m.region||"",lat:ll[0],lng:ll[1],z:_zof[m.areaType]||10,kind:m.areaType,mi:distMiles(ME,{lat:ll[0],lng:ll[1]})});});ROUTES.forEach(r=>{if(!fuzzyMatchAny(mq,r.name,areaPathNames(r.mountainId)))return;const c=coordOf(r);if(c)out.push({id:"r"+r.id,name:r.name,sub:routePlace(r),lat:c[0],lng:c[1],z:15,kind:"route",mi:distMiles(ME,{lat:c[0],lng:c[1]})});});return out.sort((a,b)=>(a.mi==null?9e9:a.mi)-(b.mi==null?9e9:b.mi)).slice(0,8);})():[];return <div>
    <div style={{fontSize:12,color:C.textMuted,marginBottom:10,lineHeight:1.5}}>{SRC.length} climb{SRC.length!==1?"s":""} in {pins.length} area{pins.length!==1?"s":""}, nearest first. Tap the map or a row to explore — distances are from <span style={{color:C.green,fontWeight:600}}>you</span>. Zoom in close to pin each crag individually.</div>
    {(()=>{const ds=[...new Set(ROUTES.map(r=>catOf(r)))];if(ds.length<2)return null;return <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>{["All"].concat(ds).map(d=>{const on=d==="All"?(effDisc==null||effDisc==="All"):effDisc===d;return <button key={d} onClick={()=>setMapDisc(d)} aria-current={on?"true":undefined} style={{padding:"8px 13px",borderRadius:16,border:"1px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textSub,fontSize:12,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",gap:4}}>{d==="All"?"All":<><DiscIcon d={d} size={13}/>{(CAT[d]||{}).label||d}</>}</button>;})}</div>;})()}<div style={{position:"relative",marginBottom:10}}><input aria-label="Jump to an area, peak, crag or route" value={mq} onChange={e=>setMq(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&mqHits.length){flyTo(mqHits[0]);setMq("");}}} placeholder="Jump to an area, peak, crag or route…" style={{width:"100%",padding:"9px 40px 9px 13px",borderRadius:8,border:"1px solid "+(mq?C.blue:C.field),background:C.surface,color:C.text,fontSize:13.5,outline:"none",boxSizing:"border-box"}}/>{mq?<button onClick={()=>setMq("")} title="Clear" aria-label="Clear search" style={Object.assign({},POP_REMOVE,{position:"absolute",top:"50%",right:4,transform:"translateY(-50%)"})}>✕</button>:null}{mq.trim()?(mqHits.length?<div style={{position:"absolute",top:"100%",left:0,right:0,marginTop:5,zIndex:1000,background:C.surface,border:"1px solid "+C.border,borderRadius:12,boxShadow:"0 10px 30px rgba(0,0,0,0.55)",overflow:"hidden",maxHeight:300,overflowY:"auto",overscrollBehavior:"contain"}}>{mqHits.map(h=><div key={h.id} {...clickable(()=>{flyTo(h);setMq("");})} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",cursor:"pointer",borderBottom:"1px solid "+C.borderLight}}><span style={{fontSize:14,width:18,textAlign:"center",flexShrink:0}}><ActionIcon name={{range:"map",region:"map",state:"pin",canyon:"mountain",crag:"mountain",peak:"mountain",route:"flag"}[h.kind]||"pin"} size={14} color={C.textMuted}/></span><div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{hlMatch(h.name,mq)}</div><div style={{fontSize:12,color:C.textMuted}}>{({range:"Range",region:"Area",state:"State",canyon:"Canyon",crag:"Crag",peak:"Peak",route:"Route"}[h.kind]||"")+(h.sub?" · "+h.sub:"")+(h.mi!=null&&isFinite(h.mi)?" · "+(h.mi<10?h.mi.toFixed(1):Math.round(h.mi))+" mi away":"")}</div></div><span style={{fontSize:12,fontWeight:700,color:C.blue,whiteSpace:"nowrap",flexShrink:0}}>Go ›</span></div>)}</div>:<div style={{position:"absolute",top:"100%",left:0,right:0,marginTop:5,zIndex:1000,background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",fontSize:12.5,color:C.textMuted}}>No matching areas, peaks, crags or routes.</div>):null}</div><div style={{position:"relative",marginBottom:12}}><div ref={mapDiv} style={{height:430,borderRadius:12,border:`1px solid ${C.border}`,overflow:"hidden",background:"#0e0d0b"}}/>{!ready?<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",color:C.textMuted,fontSize:13,pointerEvents:"none",textAlign:"center",padding:20}}>{mapFail?"Map couldn’t load here — the nearest climbs are listed below.":"Loading map…"}</div>:null}<BaseLayerToggle baseLayer={baseLayer} setBaseLayer={setBaseLayer} C={C}/>{sel?(()=>{const _selPin=pins.find(x=>x.key===sel);const _selRoute=_selPin&&_selPin.climbs[0];if(!_selRoute)return null;const _selCat=catOf(_selRoute);const _selStars=avgStars(_selRoute);return <div style={{position:"absolute",left:12,right:12,bottom:58,zIndex:1000,background:C.surface,border:"1px solid "+C.green+"66",borderRadius:12,padding:"12px 12px",boxShadow:"0 6px 20px rgba(0,0,0,0.5)",display:"flex",alignItems:"center",gap:12}}><DiscIcon d={_selCat} size={22} color={(CAT[_selCat]||{}).color}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{_selRoute.name}{_selStars?<span style={{color:C.amber,fontSize:11.5,marginLeft:6}}>{"★".repeat(_selStars)}</span>:null}</div><div style={{fontSize:11.5,color:C.textMuted}}>{((CAT[_selCat]||{}).label||_selCat)+" · "+_selRoute.grade}</div></div><button onClick={()=>{onOpenClimb(_selRoute);setSel(null);}} style={{padding:"8px 16px",...SOLID_FILL(C),color:C.onSolid,border:"none",borderRadius:9,fontSize:12.5,fontWeight:700,cursor:"pointer",flexShrink:0}}>Open</button><button onClick={()=>setSel(null)} title="Close" aria-label="Close" style={POP_CLOSE}>✕</button></div>;})():null}{selCrag?<div style={{position:"absolute",left:12,right:12,bottom:58,zIndex:1000,background:C.surface,border:"1px solid "+C.blue+"66",borderRadius:12,padding:"12px 12px",boxShadow:"0 6px 20px rgba(0,0,0,0.5)",maxHeight:240,overflowY:"auto",overscrollBehavior:"contain"}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:7}}><div style={{minWidth:0}}><div style={{fontSize:13.5,fontWeight:800,color:C.text,overflowWrap:"anywhere"}}>{selCrag.name}</div><div style={{fontSize:11.5,color:C.textMuted}}>{selCrag.rs.length+" climb"+(selCrag.rs.length!==1?"s":"")+" on this wall"}</div></div><button onClick={()=>setSelCrag(null)} title="Close" aria-label="Close" style={POP_CLOSE}>✕</button></div><div style={{display:"flex",flexDirection:"column",gap:4}}>{selCrag.rs.map(r=><div key={r.id} {...clickable(()=>{onOpenClimb(r);setSelCrag(null);})} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 8px",borderRadius:8,background:C.card,border:"1px solid "+C.border,cursor:"pointer"}}><span style={{width:9,height:9,borderRadius:"50%",background:(CAT[catOf(r)]||{}).color||C.actionSolid,flexShrink:0}}/><span style={{flex:1,minWidth:0,fontSize:12.5,fontWeight:600,color:C.text,overflowWrap:"anywhere"}}>{r.name}{r.classic?" ★":""}</span><span style={{fontSize:11.5,color:C.textMuted,flexShrink:0}}>{r.grade}</span></div>)}</div></div>:null}<button onClick={()=>{const L=window.L,map=mapRef.current;if(!L||!map)return;me.release();const cs=SRC.map(coordOf).filter(Boolean);if(cs.length){try{map.fitBounds(L.latLngBounds(cs),{padding:[36,36],maxZoom:11});}catch(e){}}}} title="Fit all results" style={{position:"absolute",bottom:26,left:12,zIndex:1000,background:C.surface,color:C.text,border:"1px solid "+C.border,borderRadius:8,padding:"9px 12px",fontSize:13,fontWeight:700,cursor:"pointer",boxShadow:"0 2px 8px rgba(0,0,0,0.4)"}}>⤢ Fit all</button><LocateButton me={me} C={C} onClick={locate}/></div>{geoErr?<div style={{fontSize:12.5,color:C.amber,background:C.amberBg,border:`1px solid ${C.amber}44`,borderRadius:8,padding:"8px 12px",marginBottom:12}}>{geoErr}</div>:null}
    {discsPresent.length>0?<div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:12,padding:"8px 12px",background:C.surface,border:"1px solid "+C.borderLight,borderRadius:12}}><span style={{fontSize:11,fontWeight:700,color:C.label,letterSpacing:0.5}}>TYPES</span>{discsPresent.map(d=>{const cat=CAT[d]||{};return <span key={d} style={{display:"flex",alignItems:"center",gap:4,fontSize:12,color:C.textSub}}><DiscIcon d={d} size={13}/>{cat.label||d}</span>;})}</div>:null}
    <div style={{display:"flex",flexDirection:"column",gap:8}}>{visiblePins.length===0?<EmptyState C={C} icon="mountain">No climbs in the current view. Zoom out or pan the map to see more.</EmptyState>:null}{visiblePins.map((p)=>{const on=p.key===sel,onList=p.climbs.filter(r=>wishlist&&wishlist.includes(r.id)).length;return <div key={p.key} id={"maprow-"+p.key.replace(/[^0-9a-z]/gi,"_")}><div {...clickable(()=>{const willOpen=!on;setSel(willOpen?p.key:null);if(willOpen&&mapRef.current){try{mapRef.current.setView([p.lat,p.lng],Math.max(11,mapRef.current.getZoom()||11),{animate:true});}catch(e){}}})} style={{background:on?C.blueBg:C.card,borderRadius:12,padding:"12px 12px",border:`1px solid ${on?C.blue:C.border}`,cursor:"pointer",display:"flex",alignItems:"center",gap:8}}><span style={{width:11,height:11,borderRadius:"50%",background:p.color,flexShrink:0}}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14.5,fontWeight:700}}>{p.label}</div><div style={{fontSize:12,color:C.textMuted,marginTop:2}}>{p.climbs.length} climb{p.climbs.length!==1?"s":""} · {(CAT[p.dom]||{}).label||p.dom}{onList?" · ★ "+onList+" on your list":""}</div></div><div style={{textAlign:"right",flexShrink:0}}><div style={{fontSize:14,fontWeight:700,color:C.blue}}>{uDistMi(Math.round(p.dist))}</div><div style={{fontSize:12,color:C.textMuted}}>{on?tx("tap to close"):"view"}</div></div></div>{on?<div style={{marginTop:8,marginLeft:6,display:"flex",flexDirection:"column",gap:8}}>{p.climbs.map(r=>{const cat=CAT[catOf(r)]||{};return <div key={r.id} {...clickable(()=>onOpenClimb(r))} style={{background:C.surface,borderRadius:12,padding:"8px 12px",border:`1px solid ${r.classic?C.amber+"55":C.border}`,cursor:"pointer",display:"flex",alignItems:"center",gap:12}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,marginBottom:3}}>{r.name}{r.classic?<span style={{color:C.amber,fontSize:12,marginLeft:5}}>★</span>:null}</div><div style={{display:"flex",gap:4,flexWrap:"wrap"}}><Pill label={r.grade} color={C.amber} bg={C.amberBg} sm/><Pill icon={<DiscIcon d={catOf(r)} size={13}/>} label={cat.label||catOf(r)} color={cat.color||C.textSub} bg={cat.bg||C.surface} sm/>{wishlist&&wishlist.includes(r.id)?<Pill label="On your list" color={C.green} bg={C.greenBg} sm/>:null}</div></div><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></div>;})}</div>:null}</div>;})}</div>
  </div>;
}

/* A leaderboard row is a control, and its "YOU" badge is a separate <span> held off the name by
   `marginLeft` -- so Chrome computed the name as "@nathanclimbsYOU". The #740 defect exactly, on
   the one tab five browser guards never walked (see check:screen-lists). Both rows that can carry
   the badge go through this, so the list row and the your-rank card cannot drift: only one of the
   two is ever on screen, so a guard can only ever see whichever rendered. Built from the values
   the row itself displays rather than a restatement of them, and the medal is deliberately NOT
   announced -- it is decoration for the top three, and the rank is the fact underneath it. */
const lbRowName=(rank,name,isMe,verified,location,value,suffix)=>[rank,name,isMe?"you":"",location||"",(value==null?"":value+" "+suffix),(!isMe&&verified)?"verified":""].filter(Boolean).join(", ");/* In the order the row SHOWS it (WCAG 2.5.3): the ✓ is a glyph, not a word, so "verified" goes last -- between the name and the town it split the words a voice-control user reads off the row. */

const OPEN_CREWS=DEMO_FILLERS?[{id:"open_octo",members:[5,1],routeId:"octopussy",organizer:5,have:2,spots:1,date:"2026-07-05",pace:"Hard",note:"Two of us projecting the M8 — need one more solid mixed climber comfortable on thin ice and steep dry-tooling."},/* An AREA crew (0302): a crag session bound to a place, not a route. The one example of the shape so the demo finder and area page show it. */{id:"open_hellgate_session",members:[5],routeId:null,areaId:"lcc_hellgate",discipline:"sport",organizer:5,have:1,spots:2,date:"2026-07-11",pace:"Casual",note:"Sport session at Hellgate — swapping burns on the 5.11s, two spots."},{id:"open_tingey",members:[2],routeId:"lcc_hellgate_tingey",organizer:2,have:1,spots:2,date:"2026-06-28",pace:"Moderate",note:"Heading up for Tingey’s Terror Saturday morning — looking for 1-2 sport climbers leading mid-5.12 to swap burns."},{id:"open_lances",members:[3,4],routeId:"lcc_lances_dihedral",organizer:3,have:2,spots:2,date:"",pace:"Casual",note:"Evening bouldering session on Lance’s — flexible on the day, just want a couple more for spotting and beta on the V6."},{id:"open_kings",members:[2,1],routeId:"kings_hf",organizer:2,have:2,spots:2,date:"2026-07-12",pace:"Moderate",note:"Two of us locked in for Henry’s Fork — a 2-3 day backpack. Looking for 2 more reliable trad climbers to split the rack and rope teams."},{id:"open_angels",members:[4,3,5],routeId:"angels_chains",organizer:4,have:3,spots:1,date:"2026-06-28",pace:"Fast",note:"Dawn-patrol the Angels Landing chains before the crowds. One spot left — early start, steady pace, down by lunch."},{id:"open_bridalveil",members:[4,2],routeId:"bridalveil_falls",organizer:4,have:2,spots:1,date:"2026-12-20",pace:"Moderate",note:"WI5 ice on Bridalveil Falls — two of us solid on vertical ice, room for one more comfortable swinging tools and managing screws."},{id:"open_baker",members:[2,1,3],routeId:"baker_cd",organizer:2,have:3,spots:2,date:"2026-08-09",pace:"Steady",note:"Coleman-Deming glacier route on Mount Baker — roped rope teams, two spots for climbers with crevasse-rescue basics and a fit pace."},{id:"open_mexican",members:[5],routeId:"lcc_mexican_crack",organizer:5,have:1,spots:2,date:"",pace:"Casual",note:"Easygoing crag day on Mexican Crack and nearby lines in Little Cottonwood — all levels welcome, flexible on the date."},{id:"open_optimist",members:[5],routeId:"lcc_hellgate_optimist",organizer:5,have:1,spots:2,date:"2026-07-05",pace:"Casual",note:"Clipping bolts on The Optimist and nearby Hellgate sport lines — friendly session, projecting welcome, two spots open."},{id:"open_copperhead",members:[4,1],routeId:"lcc_copperhead",organizer:4,have:2,spots:1,date:"2026-06-27",pace:"Steady",note:"Bouldering meetup on Copperhead and the surrounding problems — pads and spotters, room for one more strong V-grade climber."}]:[];

/* WHERE A NOTIFICATION GOES, once. NotifPanel derived this TWICE -- an if/else chain for the
   CLICK and a separate `tappable` boolean for the AFFORDANCE -- and the two disagreed: the boolean
   listed climberId/tab/route/group and omitted `recap` and `goto`. So a recap notification
   NAVIGATED on tap while rendering no chevron and `cursor:"default"`, i.e. a row that works and
   signposts itself as inert. Visible on the CI demo capture, where "Did your crew make Schoolroom
   on May 24? Mark who showed" is the ONE activity row with no arrow after it.
   Home has a THIRD chain for the same question. It is safe only because it ends in a fallback that
   opens this panel, and that fallback is why every row there is legitimately tappable -- not
   because its list of kinds is complete. Left alone deliberately; it navigates the app directly
   rather than delegating, so it shares the DESTINATION question and not the acting on it.
   The profile branch keeps the field NAMED climberId so the CLIMBERS.find below stays visible to
   check:crew-member-readers, which only treats a lookup as a member-id lookup if the call text
   says `climberId`. */
function notifTarget(n){
  if(!n)return null;
  if(n.writeup||n.crewlog||n.crew!=null||n.logfocus||n.fix||n.myreport||n.myvouches||n.vouchfix||n.belay||n.objreport||n.tripReply)return {kind:"go",to:n};
  if(n.group)return {kind:"go",to:{group:n.group}};
  /* A notice to an ADMIN that a safety report or appeal is waiting (0551): it opens that section of the Review desk (review.html). */
  if(n.desk)return {kind:"go",to:{desk:n.desk}};
  if(n.recap)return {kind:"go",to:{recap:n.recap}};
  if(n.goto)return {kind:"go",to:{tab:"crew",view:n.goto}};
  if(n.area)return {kind:"go",to:{area:n.area}};
  if(n.route)return {kind:"go",to:{route:n.route}};
  if(n.climberId!=null)return {kind:"profile",climberId:n.climberId};
  if(n.tab)return {kind:"go",to:{tab:n.tab,lbtab:n.lbtab}};
  return null;
}






/* The curated lists and each one's progress, built from the logs handed in. ONE builder for every surface that
   shows a list -- Logbook > Challenges, another climber's profile, and the lists a climber tracks on Home -- so a
   count on Home cannot disagree with the same list in the Logbook. Every list counts every log; tracking a list
   only decides whether Home shows it. */
function useCuratedLists(logs,routeById){
  const listedQ=useRoutesWithLists();const SEED_OK=seedRoutesOn();
  /* CLASSICS OF YOUR STATE (0390): the routes tagged state_classics under the climber's home state -- one state, so a
     guest the browser's time zone places in several gets none. On the seed path the card keeps the seed's classics. */
  const homePaths=useMyHomeStatePaths();const homePath=homePaths.length===1?homePaths[0]:null;const statesQ=useStates();
  const homeName=((statesQ.data||[]).find(s=>s.path===homePath)||{}).name||null;const stateClassicsQ=useStateClassics(homePath);
  const done=Array.from(new Set(logs.map(l=>l.routeId))).filter(id=>routeCompleted(id,logs));const got=id=>done.includes(id);
  const uniq=done.map(id=>routeById?routeById(id):ROUTES.find(r=>r.id===id)).filter(Boolean);
  const sumD=["mountaineering","alpine","scrambling"];const winD=["ice","mixed"];
  const isSum=r=>sumD.includes(r.discipline);const isWin=r=>winD.includes(r.discipline);
  const discsSent=Array.from(new Set(uniq.map(r=>catOf(r))));const allDiscs=Array.from(new Set(ROUTES.map(r=>catOf(r))));
  /* Membership is resolved through lib/lists.js, not by === on the key. The catalog spells these
     lists differently from the challenge keys — the Fifty Classics routes are tagged
     "fifty_classics" while this asks for "fifty", and the Bulger peaks carry whole sentences
     ("Washington Bulger List (100 highest peaks in Washington)") in eleven different wordings.
     An exact-match lookup found none of them, so those challenges rendered 0 of N with the data
     sitting right there in the column. */
  /* Members come from the CATALOG, not from `uniq` — which is the climber's own completed
     logs. Building the list out of your ticks meant the Fifty Classics card could only ever
     show routes you had already climbed: it could not answer "which of the fifty have I not
     done?", which is the one question a tick-list exists for, and the card was hidden
     entirely until you had done one. Your logs are still unioned in, so a route you have
     climbed still counts even if the catalog has not tagged it yet. */
  const listedRoutes=(listedQ&&listedQ.data)||[];
  const inList=k=>{const seedR=SEED_OK?ROUTES.filter(r=>routeInList(r,k)):[];
    const pool=listedRoutes.concat(uniq.filter(r=>!listedRoutes.some(x=>x.id===r.id)));
    const dbR=pool.filter(r=>routeInList(r,k)&&!seedR.some(s=>s.id===r.id));return seedR.concat(dbR);};
  /* A PEAK list is ticked by standing on the summit, so its objectives are PEAKS and any route
     on one counts. Resolving it through `lists` instead would have to pick a single route per
     peak, and then Rainier — 20 lines in this catalog — would only tick via whichever one was
     tagged. The roster lives in lib/lists.js as area ids; see the note there.
     A route that can be ticked Summit (alpine, mountaineering, scrambling, ice, mixed) counts only
     when the log says the climber TOPPED OUT: a Lead or Follow on Liberty Ridge does not say they
     stood on Rainier, the same rule the alpine-summit badges use (summitedLog). A crag climb on a
     list peak -- a desert tower, a face route on Half Dome -- has no Summit tick and counts when sent. */
  const topped=(l,r)=>!!l&&!!r&&(tickTypesFor(r).indexOf("Summit")>=0?summitedLog(l):routeCompleted(l.routeId,[l]));
  const summitRoutes=uniq.filter(r=>logs.some(l=>l&&l.routeId===r.id&&topped(l,r)));
  /* Each peak carries the number its LIST gives it (lib/lists.js listNumber), and a numbered list is drawn in that order: the SPS roster is stored by catalog id, not by the list's region.peak codes. */
  const peakObjectives=k=>{const roster=listPeaks(k);if(!roster)return null;
    const rows=roster.map(p=>({id:p.id,name:p.name,ft:p.ft,mountainId:p.id,also:p.also,_peak:true,_n:p.n||null}));
    return rows.some(r=>r._n)?rows.slice().sort((a,b)=>listNumberKey(a._n)-listNumberKey(b._n)):rows;};
  const peakDone=p=>peakClimbed(p,summitRoutes);
  const classicRoutes=SEED_OK?ROUTES.filter(r=>r.classic).concat(uniq.filter(r=>r.classic&&!ROUTES.some(s=>s.id===r.id))):((stateClassicsQ.data)||[]);const cDone=classicRoutes.filter(r=>got(r.id)).length;
  // These four build their objectives from the seed ROUTES demo set rather than from the
  // catalog or the climber's own logs, so on a real account they present 14 sample climbs
  // as tick-list objectives — and each also claimed scope:"Your region" while listing
  // Utah/Washington/Yosemite climbs to everyone. They render only while nobody is signed
  // in: DEMO_FILLERS alone was not the boundary, because it is on for every account until
  // launch and the sign-in reset never empties ROUTES. `quiver` is deliberately NOT here:
  // it reads the climber's own logged disciplines, and ROUTES gives it only the NAMES of
  // the disciplines, not climbs.
  const SEED_ONLY_CARDS=new Set(["summits","winter","crag_lcc"]);
  /** @type {import("./src/components/Challenges.tsx").ChallengeList[]} — contextual typing keeps `quiver:true` a literal, so Challenges.tsx can tell the roster lists from the quiver one. */
  const lists=[
    {key:"classics",icon:"award",label:SEED_OK||!homeName?"Regional Classics":"Classics of "+homeName,col:C.amber,scope:SEED_OK?"Your region":"State",blurb:SEED_OK||!homeName?undefined:"The best-loved climbs in "+homeName+", every discipline",routes:classicRoutes},
    {key:"quiver",icon:"target",label:"Discipline Quiver",col:C.blue,scope:"Your region",quiver:true},
    {key:"summits",icon:"mountain",label:"Peaks & Summits",col:C.green,scope:"Your region",routes:ROUTES.filter(isSum).concat(uniq.filter(r=>isSum(r)&&!ROUTES.some(s=>s.id===r.id)))},
    {key:"winter",icon:"snowflake",label:"Winter Season",col:C.teal,scope:"Your region",routes:ROUTES.filter(isWin).concat(uniq.filter(r=>isWin(r)&&!ROUTES.some(s=>s.id===r.id)))},{key:"crag_lcc",icon:"flag",label:"Little Cottonwood — full tick",col:C.teal,scope:"Your region",routes:ROUTES.filter(r=>r.id.indexOf("lcc_")===0)},
    {key:"bulgers",icon:"mountain",label:"The Bulgers",col:C.teal,scope:"State",total:100,blurb:"Washington’s 100 highest peaks",routes:peakObjectives("bulgers")||inList("bulgers"),doneBy:peakDone},
    {key:"co14",icon:"mountain",label:"Colorado 14ers",col:C.red,scope:"State",total:52,blurb:"Colorado peaks over 14,000 ft",routes:peakObjectives("co14")||inList("co14"),doneBy:peakDone},
    {key:"co_cent",icon:"mountain",label:"Colorado Centennials",col:C.teal,scope:"State",total:99,blurb:"Colorado's 100 highest ranked peaks",routes:peakObjectives("co_cent")||inList("co_cent"),doneBy:peakDone},
    {key:"sps",icon:"mountain",label:"Sierra Peaks Section",col:C.blue,scope:"Regional",total:247,blurb:"247 peaks of California's Sierra Nevada",routes:peakObjectives("sps")||inList("sps"),doneBy:peakDone},
    {key:"adk46",icon:"mountain",label:"Adirondack 46",col:C.green,scope:"State",total:46,blurb:"The 46 High Peaks of New York",routes:peakObjectives("adk46")||inList("adk46"),doneBy:peakDone},
    {key:"id12",icon:"mountain",label:"Idaho 12ers",col:C.blue,scope:"State",total:9,blurb:"The nine peaks over 12,000 feet in Idaho",routes:peakObjectives("id12")||inList("id12"),doneBy:peakDone},
    {key:"ne4k",icon:"mountain",label:"New England 4000-Footers",col:C.orange,scope:"Regional",total:67,blurb:"The 67 peaks of 4,000 feet or more in New Hampshire, Maine and Vermont",routes:peakObjectives("ne4k")||inList("ne4k"),doneBy:peakDone},
    {key:"cascade",icon:"mountain",label:"Cascade Volcanoes",col:C.red,scope:"Regional",total:18,blurb:"Major Cascade Range volcanoes",routes:peakObjectives("cascade")||inList("cascade"),doneBy:peakDone},
    
    
    {key:"ca14",icon:"mountain",label:"California 14ers",col:C.amber,scope:"State",total:12,blurb:"California peaks over 14,000 ft",routes:peakObjectives("ca14")||inList("ca14"),doneBy:peakDone},
    
    {key:"fifty",icon:"award",label:"Fifty Classic Climbs",col:C.amber,scope:"National",total:49,blurb:"Fifty classic North American climbs",routes:inList("fifty")},
    
    {key:"desert",icon:"mountain",label:"Desert Towers",col:C.orange,scope:"Regional",total:27,blurb:"Moab & Castle Valley towers",routes:peakObjectives("desert")||inList("desert"),doneBy:peakDone}
  ].filter(function(L){return SEED_OK||(!SEED_ONLY_CARDS.has(L.key)&&(L.key!=="classics"||L.routes.length>0));});
  /* The FIFTY CLASSICS in the book's order and the book's words. Built from the tagged catalog rows, the list read
     "West Ridge" four times and "East Ridge" four times with no peak, printed "null" where a grade was missing, and
     sorted by a seed-only drive time. Each roster entry names its catalog row (lib/lists.js), so a row now reads
     "Liberty Ridge" over "Mount Rainier · Washington", numbered as Steck & Roper number it. */
  const fiftyRoutes=()=>{const pool=listedRoutes.concat(uniq);return FIFTY_CLASSICS.filter(e=>e.id&&!e.closed).map(e=>{const row=pool.find(r=>r.id===e.id);return Object.assign({},row||{discipline:null,grade:null},{id:e.id,name:e.route,_sub:e.peak+" · "+e.region,_n:e.n,_noOpen:!row});});};
  const fiftyL=lists.find(L=>L.key==="fifty");if(fiftyL)fiftyL.routes=fiftyRoutes();
  /* d of t for one list, the same arithmetic the Logbook card draws. A peak list supplies its own test: `got(id)` matches a LOGGED ROUTE id, and a peak objective carries an AREA id, so the default would count zero forever. */
  const listProgress=L=>{const d=L.quiver?discsSent.length:L.routes.filter(L.doneBy||(r=>got(r.id))).length;const t=L.total||(L.quiver?allDiscs.length:L.routes.length);return {d:d,t:t,pct:t?Math.round(d/t*100):0,cpl:!!(t&&d>=t)};};
  return {lists,got,uniq,isSum,isWin,discsSent,allDiscs,inList,peakObjectives,peakDone,topped,cDone,listProgress};
}

/* BADGES: one builder for every surface that shows them -- Logbook › Challenges, the trophy case on a profile, and App's
   "Badge earned" moment. All are DERIVED from the logs handed in, like the challenges themselves. The owner's bar
   (2026-10-22): a badge marks something REAL accomplished, never a first step -- so crag sends start at 50, alpine climbs
   at 10 and count only a logged SUMMIT, and a curated list earns one badge, for finishing it. A badge with `tgt` is a
   threshold (`cur` of `tgt`); `fam` groups the tiers of one count, so a profile shows the highest tier alone. `on` is the
   date of the log that crossed the line (null when that log carries no date): Strava's trophy case is ordered by it. */

const _logDay=l=>l&&l.date?String(l.date).slice(0,10):null;
/* The tgt-th earliest of a set of dates; null when fewer than tgt of them are known. */
const _nthDate=(ds,tgt)=>{const s=ds.filter(Boolean).sort();return s.length>=tgt?s[tgt-1]:null;};
/* Months logged running: the longest run, and the day the first run to reach `tgt` reached it. */
function monthRuns(logs){var ms={};(logs||[]).forEach(function(l){var d=_logDay(l);if(!d||!/^\d{4}-\d{2}/.test(d))return;var n=parseInt(d.slice(0,4),10)*12+parseInt(d.slice(5,7),10)-1;if(!ms[n]||d<ms[n])ms[n]=d;});var starts=Object.keys(ms).map(Number).filter(function(n){return !ms[n-1];}).sort(function(a,b){return a-b;});var runs=starts.map(function(n){var len=0;while(ms[n+len])len++;return {n:n,len:len};});return {best:runs.reduce(function(a,r){return Math.max(a,r.len);},0),on:function(tgt){var r=runs.find(function(x){return x.len>=tgt;});return r?ms[r.n+tgt-1]:null;}};}
/* Logs in one calendar year: the most in any year, and the day the first year to reach `tgt` reached it. */
function yearCounts(logs){var y={};(logs||[]).forEach(function(l){var d=_logDay(l);if(d)(y[d.slice(0,4)]=y[d.slice(0,4)]||[]).push(d);});var ks=Object.keys(y).sort();return {best:ks.reduce(function(a,k){return Math.max(a,y[k].length);},0),on:function(tgt){var k=ks.find(function(x){return y[x].length>=tgt;});return k?_nthDate(y[k],tgt):null;}};}
const CRAG_SEND_CATS={sport:1,trad:1,toprope:1,"top-rope":1,bouldering:1,aid:1},SUMMIT_CATS={alpine:1,mountaineering:1,scrambling:1},ICE_CATS={ice:1,mixed:1};
function useBadges(logs,routeById){
  const {lists,allDiscs,listProgress,topped}=useCuratedLists(logs,routeById);
  const rOf=id=>routeById?routeById(id):ROUTES.find(r=>r.id===id);
  /* The earliest dated log per key among the logs that pass; a key whose passing logs carry no date maps to null. */
  const firstBy=(pass,keyOf)=>{const m={};logs.forEach(l=>{if(!l)return;const r=rOf(l.routeId);if(!pass(l,r))return;const k=keyOf(l,r);if(k==null)return;const d=_logDay(l);if(!(k in m)||(d&&(!m[k]||d<m[k])))m[k]=d;});return m;};
  const done=l=>routeCompleted(l.routeId,[l]);
  const crag=firstBy((l,r)=>!!r&&done(l)&&!!CRAG_SEND_CATS[catOf(r)],l=>l.routeId);
  /* Alpine, mountaineering and scrambling count only when the climber logged the SUMMIT (owner, 2026-10-22): an alpine route also takes Lead or Follow, which does not say they topped out. */
  const summit=firstBy((l,r)=>!!r&&summitedLog(l)&&!!SUMMIT_CATS[catOf(r)],l=>l.routeId);
  const ice=firstBy((l,r)=>!!r&&done(l)&&!!ICE_CATS[catOf(r)],l=>l.routeId);
  const onsight=firstBy(l=>l.tickType==="Onsight"||l.tickType==="Flash",l=>l.routeId);
  const discs=firstBy((l,r)=>!!r&&done(l),(l,r)=>catOf(r));
  const months=monthRuns(logs),years=yearCounts(logs);
  const pitches=pitchesClimbed(logs,routeById);
  /* The earliest dated log per key, keys from challengeKeys: the same counting the Challenges rows use. */
  const firstKey=pick=>{const m={};logs.forEach(l=>{if(!l)return;const k=challengeKeys(l,rOf(l.routeId));if(!k)return;const d=_logDay(l);(pick(k)||[]).forEach(key=>{if(key==null)return;if(!(key in m)||(d&&(!m[key]||d<m[key])))m[key]=d;});});return m;};
  const pitchOn=tgt=>{let a=0;for(const l of logs.filter(_logDay).slice().sort((x,y)=>_logDay(x).localeCompare(_logDay(y)))){a+=pitchesClimbed([l],routeById);if(a>=tgt)return _logDay(l);}return null;};
  const vals=m=>Object.keys(m).map(k=>m[k]);
  const T=(key,fam,icon,label,desc,cur,tgt,on)=>({key,fam,icon,label,desc,cur,tgt,got:cur>=tgt,on:cur>=tgt?on(tgt):null});
  const ladder=(fam,icon,m,steps,label,desc)=>steps.map(t=>T(fam+t,fam,icon,label(t),desc(t),Object.keys(m).length,t,x=>_nthDate(vals(m),x)));
  const badges=[
    ...ladder("crag","award",crag,[50,100,250,500],t=>t+" crag sends",t=>"Send "+t+" different sport, trad, top-rope or boulder climbs"),
    ...ladder("summit","mountain",summit,[10,25,50,100],t=>t+" alpine summits",t=>"Summit "+t+" different alpine, mountaineering or scrambling routes"),
    ...ladder("ice","snowflake",ice,[10,25,50],t=>t+" ice & mixed",t=>"Climb "+t+" different ice or mixed routes"),
    ...[100,500,1000].map(t=>T("pitch"+t,"pitch","link",(t===1000?"1,000":t)+" pitches","Climb "+(t===1000?"1,000":t)+" pitches",pitches,t,pitchOn)),
    /* Lifetime ladders on the same per-log counts as this year's Challenges (challengeKeys), owner 2026-11-23. */
    ...ladder("boulder","target",firstKey(k=>k.fam==="bouldering"?[k.route]:[]),[50,100,250,500],t=>t+" boulders",t=>"Send "+t+" different boulder problems"),
    ...ladder("sport","award",firstKey(k=>k.fam==="sport"?[k.route]:[]),[50,100,250],t=>t+" sport routes",t=>"Send "+t+" different sport routes"),
    ...ladder("trad","award",firstKey(k=>k.fam==="trad"?[k.route]:[]),[25,50,100],t=>t+" trad routes",t=>"Send "+t+" different trad routes"),
    ...ladder("multi","flag",firstKey(k=>[k.multi]),[10,25,50],t=>t+" multipitch",t=>"Climb "+t+" different multipitch routes"),
    ...ladder("routes","log",firstKey(k=>[k.route]),[100,250,500],t=>t+" climbs",t=>"Send "+t+" different climbs, any discipline"),
    ...ladder("days","calendar",firstKey(k=>[k.day]),[100,250,500],t=>t+" days out",t=>"Climb on "+t+" different days"),
    ...ladder("areas","pin",firstKey(k=>[k.area]),[25,50,100],t=>t+" areas",t=>"Climb at "+t+" different crags or areas"),
    ...ladder("states","map",firstKey(k=>[k.state]),[5,10,25],t=>t+" states",t=>"Climb in "+t+" states or provinces"),
    ...ladder("partners","partners",firstKey(k=>k.partners),[10,25,50],t=>t+" partners",t=>"Climb with "+t+" different partners"),
    ...[6,12,24].map(t=>T("streak"+t,"streak","fire",t===12?"Year-round":t===24?"Two years running":t+"-month streak","Log a climb every month for "+t+" months running",months.best,t,months.on)),
    ...[50,100].map(t=>T("year"+t,"year","doc",t+" in a year","Log "+t+" climbs in one calendar year",years.best,t,years.on)),
    T("onsight10","onsight","award","Onsight ace","Onsight or flash 10 different climbs",Object.keys(onsight).length,10,x=>_nthDate(vals(onsight),x)),
    T("allround5","allround","explore","All-rounder","Send in 5 different disciplines",Object.keys(discs).length,5,x=>_nthDate(vals(discs),x))
  ];
  /* A list's finisher badge is dated by the LAST of its objectives to be ticked: the latest of each objective's first completion. */
  const listOn=L=>{const ds=L.quiver?allDiscs.map(dc=>discs[dc]):L.routes.map(o=>{const m=firstBy((l,r)=>!!r&&(L.doneBy?topped(l,r)&&peakClimbed(o,[r]):done(l)&&l.routeId===o.id),()=>"x");return "x" in m?m.x:null;});return ds.length&&ds.every(Boolean)?ds.slice().sort()[ds.length-1]:null;};
  lists.forEach(L=>{const p=listProgress(L);if(!p.t)return;
    badges.push({key:"done_"+L.key,fam:"list_"+L.key,list:true,icon:L.icon||"target",col:L.col,label:L.label+" finisher",desc:"Climb every one of "+L.label+" — all "+p.t,cur:p.d,tgt:p.t,got:p.cpl,on:p.cpl?listOn(L):null,started:p.d>0});});
  return badges;
}
/* A profile's trophy case: earned badges only, the highest tier of each count, newest first (an undated one last). */
function trophies(badges){const top={};badges.forEach((b,i)=>{if(!b.got)return;const f=b.fam||b.key;if(!top[f]||top[f].i<i)top[f]={b,i};});return Object.keys(top).map(f=>top[f]).sort((a,b)=>((b.b.on?1:0)-(a.b.on?1:0))||String(b.b.on||"").localeCompare(String(a.b.on||""))||(b.i-a.i)).map(x=>x.b);}
/* App's "Badge earned" moment. It watches YOUR badges and reports the ones a log just earned: `at` is stamped by the log
   form's save, and only a badge that appears within a few seconds of it counts -- a sign-in's hydration, or the curated
   lists landing, earns nothing new to celebrate. A list badge can land a render late (the route a log names may still be
   loading), hence a window rather than the one render. Each badge celebrates once. */
function BadgeWatcher({at,logs,routeById,onEarn}){
  const badges=useBadges(logs,routeById);
  const earnedKey=badges.filter(b=>b.got).map(b=>b.key).join("|");
  const prev=useRef(null);const told=useRef({});
  useEffect(()=>{const now=earnedKey?earnedKey.split("|"):[];
    if(prev.current&&at&&Date.now()-at<6000){const fresh=badges.filter(b=>b.got&&prev.current.indexOf(b.key)<0&&!told.current[b.key]);fresh.forEach(b=>{told.current[b.key]=1;});if(fresh.length)onEarn(trophies(fresh));}
    prev.current=now;},[earnedKey,at]);// eslint-disable-line react-hooks/exhaustive-deps -- badges and onEarn are rebuilt every render; earnedKey is what changes when a badge is earned
  return null;
}



function haptic(p){try{if(navigator.vibrate)navigator.vibrate(p||10);}catch(e){}}
function RouteFinder({scope,onOpen,onBack}){
  const DEF={sort:"popular",types:[],gMin:null,gMax:null,minPitches:0,groupArea:false,length:"any",classicsOnly:false};
  const [q,setQ]=useState("");const [af,setAf]=useState(function(){return scope&&new Set(ROUTES.filter(function(r){return inArea(r.mountainId,scope.id);}).map(function(r){return r.mountainId;})).size>1?Object.assign({},DEF,{groupArea:true}):DEF;});const [df,setDf]=useState(DEF);const [sheet,setSheet]=useState(false);
  const cragNm=r=>{const m=MOUNTAINS.find(x=>x.id===r.mountainId);return m?m.name:"";};
  const popOf=r=>(r.activity||[]).length;
  const diffOf=r=>{const gl=ADDR_GRADES[catOf(r)]||ADDR_YDS;const i=gl.indexOf(r.grade);return i<0?-1:i/gl.length;};
  const NONPITCHED=["bouldering","mountaineering","scrambling"];
  const typeMatch=(r,types)=>{if(!types.length)return true;return types.some(ty=>ty==="trad"?protOf(r)==="trad":ty==="sport"?protOf(r)==="sport":ty==="toprope"?r.discipline==="toprope":ty==="bouldering"?r.discipline==="bouldering":ty==="ice"?r.discipline==="ice":ty==="mixed"?r.discipline==="mixed":ty==="aid"?/[CA]\d/.test(r.grade||""):ty==="alpine"?r.discipline==="alpine":ty==="mountaineering"?r.discipline==="mountaineering":ty==="scrambling"?r.discipline==="scrambling":false);};
  /* The first two buckets used to meet at 200 ft, so "< 200 ft" and "200-600 ft" disagreed
     about a route of exactly 200. The split is now 200-or-less and 201-and-up, which is
     where a climber would put it and leaves no length in neither bucket. */
  const lenMatch=function(r,len){if(!len||len==="any")return true;var ft=r.routeFt||0;return len==="u200"?ft<=200:len==="200"?(ft>=201&&ft<600):len==="600"?(ft>=600&&ft<1500):len==="1500"?(ft>=1500):true;};const passF=(r,f)=>{const gl=f.types.length===1?(ADDR_GRADES[f.types[0]]||null):null;const gOK=(!gl||(f.gMin==null&&f.gMax==null))?true:(()=>{const gi=gl.indexOf(r.grade);if(gi<0)return true;const lo=f.gMin!=null?gl.indexOf(f.gMin):0,hi=f.gMax!=null?gl.indexOf(f.gMax):gl.length-1;return gi>=lo&&gi<=hi;})();return (!scope||inArea(r.mountainId,scope.id))&&(!q||fuzzyMatchAny(q,r.name,areaPathNames(r.mountainId)))&&typeMatch(r,f.types)&&lenMatch(r,f.length)&&gOK&&(!f.classicsOnly||r.classic===true||routeInList(r,"fifty"))&&(f.minPitches<=0||(r.pitches||1)>=f.minPitches);};const countFor=f=>ROUTES.filter(r=>passF(r,f)).length;let list=ROUTES.filter(r=>passF(r,af));
  if(af.sort==="popular")list.sort((a,b)=>popOf(b)-popOf(a));else if(af.sort==="hard")list.sort((a,b)=>diffOf(b)-diffOf(a));else if(af.sort==="easy")list.sort((a,b)=>diffOf(a)-diffOf(b));else if(af.sort==="az")list.sort((a,b)=>(a.name||"").localeCompare(b.name||""));else if(af.sort==="za")list.sort((a,b)=>(b.name||"").localeCompare(a.name||""));
  const nF=(af.classicsOnly?1:0)+(af.types.length?1:0)+((af.gMin||af.gMax)?1:0)+(af.minPitches?1:0)+(af.groupArea?1:0)+(af.length&&af.length!=="any"?1:0); const afChips=[]; af.types.forEach(ty=>afChips.push({k:"t"+ty,label:({trad:"Trad",sport:"Sport",toprope:DL.toprope,bouldering:"Bouldering",aid:"Aid",ice:"Ice",mixed:"Mixed",alpine:"Alpine",mountaineering:"Mountaineering",scrambling:"Scrambling"}[ty]||ty),clear:()=>setAf(a=>({...a,types:a.types.filter(x=>x!==ty),gMin:null,gMax:null}))})); if(af.gMin||af.gMax)afChips.push({k:"g",label:(af.gMin||"any")+" → "+(af.gMax||"any"),clear:()=>setAf(a=>({...a,gMin:null,gMax:null}))}); if(af.minPitches)afChips.push({k:"p",label:af.minPitches+"+ pitches",clear:()=>setAf(a=>({...a,minPitches:0}))}); if(af.classicsOnly)afChips.push({k:"cl",label:"Classics only",clear:()=>setAf(a=>({...a,classicsOnly:false}))}); if(af.length&&af.length!=="any")afChips.push({k:"len",label:routeLengthLabel(af.length),clear:()=>setAf(a=>({...a,length:"any"}))}); if(af.groupArea)afChips.push({k:"ga",label:"Grouped by area",clear:()=>setAf(a=>({...a,groupArea:false}))});
  const row=r=><div key={r.id} {...clickable(()=>onOpen(r))} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 12px",marginBottom:8,background:C.card,border:"1px solid "+C.border,borderRadius:12,cursor:"pointer"}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{r.name}{r.classic?<span style={{marginLeft:6,fontSize:10,color:C.amber}}>{"★"}</span>:null}</div><div style={{fontSize:11,color:C.textMuted,display:"flex",alignItems:"center",gap:4}}>{avgStars(r)?<span style={{color:C.amber,fontWeight:700,flexShrink:0}}>{"★".repeat(avgStars(r))}</span>:null}<span style={{overflowWrap:"anywhere"}}>{[protOf(r)?protOf(r)[0].toUpperCase()+protOf(r).slice(1):null,cragNm(r),r.pitches>1?r.pitches+"p":null].filter(Boolean).join(" · ")}</span></div></div><span style={{fontSize:12,color:C.textMuted,flexShrink:0,fontWeight:700}}>{r.grade}</span></div>;
  let body;
  if(af.groupArea){const groups={};list.forEach(r=>{const k=cragNm(r)||"Other";(groups[k]=groups[k]||[]).push(r);});body=Object.keys(groups).sort().map(k=><div key={k}><div style={{fontSize:13,fontWeight:800,color:C.text,textTransform:"uppercase",letterSpacing:0.4,margin:"20px 2px 7px",...knotHead(C.brand)}}>{k+" · "+groups[k].length}</div>{groups[k].map(row)}</div>);}
  else body=list.length?list.map(row):<EmptyState C={C} icon="search">{"No routes match these filters."}</EmptyState>;
  const chip=(label,on,fn)=><button key={label} onClick={fn} style={{padding:"8px 12px",borderRadius:20,border:"1px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textSub,fontSize:12.5,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{label}</button>;
  const lab=s=><div style={{fontSize:13,fontWeight:800,color:C.text,textTransform:"uppercase",letterSpacing:0.4,margin:"20px 0 8px",...knotHead(C.brand)}}>{s}</div>;
  const dGradeList=df.types.length===1?(ADDR_GRADES[df.types[0]]||null):null;
  const selStyle={padding:"9px 11px",borderRadius:9,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:13,cursor:"pointer",WebkitAppearance:"none",appearance:"none",flex:1,minWidth:0};
  return <div><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><button title="Back" aria-label="Back" onClick={onBack} style={POP_BACK}>{"←"}</button><span style={{color:C.text,fontSize:17,fontWeight:700,...knotHead(C.brand)}}>{"Route finder"+(scope?" · "+scope.name:"")}</span></div>
  <input aria-label="Search routes" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search routes…" style={{width:"100%",padding:"12px 13px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,boxSizing:"border-box",outline:"none",marginBottom:8}}/><button onClick={()=>{setDf(af);setSheet(true);}} style={{width:"100%",minHeight:44,padding:"9px",borderRadius:8,border:"1px solid "+(nF?C.blue:C.border),background:nF?C.blueBg:C.surface,color:nF?C.onSolid:C.text,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:10}}>{"Filters"+(nF?" ("+nF+")":"")}</button>
  {afChips.length?<div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:9}}>{afChips.map(c=><button key={c.k} onClick={c.clear} aria-label={"Remove filter: "+c.label} style={{display:"inline-flex",alignItems:"center",gap:4,padding:"8px 12px 8px 12px",borderRadius:16,border:"1px solid "+C.blueDim,background:C.blueBg,color:C.onSolid,fontSize:12,fontWeight:700,cursor:"pointer"}}>{c.label}<span aria-hidden="true" style={POP_CHIP_X}>{"✕"}</span></button>)}<button onClick={()=>setAf(DEF)} style={{padding:"5px 8px",background:"none",border:"none",color:C.textMuted,fontSize:12,fontWeight:700,cursor:"pointer",textDecoration:"underline"}}>{"Clear all"}</button></div>:null}<div style={{fontSize:11.5,color:C.textMuted,marginBottom:8,padding:"0 2px"}}>{list.length+" route"+(list.length!==1?"s":"")+" · sorted by "+({popular:"popularity",hard:"hardest",easy:"easiest",az:"A→Z",za:"Z→A"}[af.sort])}</div>
  {body}
  {sheet?createPortal(<div onClick={()=>setSheet(false)} role="dialog" aria-modal="true" aria-label="Filter routes" style={{position:"fixed",inset:0,background:C.scrim,zIndex:300,display:"flex",alignItems:"flex-end",justifyContent:"center"}}><div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,borderRadius:"16px 16px 0 0",maxHeight:"88vh",display:"flex",flexDirection:"column",border:"1px solid "+C.borderHi,borderBottom:"none",boxShadow:"0 -12px 40px rgba(0,0,0,0.55)"}}>
    <div style={{position:"sticky",top:0,zIndex:2,background:C.bg,borderRadius:"16px 16px 0 0",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 16px 12px",borderBottom:"1px solid "+C.border,flexShrink:0}}><div style={{fontSize:16,fontWeight:700}}>{"Filter routes"}</div><button onClick={()=>setSheet(false)} aria-label="Close" style={POP_CLOSE}>{"✕"}</button></div>
    {/* flex:1 + minHeight:0 are what make this pane scroll. Without them it is a flex child
        with the default min-height:auto, so it cannot shrink below its content: the sheet
        grew past its own 88vh cap and, being bottom-aligned in a fixed inset-0 layer, pushed
        its own header — the title and the × — off the top of the screen. That is the
        "Filters is cut off at the top" report, and the same thing made the sheet feel stuck,
        since nothing inside it was scrollable. overscrollBehavior stops a drag that runs out
        of sheet from scrolling the page behind it. */}
    <div style={{padding:"16px 16px 18px",overflowY:"auto",flex:"1 1 auto",minHeight:0,overscrollBehavior:"contain",WebkitOverflowScrolling:"touch"}}>
    {/* Classics are the lines people actually plan trips around, and there was no way to ask
        for them. Matches routes flagged classic plus anything on the Fifty Classics list —
        routeInList reads through the tag spellings the catalog actually uses. */}
    {lab("Classics")}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{chip("★ Classics only",df.classicsOnly,()=>setDf(d=>({...d,classicsOnly:!d.classicsOnly})))}</div>
    {lab("Sort by")}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{[["popular","Popularity"],["hard","↑ Hardest"],["easy","↓ Easiest"],["az","A→Z"],["za","Z→A"]].map(o=>chip(o[1],df.sort===o[0],()=>setDf(d=>({...d,sort:o[0]}))))}</div>
    {lab("Type")}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{[["trad","Trad"],["sport","Sport"],["toprope",DL.toprope],["bouldering","Bouldering"],["alpine","Alpine"],["mountaineering","Mountaineering"],["scrambling","Scrambling"],["aid","Aid"],["ice","Ice"],["mixed","Mixed"]].map(o=>chip(o[1],df.types.indexOf(o[0])>=0,()=>setDf(d=>({...d,types:d.types.indexOf(o[0])>=0?d.types.filter(x=>x!==o[0]):[...d.types,o[0]],gMin:null,gMax:null,minPitches:0,length:"any"}))))}</div>
    {dGradeList?(<div>{lab(df.types[0]==="bouldering"?"Difficulty range (V-scale)":(df.types[0]==="alpine"||df.types[0]==="mountaineering")?"Grade & commitment range":df.types[0]==="scrambling"?"Class range":df.types[0]==="ice"?"Ice grade range":df.types[0]==="mixed"?"Mixed grade range":df.types[0]==="aid"?"Aid grade range":"Grade range")}<div style={{display:"flex",alignItems:"center",gap:8}}><select aria-label="Minimum grade" value={df.gMin||""} onChange={e=>setDf(d=>({...d,gMin:e.target.value||null}))} style={selStyle}><option value="">{"From"}</option>{dGradeList.map(g=><option key={g} value={g}>{g}</option>)}</select><span style={{color:C.textMuted}}>{<Lbl s={"→"}/>}</span><select aria-label="Maximum grade" value={df.gMax||""} onChange={e=>setDf(d=>({...d,gMax:e.target.value||null}))} style={selStyle}><option value="">{"To"}</option>{dGradeList.map(g=><option key={g} value={g}>{g}</option>)}</select></div></div>):(df.types.length>1?<div style={{fontSize:11.5,color:C.textMuted,marginTop:10}}>{"Pick one type to filter by grade range."}</div>:null)}
    {(df.types.length===0||df.types.some(t=>NONPITCHED.indexOf(t)<0))?<>{lab("Pitches")}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{[[0,"Any"],[1,"1+ (single)"],[2,"2+ (multi-pitch)"],[3,"3+"],[4,"4+"],[5,"5+"],[6,"6+"],[8,"8+"],[10,"10+"],[15,"15+"]].map(o=>chip(o[1],df.minPitches===o[0],()=>setDf(d=>({...d,minPitches:o[0]}))))}</div> {lab("Length")}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{ROUTE_LENGTHS.map(b=>[b[0],routeLengthLabel(b[0])]).map(o=>chip(o[1],df.length===o[0],()=>setDf(d=>({...d,length:o[0]}))))}</div></>:null}
    <div {...clickable(()=>setDf(d=>({...d,groupArea:!d.groupArea})))} style={{display:"flex",alignItems:"center",gap:12,marginTop:16,cursor:"pointer"}}><span style={{width:22,height:22,borderRadius:8,border:"1.5px solid "+(df.groupArea?C.blue:C.border),background:df.groupArea?C.actionSolid:"transparent",color:C.onSolid,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,flexShrink:0}}>{df.groupArea?"✓":""}</span><span style={{fontSize:13.5,fontWeight:600}}>{"Group results by area"}</span></div>
    <div style={{display:"flex",gap:8,marginTop:20}}><button onClick={()=>setDf(DEF)} style={{flex:1,padding:12,borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"}}>{"Clear all"}</button><button onClick={()=>{setAf(df);setSheet(false);}} style={{flex:2,padding:12,borderRadius:12,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:14,fontWeight:700,cursor:"pointer"}}>{(()=>{const n=countFor(df);return "Show "+n+" route"+(n!==1?"s":"");})()}</button></div>
    </div>
  </div></div>,document.body):null}
  </div>;
}
// QuickMatch is unreachable in production and should not be ported as-is. It renders only
// under AreaView, and the Climbs tab is `USE_DB ? <DbAreaBrowser/> : <AreaView/>`, so only
// env-less builds (worktrees, CI, fresh clones) can reach it -- which is why it keeps
// looking healthy. RouteFinder/map/objectives all have DbAreaBrowser twins; this alone does
// not. Porting it needs approach data the catalog does not have: measured 2026-08-06, only
// 625 of 205,492 routes carry dist_km + gain_ft + loss_ft, and 623 of those 625 are WA. A
// time-budget filter over that returns a near-empty list, which a climber reads as "nothing
// fits my window" rather than "we have approach data for 0.3% of climbs". Fix the data
// first. See RouteDetail's Calculator for how the same missing inputs are disclosed there.
const TIME_BUDGETS=[["half","Half day",5],["full","Full day",10],["multi","Multi-day",99]];
const DIST_BUDGETS=[["close","30 min",25],["mid","1 hr",75],["far","2 hr+",99999]];
function QuickMatch({scope,onOpen,onBack}){
  const [timeK,setTimeK]=useState("full");const [distK,setDistK]=useState("mid");const [dryOnly,setDryOnly]=useState(false);const [discF,setDiscF]=useState([]);
  const timeMax=(TIME_BUDGETS.find(t=>t[0]===timeK)||TIME_BUDGETS[1])[2];
  const distMax=(DIST_BUDGETS.find(d=>d[0]===distK)||DIST_BUDGETS[1])[2];
  const estimate=r=>{const hike=scarfHrs(r.distKm,r.gainM,r.lossM,"intermediate",10);const tech=r.pitches?techHrs(r.pitches,r.avgPitchLength||35,gn(r.grade)):0;return hike+tech;};
  const isDry=r=>{const c=buildConsensus(r.activity);const snow=c&&c.conditions&&c.conditions.snow?c.conditions.snow.value:null;return !snow||["None","Patchy"].indexOf(snow)>=0;};
  const candidates=useMemo(()=>ROUTES.filter(function(r){if(scope&&!inArea(r.mountainId,scope.id))return false;if(discF.length&&!discF.some(function(d){return rDiscs(r).includes(d);}))return false;const mtn=MOUNTAINS.find(function(m){return m.id===r.mountainId;});const dist=mtn&&haveMyLoc()?distMiles(ME,mtn):null;if(dist!=null&&dist>distMax)return false;if(dryOnly&&!isDry(r))return false;return true;}).map(function(r){const mtn=MOUNTAINS.find(function(m){return m.id===r.mountainId;});return {r:r,est:estimate(r),dist:mtn?distMiles(ME,mtn):999,cc:buildConsensus(r.activity)};}).filter(function(x){return x.est<=timeMax;}).sort(function(a,b){return (timeMax-a.est)-(timeMax-b.est)||a.dist-b.dist;}),[timeK,distK,dryOnly,discF,scope]); // eslint-disable-line react-hooks/exhaustive-deps -- timeK/distK are the keys of timeMax/distMax, so the memo re-runs exactly when those change
  const DISCS=[["trad",DL.trad],["sport",DL.sport],["bouldering",DS.bouldering],["alpine",DL.alpine],["ice",DL.ice],["mountaineering",DS.mountaineering]];
  return <div><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><button title="Back" aria-label="Back" onClick={onBack} style={POP_BACK}>{"←"}</button><span style={{color:C.text,fontSize:17,fontWeight:700,...knotHead(C.brand)}}>{"Quick match"+(scope?" · "+scope.name:"")}</span></div>
    <div style={{background:C.card,borderRadius:12,padding:12,border:"1px solid "+C.border,marginBottom:14}}>
      <div style={{fontSize:11.5,fontWeight:700,color:C.label,marginBottom:5}}>TIME AVAILABLE</div>
      <div style={{display:"flex",gap:8,marginBottom:10}}>{TIME_BUDGETS.map(function(t){return <button key={t[0]} onClick={function(){setTimeK(t[0]);}} aria-current={timeK===t[0]?"true":undefined} style={{flex:1,padding:"8px 4px",borderRadius:8,border:"1px solid "+(timeK===t[0]?C.blue:C.border),background:timeK===t[0]?C.blueBg:C.surface,color:timeK===t[0]?"#fff":C.textSub,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>{t[1]}</button>;})}</div>
      <div style={{fontSize:11.5,fontWeight:700,color:C.label,marginBottom:5}}>HOW FAR</div>
      <div style={{display:"flex",gap:8,marginBottom:10}}>{DIST_BUDGETS.map(function(d){return <button key={d[0]} onClick={function(){setDistK(d[0]);}} aria-current={distK===d[0]?"true":undefined} style={{flex:1,padding:"8px 4px",borderRadius:8,border:"1px solid "+(distK===d[0]?C.blue:C.border),background:distK===d[0]?C.blueBg:C.surface,color:distK===d[0]?"#fff":C.textSub,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>{d[1]}</button>;})}</div>
      <div style={{fontSize:11.5,fontWeight:700,color:C.label,marginBottom:5}}>DISCIPLINE (optional)</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>{DISCS.map(function(d){var on=discF.indexOf(d[0])>=0;return <button key={d[0]} onClick={function(){setDiscF(function(p){return on?p.filter(function(x){return x!==d[0];}):p.concat([d[0]]);});}} aria-pressed={on} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textSub,fontSize:12,fontWeight:600,cursor:"pointer"}}>{d[1]}</button>;})}</div>
      <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",fontSize:12.5,color:C.textSub}}><input type="checkbox" checked={dryOnly} onChange={function(e){setDryOnly(e.target.checked);}} style={{width:16,height:16,accentColor:C.blue,cursor:"pointer"}}/>Dry conditions only</label>
    </div>
    <div style={{fontSize:12.5,color:C.textMuted,marginBottom:9}}>{candidates.length+" match"+(candidates.length!==1?"es":"")}</div>
    {candidates.length?candidates.map(function(x){const c=x.cc;const snowState=c&&c.conditions&&c.conditions.snow?c.conditions.snow.value:null;const freshness=c&&c.conditions&&c.conditions.snow&&c.conditions.snow.mostRecent?ago(c.conditions.snow.mostRecent):null;return <div key={x.r.id} {...clickable(function(){onOpen(x.r);})} style={{padding:"12px 12px",marginBottom:8,background:C.card,border:"1px solid "+C.border,borderRadius:12,cursor:"pointer"}}>
      <div style={{fontSize:13.5,fontWeight:700,color:C.text,marginBottom:3}}>{x.r.name+(x.r.grade?" — "+x.r.grade:"")}</div>
      <div style={{fontSize:12,color:C.textSub}}>{"≈"+x.est.toFixed(1)+" hrs · fits your "+(TIME_BUDGETS.find(function(t){return t[0]===timeK;})||[])[1]+" window"}</div>
      <div style={{fontSize:12,color:C.textMuted,marginTop:2}}>{(snowState?(function(){var sn=c.conditions.snow;return snowState+" ("+(sn.n?sn.n+" report"+(sn.n!==1?"s":"")+", ":"")+(freshness?(sn.stale?"last ":"newest ")+freshness:"")+")";})():"No recent conditions data")+" · "+x.dist.toFixed(0)+" mi away"}</div>
    </div>;}):<EmptyState C={C} icon="info">{"Nothing fits those constraints yet — try widening time or distance."}</EmptyState>}
  </div>;
}















const COMMENTS = DEMO_FILLERS ? [
  {id:"cm_w1",targetId:"wasatch",userId:2,text:"Spring is prime on the granite here — get on it before it bakes in July. The Cottonwood canyons stay a lot cooler than the foothills.",ts:"2026-06-18"},
  {id:"cm_w2",targetId:"wasatch",userId:4,text:"Heads up: LCC road closes on red-flag avalanche days in winter — check UDOT before you drive up. And if you're new to the canyon, the Gate Buttress approach braids a lot; stay climber's right at the first fork or you'll end up bushwhacking the gully for twenty minutes like I did last weekend. Bring more water than you think you need too, the south-facing walls cook by noon.",ts:"2026-06-21"},
  {id:"cm_lcc1",targetId:"lcc",userId:3,text:"Gate Buttress lot fills by ~8am on weekends. Carpool or get there early.",ts:"2026-06-22"},
  {id:"cm_sr1",targetId:"lcc_schoolroom",userId:1,text:"Classic intro multipitch. Bring doubles to #2 and a couple long slings for the wandering pitch.",ts:"2026-06-23"}
] : [];
/* `onModRemove` is passed only where the viewer may take down OTHER people's comments -- a group's organizer or moderator on a group post (0258). `onReport` only where a comment can be reported to someone who can act on it -- a member of a real group (0260). Everywhere else both are absent and nothing changes. */
/* WHEN, for a comment: Facebook's short clock ("now", "5m", "3h", "2d"), then a date in the climber's own date setting. `full`
   spells out the day and time, which a tap on the time shows. ago() said "today" for anything under a day, in fixed English,
   and a reply showed no time at all. */
function commentWhen(ts,full){if(!ts)return "";var t=typeof ts==="number"?ts:new Date(ts).getTime();if(isNaN(t))return "";var d=new Date(t);if(full)return d.toLocaleDateString(DLOCALE,{weekday:"long",month:"long",day:"numeric",year:"numeric"})+" at "+d.toLocaleTimeString(DLOCALE,{hour:"numeric",minute:"2-digit"});var s=Math.max(0,(Date.now()-t)/1000);if(s<60)return "now";if(s<3600)return Math.floor(s/60)+"m";if(s<86400)return Math.floor(s/3600)+"h";if(s<604800)return Math.floor(s/86400)+"d";return d.toLocaleDateString(DLOCALE,d.getFullYear()===new Date().getFullYear()?{month:"short",day:"numeric"}:{month:"short",day:"numeric",year:"numeric"});}
/** @param {{ scopeId: string, excludeId?: string, onOpen: (r: (typeof ROUTES)[number]) => void, title?: string, broaden?: boolean }} props */
function ClassicClimbs({scopeId,excludeId,onOpen,title,broaden}){
  let sid=scopeId,all=ROUTES.filter(r=>r.classic&&inArea(r.mountainId,sid)&&r.id!==excludeId);if(broaden){let _i=0;while(all.length<3&&_i<6){const par=MOUNTAINS.find(m=>m.id===sid);sid=par&&par.parentId;if(!sid)break;all=ROUTES.filter(r=>r.classic&&inArea(r.mountainId,sid)&&r.id!==excludeId);_i++;}}const list=all.slice(0,8);
  if(!list.length)return null;
  const cragNm=r=>{const m=MOUNTAINS.find(x=>x.id===r.mountainId);return m?m.name:"";};
  const starsOf=r=>{const a=r.activity||[];return a.length?Math.round(a.reduce((s,x)=>s+(x.stars||0),0)/a.length):0;};
  return <div style={{marginTop:18}}><div style={{fontSize:13,fontWeight:800,color:C.text,letterSpacing:0.4,textTransform:"uppercase",...knotHead(C.brand),marginBottom:8}}>{title||"Classic climbs"}</div>{list.map(r=>{var st=starsOf(r);return <div key={r.id} {...clickable(()=>onOpen(r))} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 12px",marginBottom:8,background:C.card,border:"1px solid "+C.border,borderRadius:12,cursor:"pointer"}}><div style={{flexShrink:0,width:46,height:46,borderRadius:8,overflow:"hidden",background:C.surface}}><img loading="lazy" decoding="async" className="cover-x" src={r.cover} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} onError={onImgErr(FALLBACK_COVER)}/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{r.name}</div><div style={{fontSize:11,color:C.textMuted,overflowWrap:"anywhere"}}>{st>0?<span style={{color:C.amber}}>{"★".repeat(st)+" "}</span>:null}{cragNm(r)+(r.pitches>1?" · "+r.pitches+"p":"")}</div></div><span style={{fontSize:12,color:C.textMuted,flexShrink:0,fontWeight:700}}>{r.grade}</span></div>;})}</div>;
}
function GettingThere({area}){
  if(!area)return null;
  let geo=area;while(geo&&geo.lat==null&&geo.parentId){geo=MOUNTAINS.find(m=>m.id===geo.parentId);}
  const hasGeo=geo&&geo.lat!=null;
  const routes=ROUTES.filter(r=>r.mountainId===area.id);
  const rep=routes.find(r=>r.approach)||routes[0]||{};
  const access=rep.access||{};
  const th=(rep.waypoints||[]).find(w=>wpIs(w,"Trailhead"))||routes.map(r=>(r.waypoints||[]).find(w=>wpIs(w,"Trailhead"))).find(Boolean);
  const thGeo=(th&&th.lat!=null)?{lat:th.lat,lng:th.lng}:null;
  const destGeo=thGeo||(hasGeo?geo:null);
  const dir=destGeo?"https://www.google.com/maps/dir/?api=1&destination="+destGeo.lat+","+destGeo.lng:null;
  const driveMi=(destGeo&&ME&&ME.lat!=null)?distMiles(ME,destGeo):null;
  const rows=[driveMi!=null?["Drive","~"+(driveMi<10?driveMi.toFixed(0):Math.round(driveMi))+" mi · ~"+Math.max(5,Math.round(driveMi*1.7))+" min from you"]:null,area.region?["Region",area.region]:null,area.elevation?["Elevation",uElev(area.elevation)]:null,headerValue(area.avyZone)?["Avalanche zone",headerValue(area.avyZone)]:null,access.fees?["Fees",typeof access.fees==="number"?("$"+access.fees):access.fees]:null,access.rules?["Rules",access.rules]:null,access.closure?["Season",access.closure]:null,destGeo?[thGeo?"Trailhead coordinates":"Coordinates",destGeo.lat.toFixed(4)+", "+destGeo.lng.toFixed(4)]:null].filter(Boolean);
  if(!rows.length&&!dir&&!rep.approach)return null;
  return <div style={{marginTop:18}}>{rows.length||dir?<><div style={{fontSize:13,fontWeight:800,color:C.text,letterSpacing:0.4,textTransform:"uppercase",...knotHead(C.brand),marginBottom:8}}>{"Getting there"}</div>{rows.length?<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"2px 16px",marginBottom:10}}>{rows.map((r,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:16,padding:"12px 0",borderBottom:i<rows.length-1?"1px solid "+C.borderLight:"none"}}><span style={{fontSize:12.5,color:C.textMuted,fontWeight:600,flexShrink:0}}>{r[0]}</span><span style={{fontSize:12.5,color:C.text,fontWeight:600,textAlign:"right",minWidth:0,wordBreak:"break-word"}}>{r[1]}</span></div>)}</div>:null}{dir?<a href={safeHref(dir)} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"12px",borderRadius:12,...SOLID_FILL(C),color:C.onSolid,fontSize:14,fontWeight:700,textDecoration:"none"}}>{<Lbl s={"Open directions in Maps"}/>}</a>:null}</>:null}{rep.approach?<><div style={{marginTop:rows.length||dir?14:0,fontSize:13,fontWeight:800,color:C.text,letterSpacing:0.4,textTransform:"uppercase",...knotHead(C.brand),marginBottom:8}}>{"Approach"}</div><div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:10,fontSize:13,color:C.textSub,lineHeight:1.6}}>{rep.approach}</div></>:null}</div>;
}
var _cbBatch=[],_cbTimer=null,_toastT=null,_celebTimer=null;
/* PLACED HERE DELIBERATELY, at the bottom of core beside the other setters, and NOT beside the
   waypoint helpers where it first went. `cnt===1?" climb":" climbs"` reads as a `"key":"value"`
   pair, and WP_TYPE_MAP is a multi-line object literal that check:wp-styles parses by scanning
   from its declaration -- so the function landed INSIDE that block and the guard correctly
   reported a raw spelling (" climb") with no WP_STYLE entry. The guard was right; the placement
   was wrong. Keep string-literal pairs out of that region. */
/* THE LINE UNDER A STATE ON THE "MANAGE AREAS" SCREEN, and it had no third thing to say.
   `cnt` is `dbSt ? dbSt.route_count : (st ? areaMatchCount(st.id) : 0)`, where dbSt comes from
   `useStates()`. When that read FAILS dbSt is undefined for every state, and the seed MOUNTAINS
   fallback holds only four (California, Colorado, Utah, Washington) -- so 46 of 50 states fell to
   cnt=0 and the screen said "Catalog coming soon" about catalogs holding thousands of climbs.
   Worse than the usual shape of this class: a false claim about the PRODUCT rather than about the
   climber's own data, on the one screen whose whole purpose is downloading a catalog FOR use with
   no signal -- so it was wrong exactly when somebody needed it.
   A pure function so check:outage-copy can execute all three branches without rendering App. */
export function stateCatalogLine(cnt,name,unavailable,suffix,loading){if(cnt)return cnt.toLocaleString()+(cnt===1?" climb":" climbs")+" in the catalog"+(suffix||"");if(loading)return "Loading the catalog…";if(unavailable)return "Couldn’t load the catalog list — this is not a claim that "+name+" has no climbs. Check your connection and try again.";return "No climbs in the catalog";}

//
// SECTION: SETTERS FOR MODULE GLOBALS.
// ES module imports are read-only, so App changes `UNITS`, `DLOCALE` and the timers through these.
//
export function __set_UNITS(v){UNITS=v;}
export function __set_DB_UID(v){DB_UID=v;}
/* Whether the seed ROUTES demo set may be offered as climbs. DEMO_FILLERS is on for every account until launch and the
   sign-in reset never empties ROUTES, so on its own it let example climbs into a signed-in climber's pickers and tick-lists. */
export function seedRoutesOn(){return DEMO_FILLERS&&!DB_UID;}
export function __set_RESPONSE_RATES(v){RESPONSE_RATES=v;}
export function __set__celebTimer(v){_celebTimer=v;}
export function __set__toastT(v){_toastT=v;}
export function __set_DLOCALE(v){DLOCALE=v;}
export function __set__cbTimer(v){_cbTimer=v;}
export function __set__cbBatch(v){_cbBatch=v;}
export {ROAD_STATUS,ROAD_VEHICLE,ROAD_ISSUES,ROAD_LEGACY,ROAD_LABEL,isRoadTag,roadReportOf};
export {floatPlanText,parseFloatPlanText,fpWhen};
export {WpIcon,wpIconHtml,wpCragDisc,wpInk};
export {GENDERS,genderLabel,PRONOUNS,PRONOUNS_MAIN,PRONOUNS_MAX,pronounsLabel,genderPronouns};
export {emergencyFacts,itinDaysHtml,cragShaped,SEED_CLIMBERS,SEED_ME,sortVouches,suggestSlotQuery,summitedLog,challengeStats,challengeKeys,SUMMIT_STYLES,TAG_HELP,GROUP_HELP,listLink,appLink,BadgeWatcher,wpDivIcon,CRAG_CATS,BASE_CHECKIN_CATS,areaPathsOverlap,crewPlace,placeTrip,placeCap,placeLabel,placeSub,placeMatchesLog,rapSummary,campSummary,campLabel,rappelReportsOf,shareOrCopy,groupPostLink,chatText,localYmd,weekendEndYmd,printSheet,itinShareText,itinSheetHtml,escHtml,routeLink,routeShareBits,climbsAPeak,photoAlt,photoAltsOf,PHOTO_ALT_MAX,crewAllConfirmed,crewChatReaders,crewChatParticipantLine,uLenUnit,uLenN,uLenIn,groupEventsEmptyLine,nextMeetup,dayRankPos,dayRankLabel,rankAgreedDays,pubNameRow,groupMemberFromRow,mentionToken,floatPlanState,uTempU,uTempIn,uElevN,uElevIn,uElevUnit,uDistMiN,uDistMiIn,uDistMiUnit,uMassN,uMassIn,uMassUnit,itinDraftVal,itinStoreVal,uTemp,uTempN,uTempDelta,uWind,uWindN,uPrecip,uSnowfall,normEditStr,SET_FIELDS,climberLine,wpType,wpIs,trailheadPoint,DbAreaBrowser,_enrichmentDbCache,_loadEnrichmentDb,enrichedRoutes,getEnrichment,determineTier,useEnrichmentDb,enrichRoute,C,HERO_BG,HERO_SHEEN,SZ2,SZ3,SZ5,SZ6,DLOCALE,DISC,CAT,UNITS,RESPONSE_RATES,__set_MY_PACE,paceOf,RESPONSE_GRACE_MS,computeResponseRates,protOf,gradeVal,avgStars,uImp,uRateN,uRateUnit,uRate,NOVAL,_uNum,intOnly,uElev,uDist,uDistMi,uApproxDist,uDistMiUnitLong,ROUTE_LENGTHS,routeLengthLabel,routeAscentFt,gainCoversWholeOuting,gainBelowOwnPins,uMass,catOf,rDiscs,gradeLabelRaw,gradeLabel,routeGradeVal,suggGainFt,suggestionProfile,rankSimilarRoutes,suggestDiscSlots,TRIP,tripOf,SKILLS,SKILL_GROUPS,liveSkills,profileSkills,skillKeyOf,CERT_GROUPS,certMatches,VOUCH_RATINGS,VOUCH_RATINGS_RETIRED,VOUCH_RATING_LABEL,vouchRated,vouchAvg,TICKTYPES,NONCOMPLETION_TICKS,OUTCOME_REASONS,tickTypesFor,CONDITION_SETS,HAZARD_TAGS,HAZARD_KEYWORD_RE,isHazardTag,RECENT_DAYS,ago,isRecent,COND_ENUMS,condGroupsFor,condMetricsFor,missingFacts,renderMD,renderProse,proseHasMarkup,mdToEditorHtml,editorHtmlToMd,caretToEnd,useRichTextareas,gpxDownload,buildGpx,WP_TYPES,WP_SINGLE_TYPES,WP_STYLE,WP_COLORS,wpColor,wpGlyph,MAX_WAYPOINTS,MAX_BIVY,guessWpType,parseGpxText,aspectDirs,sunReadout,sunNow,shapeOf,passesFilters,LVL,LEVEL_DESC,MONTHS,FALLBACK_AV,FALLBACK_COVER,onImgErr,MOUNTAINS,ROUTE_EXTRAS,rxOf,ROUTES,areaHasChildren,auditAreaData,CLIMBERS,DEMO_FILLERS,PRIVACY_CONTROLS_LIVE,DEMO_AUTOLOGIN,LOGIN_FIRST,SHOW_COVERS,FILLER_CLIMBERS,ALL_CLIMBERS,ME,_PYR,RISK_LEVELS,PRE_QS,distMiles,rapStr,gn,compat,compatParts,compatWhy,compatSummary,CMAX_DISC,CMAX_GRADE,CMAX_WHERE,CMAX_VERIF,CMAX_PACE,CMAX_AVAIL,CMAX_REL,REL_PRIOR,relRecordOf,relRate,reliabilityText,tripToday,tripReportsOpen,tripDayLocked,COMPAT_BASE,COMPAT_TOP,COMPAT_MAX,compatUnknown,scarfHrs,techHrs,pitchedFraction,loggedTimeStats,fmtDurMin,normTag,buildConsensus,DISC_GEAR,datesAgreed,relTime,agreedDate,dayWaitingOnMe,CREW_ARCHIVE_GRACE_DAYS,isReady,crewStage,crewTimeLabel,isArchivedCrew,daysUntil,futLabel,YDSL,VL,SL,RSL,ROUTE_GAP,FOLD_GAP,MeH,EMOJI_ICON,notifIcon,PARTNER_NUMBERS,EmergencyRescueCard,ticksFor,seedIdentity,pubName,suggestUsername,pubFirst,cById,GROUPS,REACTIONS,reactionEmoji,reactionCounts,groupMentionMatch,extractMentionIds,mutualsFor,mutualIds,mutualCount,mutualLabel,mutualFirstNames,gdisc,gdlabel,VOUCH_RATING_ORDER,trophies,BADWORDS,hasVulgarity,AVAIL_OPTS,availOf,availMatch,availLabel,availSlotLabels,DOW,weekOf,hasSlot,AVAIL_FILTER_OPTS,AVAIL_SLOT_OPTS,availSlotOn,availSlotToggle,availTagsOf,availFits,analyzeAlignment,alignmentFromServer,floatPlanSheetHtml,inArea,_lev,_tol,fuzzyMatch,fuzzyMatchAny,areaPathNames,hlMatch,mtnOf,routeLoc,routeLocText,routePlace,PROFILE_GRADES,profileGradeRows,profileDiscGrades,BELAY_DEVICES,BELAY_LEVELS,belayLabel,certExpiryInfo,condRep,ADDR_YDS,ADDR_VS,ADDR_WIS,ADDR_MS,ADDR_AIDS,ADDR_CLS,ADDR_GRADES,gradeGroups,ADDR_HAZ,ADDR_COMMIT,numsClose,NUM_FIELD_TOL,wpClose,sameEditValue,blankItinDay,itinDaysToDraft,itinDraftToStructured,PACE_TIERS,scaleItinPace,getAvailableItineraries,itinToText,ATYPE,areaClimbCount,areaChildNoun,areaCover,gradeSystemFor,routeGradeSystem,GRADE_BANDS,routeBandIdx,seasonMonths,areaNearMi,areaSort,US_ST,CA_PROV,US_STATES,fmtAgo,AreaBrowse,AreaLatest,AreaCrags,SuggestedClimbs,topContributors,topContribBadges,unfinishedRoutes,routeCompleted,AreaView,crewMax,_discIconCache,getDiscIconMarkup,OverviewMap,OPEN_CREWS,RESUME_STYLES,pitchesClimbed,useBadges,useCuratedLists,haptic,RouteFinder,TIME_BUDGETS,DIST_BUDGETS,QuickMatch,COMMENTS,commentWhen,mentionName,ClassicClimbs,GettingThere,crewInCrew,crewSize,crewIsFull,crewFullError,crewAskedToJoin,notifTarget,_cbBatch,_cbTimer,_toastT,_celebTimer,DB_UID,haveMyLoc,lbRowName,seedHistoryFor,resumeClimbCount,hoursNum,listShareText,listSheetHtml,HELP_FEATS,gradeRoleText};
