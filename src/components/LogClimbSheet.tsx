import { Suspense } from "react";
import type { Dispatch, SetStateAction } from "react";
import OverlaySkeleton from "./OverlaySkeleton.tsx";
import { C, MOUNTAINS, catOf, pubFirst, ME, summitedLog } from "../../ClimbMatchCore.jsx";
import { countsAsSend } from "../../lib/ticks.js";
import { gradeNumFor } from "../../lib/grade.js";
import { LogAscent } from "../../lib/lazyScreens.js";
import { deleteLogEntry } from "../../lib/deleteLogEntry.js";
import { giveVouch, updateVouch, deleteClimbLog } from "../../lib/db";

/* logModal&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
interface LogClimbSheetArea { lat?: number | null; lng?: number | null; name?: string; areaType?: string | null }
/** A route as the log form opens it: a catalog row or a thin database one. */
interface LogClimbSheetRoute { id: string | number; name?: string; mountainId?: string; _dbArea?: LogClimbSheetArea | null; [k: string]: unknown }
/** A logged climb or a conditions report. */
interface LogClimbSheetEntry { id?: string | number; _dbId?: string | number | null; gpxTrack?: unknown; sunVote?: unknown; [k: string]: unknown }
/** What the log form hands back on save. */
interface LogClimbSheetSaved { id?: string | number; /** the stored row an opened log came from */ _editDbId?: string | number; /** made in this visit of the form (so it is found by its id, never by a position) */ _fresh?: boolean; /** the kind it was saved as: a conditions report or a climb */ _srcCond?: boolean; editIndex?: number | null; scoutOnly?: boolean; routeId: string | number; sunVote?: string; sunNote?: string; vouchFor: Array<string | number>; crewId?: string | number; fa?: boolean; user?: unknown; date?: string; tickType: string; visibility?: string; gpxTrack?: unknown; [k: string]: unknown }
interface LogClimbSheetPerson { id: string | number; name?: string; avatar?: string }
interface LogClimbSheetVouch { _targetId: string | number; _dbId?: string | number | null; [k: string]: unknown }
interface LogClimbSheetNotif { id: string; recap?: string | number; [k: string]: unknown }
/** A list as a state updater receives it: read with some/map, written to by concat. Its index type is never so that an updater's own array literal (a different shape from the stored rows) concatenates with it. */
interface LogClimbSheetList<T> { readonly length: number; readonly [n: number]: never; join(separator?: string): string; slice(start?: number, end?: number): never[]; some(test: (item: T) => unknown): boolean; map<U>(f: (item: T) => U): U[] }
export interface LogClimbSheetProps {
  addGpxTrack: (route: LogClimbSheetRoute, pts: unknown) => void;
  withdrawLogTrack: (route: LogClimbSheetRoute, pts: unknown) => void;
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
  /** The climber's logbook could not be read, so the summit moment says nothing about which entry this is. */
  logsUnavailable?: boolean;
  /** The logbook is still being read: nothing may be counted from it yet. */
  logsLoading?: boolean;
  routeById: (id: string | number) => LogClimbSheetRoute | undefined;
  setBadgeAt: Dispatch<SetStateAction<number>>;
  setCondReports: Dispatch<SetStateAction<LogClimbSheetEntry[]>>;
  /** The vouches you have given that are LIVE now: the log form ticks a vouch only if it is here, and a save gives only the ones not here. */
  givenVouches: LogClimbSheetList<LogClimbSheetVouch>;
  /** Your given vouches have not been read yet, or the read failed: givenVouches is then NOT the list of who you have vouched for. */
  givenVouchesUnavailable: boolean;
  setGivenVouches: (update: (pp: LogClimbSheetList<LogClimbSheetVouch>) => unknown) => void;
  setLogEditData: (v: null) => void;
  setLogModal: (v: null) => void;
  setLogModalFocus: (v: null) => void;
  setLogs: Dispatch<SetStateAction<LogClimbSheetEntry[]>>;
  setNotifs: (update: (ns: LogClimbSheetList<LogClimbSheetNotif>) => unknown) => void;
  showToast: (t: string, d?: number) => void;
  /** Saves the entry to the account. Resolves to the log's row id, or null when it did not save (signed out, or the write failed). quiet: say nothing on failure (the open form shows it). failed: filled in with why it did not save, "refused" (an answer the account will not take) or "waiting". */
  syncLogToDb: (entry: LogClimbSheetEntry, scoutOnly: boolean, dbId: string | number | null | undefined, opts?: { quiet?: boolean; failed?: string }) => Promise<string | null>;
  tripReportsDefault: string;
  uid: string | null | undefined;
  /** The account's row id for a log made in this visit, once its first save has come back. */
  logDbIdOf: (id: string | number) => string | number | null | undefined;
  /** Marks a log made in this visit as deleted, so no save still on its way writes it back, and resolves with its account row id once any such save has finished (null: it never reached the account). */
  logDeleted: (id: string | number) => Promise<string | number | null | undefined>;
  /** The form's "this climb's page is still missing…" row: opens the climb with its contribute form. */
  onSuggestFix: (route: LogClimbSheetRoute) => void;
  /** The form's "Climb with them again" row. */
  onClimbAgain: (people: LogClimbSheetPerson[], route: LogClimbSheetRoute, date: string) => void;
}
export default function LogClimbSheet({logsUnavailable,logsLoading,addGpxTrack,withdrawLogTrack,addLogTopo,addSunReport,withdrawSunReport,addWaypointEdit,condReports,connections,crews,logCrewMates,logEditData,logModal,logModalFocus,logs,routeById,setBadgeAt,setCondReports,givenVouches,givenVouchesUnavailable,setGivenVouches,setLogEditData,setLogModal,setLogModalFocus,setLogs,setNotifs,showToast,syncLogToDb,tripReportsDefault,uid,logDbIdOf,logDeleted,onSuggestFix,onClimbAgain}: LogClimbSheetProps){

  /* ONE-TAP VOUCHES FROM THE LOG FORM, one path for a new log and an edit (owner 2026-12-09, fourth review).
     Who to vouch for is decided ONCE, here, against the vouches that are LIVE now (givenVouches), not inside a state
     updater (React may run an updater twice) and not against the log's stored vouchFor (a vouch taken back on a
     profile stayed "given" there for ever). A partner who already holds a live vouch is skipped: the DB keeps one row
     per (from_id, to_id) and giveVouch upserts it, so a second one-tap vouch would replace a full vouch with an empty
     one. "Vouched for" is said only once the post SUCCEEDS; a failed post comes back out of givenVouches, so the form
     shows it unticked and ticking it again retries.
     WHAT IT SAYS, AND WHAT IT RESTS ON (owner 2026-12-09, migration 0640): the row is labelled "I'd climb with them again",
     so the tap posts exactly that statement and no stars, skills or words. Every vouch rests on a climb the two share, and
     this one rests on THIS log: `saved` resolves to the log's row id once it has reached the account, and the vouch is
     posted then. A log that did not save backs nothing, so the vouch is taken back out and the toast says so. */
  const giveLogVouches=function(ids: ReadonlyArray<string | number>, routeName: string, date: string, saved: Promise<string | null>){
    /* YOUR VOUCHES UNREAD: givenVouches is [] then, so every stored id would look new and be re-posted. Give nothing until they have loaded (the form offers no vouch row then either). */
    if(givenVouchesUnavailable)return;
    /* A VOUCH THAT IS NOT SHOWING IS NOT LIVE (0640): one whose climb is gone (needsClimb) is off their profile, so ticking that partner here brings it back, resting on THIS log. Its stars and words are kept; "I'd climb with them again" is set, since that is what the row says. */
    /* ...unless the team holds or removed it: that vouch cannot be given again or brought back from here, so it counts as given and the tick does nothing. */
    const live=givenVouches.map(function(v: LogClimbSheetVouch){return v;}).filter(function(v: LogClimbSheetVouch){return !v.needsClimb||!!v.removed||!!v.held;}).map(function(v: LogClimbSheetVouch){return String(v._targetId);});
    const stale=givenVouches.map(function(v: LogClimbSheetVouch){return v;}).filter(function(v: LogClimbSheetVouch){return !!v.needsClimb&&!!v._dbId&&!v.removed&&!v.held&&ids.some(function(cid){return String(cid)===String(v._targetId);});});
    const bringBack=function(me: string){stale.forEach(function(old: LogClimbSheetVouch){saved.then(function(logId){if(!logId)throw new Error("the climb did not save");return updateVouch(me,old._targetId,JSON.stringify({ratings:old.ratings,skills:old.skills,text:old.text,wouldClimbAgain:true,practicedOn:old.practicedOn}),{kind:"log",logId:logId}).then(function(){return logId;});}).then(function(lid){setGivenVouches(function(pp2){return pp2.map(function(x: LogClimbSheetVouch){return x===old?Object.assign({},x,{needsClimb:false,wouldClimbAgain:true,route:routeName,climb:{kind:"log",logId:lid,crewId:null,date:date,routeId:null,areaId:null,place:routeName}}):x;});});setTimeout(function(){showToast("Your vouch for "+(old.targetName||"them")+" is showing again, with this climb");},600);}).catch(function(){setTimeout(function(){showToast("Couldn’t bring that vouch back — it still isn’t showing. Open their profile to pick a climb for it.");},700);});});};
    const staleIds=stale.map(function(v: LogClimbSheetVouch){return String(v._targetId);});
    const made: Array<{ id: string | number; first: string; v: LogClimbSheetVouch }>=[];
    ids.forEach(function(cid){const cl=(connections||[]).find(function(c){return c.id===cid;});if(!cl)return;const k=String(cl.id);if(live.indexOf(k)>=0||staleIds.indexOf(k)>=0||made.some(function(m){return String(m.id)===k;}))return;made.push({id:cl.id,first:pubFirst(cl),v:{_targetId:cl.id,targetName:cl.name||null,targetAvatar:cl.avatar||null,from:ME.name,avatar:ME.avatar,route:routeName,date:date,ratings:{},skills:[],text:"",wouldClimbAgain:true}});});
    if(!made.length&&!stale.length)return;
    if(made.length)setGivenVouches(function(pp){return made.map(function(m){return m.v;}).concat(pp.map(function(x: LogClimbSheetVouch){return x;}));});
    if(!uid){if(made.length)setTimeout(function(){showToast("Vouch saved on this device — sign in to add it to their record");},600);return;}
    /* Signed in from here on: each toast below is said when its write RESOLVES. */
    bringBack(uid);
    made.forEach(function(m){saved.then(function(logId){if(!logId)throw new Error("the climb did not save");return giveVouch(uid,m.id,JSON.stringify({ratings:{},skills:[],text:"",wouldClimbAgain:true}),{kind:"log",logId:logId}).then(function(row){return {row:row,logId:logId};});}).then(function(got){const row=got.row;if(!row)throw new Error("the vouch did not post");/* The vouch carries the climb it rests on, so editing it later opens on THIS log rather than falling to the newest shared climb. */setGivenVouches(function(pp2){return pp2.map(function(x: LogClimbSheetVouch){return x===m.v?Object.assign({},x,{_dbId:row.id,removed:!!row.removed,held:!!row.held,climb:{kind:"log",logId:got.logId,crewId:null,date:date,routeId:null,areaId:null,place:routeName}}):x;});});setTimeout(function(){showToast(row.removed?"ClimbMatch Safety removed your vouch for "+m.first+" earlier, and it is still removed. You can appeal from Profile → Vouches.":row.held?"ClimbMatch Safety is still reviewing your vouch for "+m.first+", so it isn’t showing yet.":"Vouched for "+m.first+" — added to their record");},600);}).catch(function(err: { message?: string } | null){/* a typed list has map, not filter: map is the copy filter needs */setGivenVouches(function(pp2){return pp2.map(function(x: LogClimbSheetVouch){return x;}).filter(function(x: LogClimbSheetVouch){return x!==m.v;});});/* The database's own reason when it gave one (already vouched, the partner said they were not on this climb, a block): "tick it again" would send the climber round a loop that cannot succeed. */const _why=err&&err.message&&!/did not save|did not post/.test(err.message)?err.message:"";setTimeout(function(){showToast(_why?("Couldn’t post that vouch — "+_why):"Couldn’t post that vouch — it hasn’t reached their profile. Open the log and tick it again to retry.");},700);});});
  };
  /* A sun vote is filed, under the climber's NAME, only for a report KNOWN to be public: a new log takes its visibility
     from the stored setting (0272), so until tripReportsDefault has loaded it counts as private -- fail closed. A private
     report's vote reaches the route through route_private_conditions (0515), never as a contribution, whose contributor
     column anyone can read. */
  const isPub=function(x: LogClimbSheetEntry){return x.visibilityFromSetting?tripReportsDefault==="public":x.visibility==="public";};
  /* WHICH ENTRY IS THIS LOG? The form saves the same log many times in one visit (the tick, then each section), and App
     may re-read the list from the account in between, so a position cannot be trusted: it would write one climb over
     another. A log is found by its own id, then by its account row; only a log from before this (no id, no row: a
     guest's, or an example) falls back to the position the form opened it at. -1: not in the list (yet). */
  const locate=function(list: LogClimbSheetEntry[], e: { id?: string | number; _editDbId?: string | number; _fresh?: boolean; editIndex?: number | null }){
    let k=-1;
    if(e.id!=null)k=list.findIndex(function(y){return !!y&&y.id===e.id;});
    if(k<0){const d=e._editDbId!=null?e._editDbId:(e.id!=null?logDbIdOf(e.id):null);if(d!=null)k=list.findIndex(function(y){return !!y&&y._dbId===d;});}
    if(k<0&&!e._fresh&&e._editDbId==null&&typeof e.editIndex==="number")k=e.editIndex;
    return k;
  };
  /* stay: the form is still open (the tick just saved, a section was left, a pause in typing). The screen itself says
     Logged and Saved, so nothing is toasted over it (owner, 2026-12-09); a save that FAILS still says so (syncLogToDb). */
  const onSave=function(e: LogClimbSheetSaved, opts?: { stay?: boolean; onResult?: (ok: boolean, why?: string) => void }){
    const stay=!!(opts&&opts.stay);
    /* The form is told whether the write LANDED: it said Saved the moment it handed the log over, and a save that failed stayed "Saved" and was never sent again (review, 2026-12-09). */
    const told=opts&&opts.onResult;const sync=function(entry: LogClimbSheetEntry, cond: boolean, dbId: string | number | null | undefined){const how: { quiet: boolean; failed?: string }={quiet:stay};const p=syncLogToDb(entry,cond,dbId,how);/* a signed-in save resolves to the row id, or null when it did not land */if(told)p.then(function(rowId){told(!!rowId,how.failed);});return p;};
    /* A badge this save earns is celebrated: BadgeWatcher counts what appears just after this stamp, then lets go. */
    const _bAt=Date.now();setBadgeAt(_bAt);setTimeout(function(){setBadgeAt(function(a){return a===_bAt?0:a;});},7000);
    const routeName=(routeById(e.routeId)||{}).name||"a climb";
    if(e.editIndex!=null){
      const srcCond=!!e._srcCond,tgtCond=!!e.scoutOnly;
      const list=srcCond?condReports:logs;
      const k=locate(list,e);
      const old=k>=0?list[k]:undefined;
      const dbId=(old&&old._dbId)||e._editDbId||(e.id!=null?logDbIdOf(e.id):null)||null;
      const merged: LogClimbSheetEntry=Object.assign({},e,{_dbId:dbId,_rowId:old&&old._rowId});
      /* undefined: this save says nothing of the track, so the one it had stays. NULL IS "REMOVE TRACK" and must go through: testing for any empty value put the removed track straight back (audit 2026-12-25). */
      if(merged.gpxTrack===undefined&&old&&old.gpxTrack)merged.gpxTrack=old.gpxTrack;
      /* The form says nothing of the typed partner names when it opened before they were read. The log goes on not knowing them, so App fills them in once they are; without the mark, the NEXT edit took "not known" for "none" and deleted them. */
      if(merged.typedPartners===undefined)merged._pnPending=true;
      if(srcCond===tgtCond){(tgtCond?setCondReports:setLogs)(function(p){return k>=0&&k<p.length?p.map(function(y,i){return i===k?merged:y;}):p.concat([merged]);});}
      else{(srcCond?setCondReports:setLogs)(function(p){return p.filter(function(_,i){return i!==k;});});(tgtCond?setCondReports:setLogs)(function(p){return p.concat([merged]);});}
      /* THE SUN VOTE FOLLOWS THE EDIT (review 2026-11-23): on a public report it is re-filed, replacing the climber's
         earlier row (0515), when the vote or its note changed; a vote cleared on edit, or a report made private, takes
         the filed vote back. */
      const pubNow=isPub(merged),pubWas=!!old&&isPub(old);
      if(merged.sunVote&&pubNow){if(!(old&&pubWas&&old.sunVote===merged.sunVote&&String(old.sunNote||"")===String(merged.sunNote||"")))addSunReport(e.routeId,{vote:merged.sunVote,note:merged.sunNote});}
      else if(old&&old.sunVote&&pubWas)withdrawSunReport(e.routeId);
      const saved=sync(merged,tgtCond,dbId);
      /* A vouch rests on THIS log (0640) and is posted once it has reached the account. Only when the climber finishes: a save made in the background gives none. */
      if(!stay)giveLogVouches(e.vouchFor||[],routeName,e.date||"",saved);
      if(!stay&&!uid)showToast(tgtCond?"Report updated on this device — sign in to keep it":"Log updated on this device — sign in to keep it");
      return k;
    }
    if(e.scoutOnly){
      const at=condReports.length;
      setCondReports(function(p){return p.concat([e]);});
      sync(e,true,null);
      if(e.sunVote&&isPub(e))addSunReport(e.routeId,{vote:e.sunVote,note:e.sunNote});
      if(!stay)showToast(uid?"Conditions reported":"Report saved on this device — sign in so the next party sees it");
      return at;
    }
    const at=logs.length;
    setLogs(function(p){return p.concat([e]);});
    const saved=sync(e,false,null);
    if(e.crewId){const _rc=crews.find(function(cc){return cc.id===e.crewId;});if(_rc&&(_rc.members||[]).some(function(m){return m.climberId!==0;})){setNotifs(function(ns){if(ns.some(function(n){return n.recap===e.crewId;}))return ns;return [{id:"nshow_"+e.crewId,icon:"",recap:e.crewId,text:"Did your crew make it? Mark who showed, then vouch for who you climbed with.",read:false,cat:"crew"}].concat(ns);});}}
    /* A SEND IS FELT, NOT COVERED: the form's own Logged band is the celebration now, so the buzz stays and the overlay does not. */
    if(["Summit","Send","Onsight","Flash","Redpoint","Pinkpoint","Lead","Swapped leads","Solo","Repeat"].indexOf(e.tickType)>=0){try{if(navigator.vibrate)navigator.vibrate([12,40,18]);}catch(_e){/* vibration is optional; a device without it simply does not buzz */}}
    if(e.sunVote&&isPub(e))addSunReport(e.routeId,{vote:e.sunVote,note:e.sunNote});
    if(!stay)giveLogVouches(e.vouchFor||[],routeName,e.date||"",saved);
    if(!stay)showToast(uid?"Logged ✓ — saved to your logbook":"Logged on this device — sign in to keep it and share the conditions");
    return at;
  };
  /* The delete was announced before the DB round trip and its rejection was swallowed, so a failed delete looked
     identical to a successful one. deleteLogEntry puts the entry back and says so. A log made in this visit may still be
     on its way to the account (no row id yet): its row is deleted once that save lands, or it would come back on reload. */
  const onDelete=function(idx: number, scoutOnly?: boolean, id?: string | number, dbId?: string | number){
    const cond=scoutOnly!==undefined?!!scoutOnly:!!(logEditData&&logEditData.scoutOnly);
    const list=cond?condReports:logs;
    const k=locate(list,{id:id,_editDbId:dbId,_fresh:id!=null&&dbId==null&&!(logEditData&&(logEditData as { _idx?: number })._idx!=null),editIndex:idx});
    if(k<0)return;
    const had=!!list[k]._dbId;
    deleteLogEntry({idx:k,scoutOnly:cond,logs:logs,condReports:condReports,setLogs:setLogs,setCondReports:setCondReports,showToast:showToast,uid:uid});
    /* Told about every delete of a log made in this visit, so a save still uploading cannot write it back. Its row is deleted once known; and because the save's own re-read of the account may have listed that row again in the meantime, it is taken out of both lists when the delete lands. */
    if(id!=null){const settled=logDeleted(id);if(uid&&!had)settled.then(function(d){if(d==null)return;return deleteClimbLog(d).then(function(){const drop=function(p: LogClimbSheetEntry[]){return p.filter(function(y){return !(y&&y._dbId===d);});};setLogs(drop);setCondReports(drop);});}).catch(function(){showToast("Couldn’t delete that from your account. It may come back when the app reloads; delete it again from Completed.");});}
  };
  /* THE CLIMBER'S SUMMITS SO FAR, for the summit moment's register: how many, and the latest by the day climbed. Null when the logbook could not be read, or is still being read: an outage is not "your first summit", and neither is a list that has not arrived. */
  const summitBook=logsUnavailable||logsLoading?null:(function(){
    const mine=logs.filter(function(l){return !l.scoutOnly&&summitedLog(l)&&typeof l.date==="string";});
    let last: LogClimbSheetEntry | null=null;
    mine.forEach(function(l){if(!last||String(l.date)>String(last.date))last=l;});
    const lr=last?routeById((last as LogClimbSheetEntry).routeId as string):undefined;
    const area=lr&&lr._dbArea;
    const name=lr?((area&&area.areaType==="peak"&&area.name)||lr.name||""):"";
    return {count:mine.length,last:last&&name?{name:name,date:String((last as LogClimbSheetEntry).date)}:null};
  })();
  /* THE CLIMBER'S SENDS SO FAR IN THIS CLIMB'S DISCIPLINE, for the send moment's one line: how many, and the hardest grade among them as a number. The profile's Hardest logged rule (countsAsSend). Null when the logbook could not be read: an outage is not "your first". */
  const sendBook=logsUnavailable||logsLoading?null:(function(){
    const cat=catOf(logModal);let n=0;let best: number | null=null;let unknown=false;
    logs.forEach(function(l){
      if(l.scoutOnly||!countsAsSend(l.tickType as string,cat))return;
      /* A send whose climb has not been read (no signal: only downloaded climbs resolve) may be in this discipline or not. Skipped, it made a fortieth send "Your first sport climb in the logbook". */
      const r=routeById(l.routeId as string);if(!r){unknown=true;return;}if(catOf(r)!==cat)return;
      n++;const num=gradeNumFor(r.grade,cat);if(num!=null&&(best==null||num>best))best=num;
    });
    if(unknown)return null;
    return {n:n,best:best};
  })();
  return <Suspense fallback={<OverlaySkeleton C={C} label="Loading…"/>}><LogAscent summitBook={summitBook} sendBook={sendBook} liveVouchesUnavailable={givenVouchesUnavailable} liveVouchIds={givenVouches.map(function(v: LogClimbSheetVouch){return v;}).filter(function(v: LogClimbSheetVouch){return !v.needsClimb||!!v.removed||!!v.held;}).map(function(v: LogClimbSheetVouch){return String(v._targetId);})} route={logModal} existing={logEditData} defaultVisibility={tripReportsDefault} connections={connections} crewMates={logCrewMates} meId={uid} peakCoord={(function(){const m=MOUNTAINS.find(function(mm){return mm.id===logModal.mountainId;})||logModal._dbArea||{};return m.lat!=null?{lat:m.lat,lng:m.lng,name:m.name}:null;})()} onAddWaypoint={(wp: unknown)=>addWaypointEdit(logModal,wp,"logged")} onAddGpxTrack={(pts: unknown)=>addGpxTrack(logModal,pts)} onWithdrawGpxTrack={(pts: unknown)=>withdrawLogTrack(logModal,pts)} onAddTopo={(t: unknown)=>addLogTopo(logModal,t)} focus={logModalFocus} onClose={()=>{setLogModal(null);setLogEditData(null);setLogModalFocus(null);}} onDelete={onDelete} onSave={onSave} onSuggestFix={onSuggestFix} onClimbAgain={onClimbAgain}/></Suspense>;
}
