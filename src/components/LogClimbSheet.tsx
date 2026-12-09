import { Suspense } from "react";
import type { Dispatch, SetStateAction } from "react";
import OverlaySkeleton from "./OverlaySkeleton.tsx";
import { C, MOUNTAINS, cById, pubFirst, ME, missingFacts } from "../../ClimbMatchCore.jsx";
import { LogAscent } from "../../lib/lazyScreens.js";
import { deleteLogEntry } from "../../lib/deleteLogEntry.js";
import { giveVouch } from "../../lib/db";

/* logModal&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
interface LogClimbSheetArea { lat?: number | null; lng?: number | null; name?: string }
/** A route as the log form opens it: a catalog row or a thin database one. */
interface LogClimbSheetRoute { id: string | number; name?: string; mountainId?: string; _dbArea?: LogClimbSheetArea | null; [k: string]: unknown }
/** A logged climb or a conditions report. */
interface LogClimbSheetEntry { _dbId?: string | number | null; gpxTrack?: unknown; sunVote?: unknown; [k: string]: unknown }
/** What the log form hands back on save. */
interface LogClimbSheetSaved { editIndex?: number | null; scoutOnly?: boolean; routeId: string | number; sunVote?: string; sunNote?: string; vouchFor: Array<string | number>; crewId?: string | number; fa?: boolean; user?: unknown; date?: string; tickType: string; visibility?: string; gpxTrack?: unknown; [k: string]: unknown }
interface LogClimbSheetPerson { id: string | number; name?: string; avatar?: string }
interface LogClimbSheetVouch { _targetId: string | number; _dbId?: string | number | null; [k: string]: unknown }
interface LogClimbSheetNotif { id: string; recap?: string | number; [k: string]: unknown }
/** A list as a state updater receives it: read with some/map, written to by concat. Its index type is never so that an updater's own array literal (a different shape from the stored rows) concatenates with it. */
interface LogClimbSheetList<T> { readonly length: number; readonly [n: number]: never; join(separator?: string): string; slice(start?: number, end?: number): never[]; some(test: (item: T) => unknown): boolean; map<U>(f: (item: T) => U): U[] }
export interface LogClimbSheetProps {
  addGpxTrack: (route: LogClimbSheetRoute, pts: unknown) => void;
  addLogTopo: (route: LogClimbSheetRoute, topo: unknown) => void;
  addSunReport: (routeId: string | number, report: { vote: unknown; note: unknown }) => void;
  /** Takes the signed-in climber's sun vote off a route (0515), when an edit clears it. */
  withdrawSunReport: (routeId: string | number) => void;
  addWaypointEdit: (route: LogClimbSheetRoute, wp: unknown, where: string) => void;
  condReports: LogClimbSheetEntry[];
  connections: LogClimbSheetPerson[] | null | undefined;
  crews: Array<{ id: string | number; members?: Array<{ climberId?: string | number }> | null }>;
  logCrewMates: unknown;
  /** The entry being edited, when this is an edit. */
  logEditData: { scoutOnly?: boolean } | null;
  /** The route being logged (App renders this sheet only while it is set). */
  logModal: LogClimbSheetRoute;
  logModalFocus: unknown;
  logs: LogClimbSheetEntry[];
  routeById: (id: string | number) => LogClimbSheetRoute | undefined;
  setBadgeAt: Dispatch<SetStateAction<number>>;
  setCelebrate: Dispatch<SetStateAction<{ tick: string } | null>>;
  setCondReports: Dispatch<SetStateAction<LogClimbSheetEntry[]>>;
  /** The vouches you have given that are LIVE now: the log form ticks a vouch only if it is here, and a save gives only the ones not here. */
  givenVouches: LogClimbSheetList<LogClimbSheetVouch>;
  setGivenVouches: (update: (pp: LogClimbSheetList<LogClimbSheetVouch>) => unknown) => void;
  setLogEditData: (v: null) => void;
  setLogFixPrompt: (route: LogClimbSheetRoute) => void;
  setLogModal: (v: null) => void;
  setLogModalFocus: (v: null) => void;
  setLogs: Dispatch<SetStateAction<LogClimbSheetEntry[]>>;
  setNotifs: (update: (ns: LogClimbSheetList<LogClimbSheetNotif>) => unknown) => void;
  showToast: (t: string, d?: number) => void;
  /** Saves the entry to the account. Resolves to the log's row id, or null when it did not save (signed out, or the write failed). */
  syncLogToDb: (entry: LogClimbSheetEntry, scoutOnly: boolean, dbId: string | number | null | undefined) => Promise<string | null>;
  tripReportsDefault: string;
  uid: string | null | undefined;
  /** A NEW log that tags partners was saved: App offers what follows a shared climb (PostClimbSheet). */
  onSharedClimb?: (e: LogClimbSheetSaved, route: LogClimbSheetRoute) => void;
}
export default function LogClimbSheet({addGpxTrack,addLogTopo,addSunReport,withdrawSunReport,addWaypointEdit,condReports,connections,crews,logCrewMates,logEditData,logModal,logModalFocus,logs,routeById,setBadgeAt,setCelebrate,setCondReports,givenVouches,setGivenVouches,setLogEditData,setLogFixPrompt,setLogModal,setLogModalFocus,setLogs,setNotifs,showToast,syncLogToDb,tripReportsDefault,uid,onSharedClimb}: LogClimbSheetProps){

  /* ONE-TAP VOUCHES FROM THE LOG FORM, one path for a new log and an edit (owner 2026-12-09, fourth review).
     Who to vouch for is decided ONCE, here, against the vouches that are LIVE now (givenVouches), not inside a state
     updater (React may run an updater twice) and not against the log's stored vouchFor (a vouch taken back on a
     profile stayed "given" there for ever). A partner who already holds a live vouch is skipped: the DB keeps one row
     per (from_id, to_id) and giveVouch upserts it, so a second one-tap vouch would replace a full vouch with an empty
     one. "Vouched for" is said only once the post SUCCEEDS; a failed post comes back out of givenVouches, so the form
     shows it unticked and ticking it again retries.
     WHAT IT SAYS, AND WHAT IT RESTS ON (owner 2026-12-09, migration 0606): the row is labelled "I'd climb with them again",
     so the tap posts exactly that statement and no stars, skills or words. Every vouch rests on a climb the two share, and
     this one rests on THIS log: `saved` resolves to the log's row id once it has reached the account, and the vouch is
     posted then. A log that did not save backs nothing, so the vouch is taken back out and the toast says so. */
  const giveLogVouches=function(ids: ReadonlyArray<string | number>, routeName: string, date: string, saved: Promise<string | null>){
    const live=givenVouches.map(function(v: LogClimbSheetVouch){return String(v._targetId);});
    const made: Array<{ id: string | number; first: string; v: LogClimbSheetVouch }>=[];
    ids.forEach(function(cid){const cl=cById(cid)||(connections||[]).find(function(c){return c.id===cid;});if(!cl)return;const k=String(cl.id);if(live.indexOf(k)>=0||made.some(function(m){return String(m.id)===k;}))return;made.push({id:cl.id,first:pubFirst(cl),v:{_targetId:cl.id,targetName:cl.name||null,targetAvatar:cl.avatar||null,from:ME.name,avatar:ME.avatar,route:routeName,date:date,ratings:{},skills:[],text:"",wouldClimbAgain:true}});});
    if(!made.length)return;
    setGivenVouches(function(pp){return made.map(function(m){return m.v;}).concat(pp.map(function(x: LogClimbSheetVouch){return x;}));});
    if(!uid){setTimeout(function(){showToast("Vouch saved on this device — sign in to add it to their record");},600);return;}
    made.forEach(function(m){saved.then(function(logId){if(!logId)throw new Error("the climb did not save");return giveVouch(uid,m.id,JSON.stringify({ratings:{},skills:[],text:"",wouldClimbAgain:true}),{kind:"log",logId:logId});}).then(function(row){if(!row)throw new Error("the vouch did not post");setGivenVouches(function(pp2){return pp2.map(function(x: LogClimbSheetVouch){return x===m.v?Object.assign({},x,{_dbId:row.id}):x;});});setTimeout(function(){showToast("Vouched for "+m.first+" — added to their record");},600);}).catch(function(){/* a typed list has map, not filter: map is the copy filter needs */setGivenVouches(function(pp2){return pp2.map(function(x: LogClimbSheetVouch){return x;}).filter(function(x: LogClimbSheetVouch){return x!==m.v;});});setTimeout(function(){showToast("Couldn’t post that vouch — it hasn’t reached their profile. Open the log and tick it again to retry.");},700);});});
  };
  return <Suspense fallback={<OverlaySkeleton C={C} label="Loading…"/>}><LogAscent liveVouchIds={givenVouches.map(function(v: LogClimbSheetVouch){return String(v._targetId);})} route={logModal} existing={logEditData} defaultVisibility={tripReportsDefault} connections={connections} crewMates={logCrewMates} meId={uid} peakCoord={(function(){const m=MOUNTAINS.find(function(mm){return mm.id===logModal.mountainId;})||logModal._dbArea||{};return m.lat!=null?{lat:m.lat,lng:m.lng,name:m.name}:null;})()} onAddWaypoint={(wp: unknown)=>addWaypointEdit(logModal,wp,"logged")} onAddGpxTrack={(pts: unknown)=>addGpxTrack(logModal,pts)} onAddTopo={(t: unknown)=>addLogTopo(logModal,t)} focus={logModalFocus} onClose={()=>{setLogModal(null);setLogEditData(null);setLogModalFocus(null);}} /* The delete was announced before the DB round trip and its rejection was swallowed, so a failed delete looked identical to a successful one — the entry came back on the next refresh with no explanation. Put it back where it was and say what happened, the same way updateCrew reverts a rejected crew edit. */onDelete={(idx: number)=>{deleteLogEntry({idx:idx,scoutOnly:!!(logEditData&&logEditData.scoutOnly),logs:logs,condReports:condReports,setLogs:setLogs,setCondReports:setCondReports,showToast:showToast,uid:uid});}} onSave={(e: LogClimbSheetSaved)=>{/* A badge this save earns is celebrated: BadgeWatcher counts what appears just after this stamp, then lets go. */const _bAt=Date.now();setBadgeAt(_bAt);setTimeout(function(){setBadgeAt(function(a){return a===_bAt?0:a;});},7000);if(e.editIndex!=null){const _srcCond=!!(logEditData&&logEditData.scoutOnly);const _tgtCond=!!e.scoutOnly;const _oldE=_srcCond?condReports[e.editIndex]:logs[e.editIndex];const _eDbId=_oldE&&_oldE._dbId;const _merged=Object.assign({},e,{_dbId:_eDbId});if(!_merged.gpxTrack&&_oldE&&_oldE.gpxTrack)_merged.gpxTrack=_oldE.gpxTrack;if(_srcCond===_tgtCond){(_tgtCond?setCondReports:setLogs)(function(p){return p.map(function(y,k){return k===e.editIndex?_merged:y;});});}else{(_srcCond?setCondReports:setLogs)(function(p){return p.filter(function(_,k){return k!==e.editIndex;});});(_tgtCond?setCondReports:setLogs)(function(p){return p.concat([_merged]);});}/* A sun vote is filed, under the climber's NAME, only for a report KNOWN to be public: a new log takes its visibility from the stored setting (0272), so until tripReportsDefault has loaded it counts as private -- fail closed. A private report's vote reaches the route through route_private_conditions (0515), never as a contribution, whose contributor column anyone can read. */const _isPub=function(x: LogClimbSheetEntry){return x.visibilityFromSetting?tripReportsDefault==="public":x.visibility==="public";};/* THE SUN VOTE FOLLOWS THE EDIT (review 2026-11-23): on a public report it is re-filed, replacing the climber's earlier row (0515), when the vote or its note changed; a vote cleared on edit, or a report made private, takes the filed vote back. */const _pubNow=_isPub(_merged),_pubWas=!!_oldE&&_isPub(_oldE);if(_merged.sunVote&&_pubNow){if(!(_oldE&&_pubWas&&_oldE.sunVote===_merged.sunVote&&String(_oldE.sunNote||"")===String(_merged.sunNote||"")))addSunReport(_merged.routeId,{vote:_merged.sunVote,note:_merged.sunNote});}else if(_oldE&&_oldE.sunVote&&_pubWas)withdrawSunReport(_merged.routeId);const _saved=syncLogToDb(_merged,_tgtCond,_eDbId);giveLogVouches(_merged.vouchFor||[],(routeById(_merged.routeId)||{}).name||"a climb",_merged.date||"",_saved);showToast(uid?(_tgtCond?"Report updated ✓":"Log updated ✓"):(_tgtCond?"Report updated on this device — sign in to keep it":"Log updated on this device — sign in to keep it"));return;}if(e.scoutOnly){setCondReports(function(p){return p.concat([e]);});syncLogToDb(e,true,null);/* A sun vote is filed, under the climber's NAME, only for a report KNOWN to be public: a new log takes its visibility from the stored setting (0272), so until tripReportsDefault has loaded it counts as private -- fail closed. A private report's vote reaches the route through route_private_conditions (0515), never as a contribution, whose contributor column anyone can read. */const _isPub=function(x: LogClimbSheetEntry){return x.visibilityFromSetting?tripReportsDefault==="public":x.visibility==="public";};if(e.sunVote&&_isPub(e))addSunReport(e.routeId,{vote:e.sunVote,note:e.sunNote});showToast(uid?"Conditions reported":"Report saved on this device — sign in so the next party sees it");(function(){const _fr=routeById(e.routeId);if(_fr&&missingFacts(_fr).length){const _mf=missingFacts(_fr).slice(0,2).join(", ");setLogFixPrompt(_fr);setNotifs(function(ns){return [{id:"fix_"+e.routeId+"_"+ns.length,icon:"",route:e.routeId,text:"You just reported conditions on "+_fr.name+" — it's still missing "+_mf+". Open it to add what you know.",fix:true,tab:"routes",routeId:e.routeId,cat:"conditions"}].concat(ns);});}})();return;}setLogs(p=>[...p,e]);const _savedNew=syncLogToDb(e,false,null);(function(){const _fr=routeById(e.routeId);if(_fr&&missingFacts(_fr).length){const _mf2=missingFacts(_fr).slice(0,2).join(", ");setLogFixPrompt(_fr);setNotifs(function(ns){return [{id:"fix_"+e.routeId+"_"+ns.length,icon:"",route:e.routeId,text:"You just logged "+_fr.name+" — it's still missing "+_mf2+". Open the route to add what you know.",fix:true,tab:"routes",routeId:e.routeId,cat:"conditions"}].concat(ns);});}})();if(e.crewId){const _rc=crews.find(function(cc){return cc.id===e.crewId;});if(_rc&&(_rc.members||[]).some(function(m){return m.climberId!==0;})){setNotifs(function(ns){if(ns.some(function(n){return n.recap===e.crewId;}))return ns;return [{id:"nshow_"+e.crewId,icon:"",recap:e.crewId,text:"Did your crew make it? Mark who showed, then vouch for who you climbed with.",read:false,cat:"crew"}].concat(ns);});}}if(["Summit","Send","Onsight","Flash","Redpoint","Lead","Repeat"].indexOf(e.tickType)>=0){const _cel={tick:e.tickType};setCelebrate(_cel);try{if(navigator.vibrate)navigator.vibrate([12,40,18]);}catch(_e){/* vibration is optional; a device without it simply does not buzz */}/* Clears only ITS OWN overlay: a badge this log earned replaces it, and must not be cut short. */setTimeout(function(){setCelebrate(function(c){return c===_cel?null:c;});},2300);}/* A sun vote is filed, under the climber's NAME, only for a report KNOWN to be public: a new log takes its visibility from the stored setting (0272), so until tripReportsDefault has loaded it counts as private -- fail closed. A private report's vote reaches the route through route_private_conditions (0515), never as a contribution, whose contributor column anyone can read. */const _isPub=function(x: LogClimbSheetEntry){return x.visibilityFromSetting?tripReportsDefault==="public":x.visibility==="public";};if(e.sunVote&&_isPub(e))addSunReport(e.routeId,{vote:e.sunVote,note:e.sunNote});showToast(uid?(e.visibility==="private"?"Logged ✓ — saved to your logbook (only you can see it)":e.visibility==="friends"?"Logged ✓ — saved to your logbook and shared with your friends":e.visibility==="crew"?"Logged ✓ — saved to your logbook and shared with your crew":"Logged ✓ — saved to your logbook and shared to this climb's conditions"):"Logged on this device — sign in to keep it and share the conditions");/* AFTER A SHARED CLIMB: App decides whether the log tagged anyone it can name. */if(!e.scoutOnly&&onSharedClimb){/* after the send celebration above (2.3 s), not underneath it */const _shared=onSharedClimb;const _route=logModal;const _after=["Summit","Send","Onsight","Flash","Redpoint","Lead","Repeat"].indexOf(e.tickType)>=0?2400:0;setTimeout(function(){_shared(e,_route);},_after);}giveLogVouches(e.vouchFor||[],(routeById(e.routeId)||{}).name||"a climb",e.date||"",_savedNew);}}/></Suspense>;
}
