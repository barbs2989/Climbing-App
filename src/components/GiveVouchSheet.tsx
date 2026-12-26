import { Suspense, useEffect, useState } from "react";
import OverlaySkeleton from "./OverlaySkeleton.tsx";
import { C, pubFirst } from "../../ClimbMatchCore.jsx";
import { GiveVouch } from "../../lib/lazyScreens.js";
import { updateVouch, giveVouch, useVouchClimbsWith } from "../../lib/db";
import type { Dispatch, SetStateAction } from "react";

/** Who the vouch is for: an example climber or a real profile. */
interface GiveVouchSheetFriend { id?: string | number | null; name: string; avatar?: string; _crewClimb?: { route: { id: string | number; name?: string }; date?: string | null } | null }
/** One climb the two share, which a vouch can rest on (0640): a log of yours naming them, or a crew trip you were both on. */
export interface VouchClimb { kind: "log" | "trip"; logId: string | null; crewId: string | null; date: string; routeId: string | null; areaId: string | null; place: string }
/** A vouch you have given (or are giving). */
interface GiveVouchSheetVouch {
  _targetId?: string | number | null;
  _dbId?: string;
  /** The climb it rests on, as the sheet picked it. */
  climb?: VouchClimb | null;
  /** The climb it rested on is gone, so it is not showing until it is pointed at another. */
  needsClimb?: boolean;
  /** That climb's name, for the card. */
  route?: string;
  /** Its catalog id, when it is a catalog climb, so the card can open it. */
  routeId?: string;
  ratings?: unknown;
  skills?: unknown;
  text?: string;
  wouldClimbAgain?: unknown;
  practicedOn?: string;
  targetName?: string | null;
  targetAvatar?: string | null;
  [k: string]: unknown;
}
/** One logbook entry, as the shared-climb list reads it. */
interface GiveVouchSheetLog { id?: string | number; _dbId?: string | null; date?: string; routeId?: string | number | null; partnerIds?: Array<string | number | null | undefined>; partners?: string[] }
/** A notification row. */
interface GiveVouchSheetNotif { id: string; icon: string; text: string; read: boolean; cat: string }

/* giveVouchWith&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export interface GiveVouchSheetProps {
  giveVouchWith: GiveVouchSheetFriend;
  givenVouches: GiveVouchSheetVouch[];
  logs: GiveVouchSheetLog[];
  routeById: (id: string | number | null | undefined) => { id: string | number; name?: string } | undefined;
  setGiveVouchWith: Dispatch<SetStateAction<GiveVouchSheetFriend | null>>;
  setGivenVouches: Dispatch<SetStateAction<GiveVouchSheetVouch[]>>;
  setNotifs: Dispatch<SetStateAction<GiveVouchSheetNotif[]>>;
  showToast: (msg: string, ms?: number) => void;
  uid: string | null | undefined;
  /** Opens "log a climb" with this climber already set as the partner: the way to a shared climb when there is none yet. */
  onLogClimbWith: (friend: GiveVouchSheetFriend) => void;
}

/** What the voucher SAID, as `vouches.reason` stores it. The climb is not in here: it is the row's own (0640). */
const reasonOf=function(v: GiveVouchSheetVouch){return JSON.stringify({ratings:v.ratings,skills:v.skills,text:v.text,wouldClimbAgain:v.wouldClimbAgain,practicedOn:v.practicedOn});};

export default function GiveVouchSheet({giveVouchWith,givenVouches,logs,routeById,setGiveVouchWith,setGivenVouches,setNotifs,showToast,uid,onLogClimbWith}: GiveVouchSheetProps){
  const f=giveVouchWith;
  /* A REAL climber, signed in: the climbs you share come from the database, which is also what checks the vouch when it
     is posted. Anyone else (a guest, or an example climber, whose id is a number) gets the same rule from the logbook on
     this device, so the sheet asks for a shared climb everywhere. */
  const real=!!uid&&typeof f.id==="string";
  const sharedQ=useVouchClimbsWith(real?(f.id as string):null,real);
  const together=function(l: GiveVouchSheetLog){return (l.partnerIds||[]).indexOf(f.id)>=0||(l.partners||[]).indexOf(f.name)>=0;};
  /* A climb logged with them that has not reached the account yet: the database cannot list it until it has, and "you
     share no climb" would be wrong meanwhile. The log save refreshes this read when it lands. */
  /* ...for a while. A log whose save FAILED stays in the logbook without a row id for the rest of the visit, and waiting on it for ever would leave the sheet on "Loading" with no way to the Log-a-climb step. After 20 s the list is taken as it is. */
  const [waited,setWaited]=useState(false);
  useEffect(function(){const t=setTimeout(function(){setWaited(true);},20000);return function(){clearTimeout(t);};},[]);
  const saving=real&&!waited&&!!sharedQ.data&&!sharedQ.data.length&&logs.some(function(l){return together(l)&&!l._dbId;});
  const local: VouchClimb[]=real?[]:(function(){const out: VouchClimb[]=[];if(f._crewClimb&&f._crewClimb.route&&f._crewClimb.route.id!=null)out.push({kind:"trip",logId:null,crewId:"crew:"+f._crewClimb.route.id,date:f._crewClimb.date||"",routeId:typeof f._crewClimb.route.id==="string"?f._crewClimb.route.id:null,areaId:null,place:f._crewClimb.route.name||""});logs.slice().sort(function(a,b){return String(b.date||"").localeCompare(String(a.date||""));}).forEach(function(l,ix){if(!together(l))return;const r=routeById(l.routeId);out.push({kind:"log",logId:String(l._dbId||l.id||("local"+ix)),crewId:null,date:l.date||"",routeId:r&&typeof r.id==="string"?r.id:null,areaId:null,place:(r&&r.name)||""});});return out;})();
  const climbs: VouchClimb[] | undefined=real?(saving?undefined:sharedQ.data):local;
  const close=function(){setGiveVouchWith(null);};
  const initialV=f.id!=null?givenVouches.find(function(x){return x._targetId===f.id;}):undefined;
  return <Suspense fallback={<OverlaySkeleton C={C} label="Loading…"/>}><GiveVouch key={/* The form reads `initial` once, when it opens. Opened before your vouches had loaded, it stayed blank while the save took the EDIT path, so one star replaced the words and skills of the vouch you already gave (vouch audit, 2026-12-25). It is drawn afresh once that vouch arrives. */initialV?"edit":"new"} friend={f} initial={initialV} prefer={f._crewClimb&&f._crewClimb.route&&f._crewClimb.route.id!=null?{routeId:f._crewClimb.route.id,date:f._crewClimb.date||null}:null} climbs={climbs} climbsLoading={real&&(sharedQ.isLoading||saving)} climbsError={real&&sharedQ.isError&&!sharedQ.data} onLogClimb={function(){close();onLogClimbWith(f);}} onClose={close} onSave={(v0: GiveVouchSheetVouch)=>{const v=Object.assign({},v0,{targetName:(f&&f.name)||v0.targetName||null,targetAvatar:(f&&f.avatar)||v0.targetAvatar||null,needsClimb:!v0.climb});const _old=v&&v._targetId!=null?givenVouches.find(function(x){return x._targetId===v._targetId;}):null;if(_old){/* EDITING the vouch you already gave: one row per (from_id, to_id), so this rewrites it in place: its words, and (0640) the shared climb it rests on. No "you vouched" notification -- it is the same vouch. */if(real&&!_old._dbId){showToast("That vouch is still posting — try again in a moment.");return;}const _nv=Object.assign({},_old,{climb:v.climb||_old.climb||null,needsClimb:v.climb?false:_old.needsClimb,route:v.climb?v.route:_old.route,routeId:v.climb?v.routeId:_old.routeId,ratings:v.ratings,skills:v.skills,text:v.text,wouldClimbAgain:v.wouldClimbAgain,practicedOn:v.practicedOn});setGivenVouches(function(pp){return pp.map(function(x){return x===_old?_nv:x;});});if(real){updateVouch(uid,_old._targetId,reasonOf(_nv),v.climb||null).then(function(){showToast("Vouch updated for "+pubFirst(f));}).catch(function(err){setGivenVouches(function(pp){return pp.map(function(x){return x===_nv?_old:x;});});showToast((err&&err.message)?("Couldn’t save those changes — "+err.message):"Couldn’t save those changes — your earlier vouch is unchanged. Try again.",3600);});}/* SAID ONLY ONCE IT IS TRUE: for a real climber the toast waits for the write (above); the database now refuses a vouch for more reasons than a dropped connection. An example climber has no profile to post to, signed in or not. */if(!real)showToast(uid?"Vouch updated on this device only — this climber has no ClimbMatch profile to post it to":"Vouch updated on this device — sign in to post it to their profile");close();return;}if(!v.climb){/* the form does not post without one; a new vouch with no climb is never written */return;}setGivenVouches(pp=>[v,...pp]);if(real){giveVouch(uid,v._targetId,reasonOf(v),v.climb).then(function(row){if(!row)throw new Error("it did not reach ClimbMatch");setGivenVouches(function(pp){return pp.map(function(x){return x===v?Object.assign({},x,{_dbId:row.id,removed:!!row.removed,held:!!row.held}):x;});});/* A vouch posted again after being withdrawn is the same vouch (0640): one the team removed or holds comes back that way, and is not "posted". */if(row.removed||row.held){showToast(row.removed?"ClimbMatch Safety removed this vouch earlier, and it is still removed. You can appeal from Profile → Vouches.":"ClimbMatch Safety is still reviewing this vouch, so it isn’t showing yet.",5200);return;}setNotifs(function(ns){return [{id:"vou_"+Date.now(),icon:"",text:"You vouched for "+pubFirst(f),read:false,cat:"requests"}].concat(ns);});showToast("Vouch posted for "+pubFirst(f));}).catch(function(err: { message?: string } | null){/* a vouch is a trust artefact about someone ELSE — "Vouch posted" while the write was discarded left it visible only to its author */setGivenVouches(function(pp){return pp.filter(function(x){return x!==v;});});showToast((err&&err.message)?("Couldn’t post that vouch — "+err.message):"Couldn’t post that vouch — it hasn’t reached their profile. Try again.",3600);});}if(!real){setNotifs(function(ns){return [{id:"vou_"+Date.now(),icon:"",text:"You vouched for "+pubFirst(f),read:false,cat:"requests"}].concat(ns);});showToast(uid?"Vouch saved on this device only — this climber has no ClimbMatch profile to post it to":"Vouch saved on this device — sign in to post it to their profile");}close();}}/></Suspense>;
}
