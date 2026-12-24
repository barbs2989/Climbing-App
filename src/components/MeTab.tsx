import { tx } from "../../lib/tapWords.js";
import { C, ME, FALLBACK_AV, MeH, AVAIL_SLOT_OPTS, availSlotOn, cById, pubName, profileGradeRows } from "../../ClimbMatchCore.jsx";
import Av from "./Av.tsx";
import { uploadProfilePhoto, saveProfileAvatar, saveProfilePhotoAlts, saveProfilePhotos, removeProfilePhoto, revokeVouch } from "../../lib/db";
import PhotoStrip from "./PhotoStrip.tsx";
import { USE_DB } from "../../lib/supabase";
import VerifyEmailPanel from "../../lib/VerifyEmailPanel.jsx";
import ActionIcon from "./ActionIcon.tsx";
import { BTN_PRIMARY, BTN_SECONDARY } from "../../lib/buttonStyles.js";
import Chevron from "./Chevron.tsx";
import { clickable } from "../../lib/clickable";
import { MyFiledReports } from "../../lib/UserReports";
import { UnresolvedClimbsNote } from "../../lib/RouteLookupStatus.jsx";
import SpeedProfile from "./SpeedProfile.tsx";
import { saveProfile } from "../../lib/auth";
import { createPortal } from "react-dom";
import { POP_BACK } from "../../lib/popupChrome.js";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import { canAppeal, openAppeal } from "../../lib/reportBus";
import FullProfile, { type ProfileClimber, type ProfileRoute } from "./FullProfile.tsx";
import MatchReadinessCard, { type MatchReadinessRow } from "./MatchReadinessCard.tsx";

import type { Dispatch, MutableRefObject, ReactNode, SetStateAction } from "react";
import { usePaneTop } from "../../lib/usePaneTop.js";
import { recapYear } from "./YearInClimbing.tsx";

/** The profile as App's editor keeps it; only what this tab writes is named. */
interface MeTabProfile { [k: string]: unknown }
/** A climb log; only what the counts and the recap read. */
interface MeTabLog { routeId: string | number; tickType?: string | null; date?: string | null; scoutOnly?: boolean | null }
/** A route, as a logged climb names one. */
interface MeTabRoute { id: string | number; name: string; grade?: string | null; discipline?: string | null; style?: string | null }
/** A vouch you gave. */
interface MeTabGivenVouch { _targetId: string | number; _dbId?: string | null; targetName?: string; targetUsername?: string | null; targetShowName?: boolean; targetAvatar?: string; route: string; date: string; [k: string]: unknown }
/** What to call the climber a vouch is for, as their profile does: their name when they show it, else their @username. */
const givenName=(v: MeTabGivenVouch, fallback: string): string=>(v.targetShowName&&v.targetName)?v.targetName:v.targetUsername?"@"+v.targetUsername:(v.targetName||fallback);
/** The signed-in session; only the email is read. */
interface MeTabSession { user?: { email?: string | null } | null }
/** A live read, as the hooks hand it back; only the rows this tab reads. */
interface MeTabQuery<T> { data?: T | null; isError?: boolean }

export interface MeTabProps {
  /** The pencil button that opens the profile editor at a section. */
  MeEdit: (props: { sec: string; what: string }) => ReactNode;
  avaAdding: boolean;
  filedReportsUnavailable: boolean;
  givenVouches: MeTabGivenVouch[];
  logs: ReadonlyArray<MeTabLog>;
  logsUnavailable: boolean;
  meTabOn: string;
  myAvail: string[];
  /** How many areas you listed in Find partners (My areas); null while that read is out. */
  myAreasN: number | null;
  /** The listed-areas read FAILED (not merely still loading). */
  myAreasFailed: boolean;
  /** Your saved objectives could not be read. */
  objectivesUnavailable: boolean;
  /** Opens the My areas sheet (App's openMyAreas). */
  openMyAreas: () => void;
  /** Opens sign-in: a guest's areas cannot be saved, so My areas asks them to sign in, as the Menu's Listed areas tile does. */
  onSignIn: () => void;
  /** Your received vouches are still loading. */
  vouchesLoading: boolean;
  myFiledQ: MeTabQuery<unknown[]> | null;
  /** YOU, as other climbers' FullProfile shows you: App's myPublicClimber. */
  myPublic: ProfileClimber;
  mySpeedFtHr: number | null;
  myWeek: unknown;
  openEdit: (sec?: unknown) => void;
  /** App's openRoute: a vouch's or a logged climb's route. */
  openRoute: (r: { id: string | number; name: string }) => void;
  photoAddErr: string;
  photoAdding: boolean;
  profileLoaded: boolean;
  profilePhotoAlts: Record<string, string>;
  profilePhotos: string[];
  profileReadFailed: boolean;
  /** The route lookup FullProfile reads (App's profRouteById). */
  profRouteById: (id: string | number) => ProfileRoute | null | undefined;
  routeById: (id: string | number | null | undefined) => MeTabRoute | null | undefined;
  session: MeTabSession | null;
  setAvaAdding: Dispatch<SetStateAction<boolean>>;
  setGiveVouchWith: Dispatch<SetStateAction<unknown>>;
  setGivenVouches: Dispatch<SetStateAction<MeTabGivenVouch[]>>;
  setMeTab: Dispatch<SetStateAction<string>>;
  setMySpeedFtHr: Dispatch<SetStateAction<number | null>>;
  setPhotoAddErr: Dispatch<SetStateAction<string>>;
  setPhotoAdding: Dispatch<SetStateAction<boolean>>;
  setProfile: Dispatch<SetStateAction<MeTabProfile>>;
  setProfilePhotoAlts: Dispatch<SetStateAction<Record<string, string>>>;
  /** Takes the list, a function of it, or what a removal hands back (which may be empty). */
  setProfilePhotos: (next: SetStateAction<string[]> | ReadonlyArray<string | null> | null) => void;
  setRecapOpen: Dispatch<SetStateAction<boolean>>;
  /** Opens a logged climb's report. */
  setReport: (a: unknown) => void;
  setResumeFor: Dispatch<SetStateAction<unknown>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  setTab: Dispatch<SetStateAction<string>>;
  setVerified: Dispatch<SetStateAction<boolean>>;
  setVouchesGivenOpen: Dispatch<SetStateAction<boolean>>;
  /** Closes "Vouches you've given" and returns to the tab it was opened from (an alert on Home opens it). */
  closeVouchesGiven: () => void;
  showToast: (t: string, d?: number) => void;
  toggleAvail: (k: string) => void;
  uid: string | null;
  verifHydratedRef: MutableRefObject<boolean>;
  verificationUnavailable: boolean;
  verified: boolean;
  verifyNudge: number;
  vouchesGivenOpen: boolean;
  vouchesInUnavailable: boolean;
  wishlist: Array<string | number>;
}

/* tab==="me" -- YOUR PROFILE IS THE PAGE OTHER CLIMBERS READ (owner, profile redesign 2026-12-02). This draws FullProfile
   itself, with `own`: the same header, tabs (Overview · Skills · Vouches · Objectives) and Overview order, plus the pieces
   only you get -- an Edit on each section (openEdit at that section), your photo and pace editable in place, the
   availability switches, a card naming what your match % reads, your Year in Climbing and filed reports, and the vouches
   you gave. There is no Preview button any more (owner, 2026-12-16): the tab already reads as others see it. There is no Activity tab any more: its
   Logbook shortcuts duplicated the bar's Logbook tab, and its sends moved into the shared order. */
export default function MeTab({MeEdit,avaAdding,filedReportsUnavailable,givenVouches,logs,logsUnavailable,meTabOn,myAvail,myAreasN,myAreasFailed,objectivesUnavailable,openMyAreas,onSignIn,vouchesLoading,myFiledQ,myPublic,mySpeedFtHr,myWeek,openEdit,openRoute,photoAddErr,photoAdding,profileLoaded,profilePhotoAlts,profilePhotos,profileReadFailed,profRouteById,routeById,session,setAvaAdding,setGiveVouchWith,setGivenVouches,setMeTab,setMySpeedFtHr,setPhotoAddErr,setPhotoAdding,setProfile,setProfilePhotoAlts,setProfilePhotos,setRecapOpen,setReport,setResumeFor,setSettingsOpen,setTab,setVerified,setVouchesGivenOpen,closeVouchesGiven,showToast,toggleAvail,uid,verifHydratedRef,verificationUnavailable,verified,verifyNudge,vouchesGivenOpen,vouchesInUnavailable,wishlist}: MeTabProps){
  /* Each tab is a new page: it opens at the top. "profile" and "activity" are the old names, kept so a link or a stored state still lands. */
  const tab=["overview","skills","vouches","objectives"].includes(meTabOn)?meTabOn:"overview";
  usePaneTop(null,tab);
  /* WHAT YOUR MATCH % CAN READ: compat()'s inputs on YOUR side of a pair, each with where it is set. */
  const _mo: unknown=(ME as { matchObjectiveIds?: unknown }).matchObjectiveIds;const _objN=Array.isArray(_mo)?_mo.length:wishlist.length;
  const _pace=mySpeedFtHr!=null?mySpeedFtHr:(Number(ME.hikingSpeedFtHr)||null);
  const _grades=profileGradeRows(ME).filter(g=>g.grade||g.follow).length;
  const _discN=(ME.disciplines||[]).length;
  const _where: boolean | null=((!objectivesUnavailable&&_objN)||myAreasN)?true:(myAreasN==null||objectivesUnavailable)?null:false;
  /* YOUR PROFILE ROW IS WHERE disciplines AND grades COME FROM. Signed in, until it has loaded they are unknown, and after a failed read they stay unknown: "No disciplines picked yet." is a claim about the account that an outage must not make (check:outage, run 48367509405). */
  const _profUnk=!!uid&&USE_DB&&(profileReadFailed||!profileLoaded);const _profUnkTxt=profileReadFailed?"Couldn’t check just now.":"Checking your profile…";
  const rows: MatchReadinessRow[]=[
    {k:"discs",label:"What you climb",ok:_discN>0?true:_profUnk?null:false,detail:_discN?_discN+(_discN===1?" discipline":" disciplines"):_profUnk?_profUnkTxt:"No disciplines picked yet.",action:(_discN||_profUnk)?undefined:{label:"Edit",aria:"Edit your disciplines",onClick:()=>openEdit("grades")}},
    {k:"grades",label:"Your grades",ok:_grades>0?true:_profUnk?null:false,detail:_grades?_grades+(_grades===1?" grade on file":" grades on file"):_profUnk?_profUnkTxt:"No grades yet.",action:(_grades||_profUnk)?undefined:{label:"Edit",aria:"Edit your grades",onClick:()=>openEdit("grades")}},
    {k:"where",label:"Where you climb",ok:_where,detail:_where===null?((myAreasFailed||objectivesUnavailable)?"Couldn’t check where you climb just now.":"Checking your listed areas…"):_where?[_objN?_objN+(_objN===1?" mountain objective":" mountain objectives"):"",myAreasN?myAreasN+(myAreasN===1?" listed area":" listed areas"):""].filter(Boolean).join(" · "):"No listed areas or mountain objectives yet.",action:_where?undefined:(uid&&USE_DB)?{label:"My areas",aria:"Open My areas to list where you climb",onClick:openMyAreas}:{label:"Sign in",aria:"Sign in to list where you climb",onClick:onSignIn}},
    {k:"free",label:"When you’re free",ok:myAvail.length>0?true:_profUnk?null:false,detail:myAvail.length?"Set below, under Availability.":_profUnk?_profUnkTxt:"Not set yet. Tap the times below.",action:undefined},
    {k:"pace",label:"Your pace",ok:_pace!=null?true:_profUnk?null:false,detail:_pace!=null?"Set below, under Speed profile.":_profUnk?_profUnkTxt:"Not set yet. Add it under Speed profile below.",action:undefined},
    {k:"verified",label:"Verified email",ok:verified?true:(uid&&verificationUnavailable)?null:false,detail:verified?"Verified.":(uid&&verificationUnavailable)?"Couldn’t check just now.":(uid&&USE_DB)?"Not yet. Verify it above.":uid?"Not verified yet.":"Sign in to verify your email."}
  ];
  const avatar=(!ME.avatar||ME.avatar===FALLBACK_AV)&&(!uid||profileLoaded)&&!profileReadFailed?<label title="Add a profile photo" style={{position:"relative",display:"block",lineHeight:0,borderRadius:"50%",cursor:avaAdding?"default":"pointer"}}><Av src={ME.avatar} size={72}/><span aria-hidden="true" style={{position:"absolute",right:-3,bottom:-3,width:24,height:24,borderRadius:"50%",background:C.actionSolid,border:"2px solid "+C.surface,color:C.onSolid,fontSize:16,fontWeight:800,lineHeight:"20px",textAlign:"center",boxSizing:"border-box"}}>{avaAdding?"…":"+"}</span><input type="file" accept="image/*" aria-label={avaAdding?"Uploading your profile photo":"Add a profile photo"} disabled={avaAdding} className="cm-file-input" onChange={function(e){const f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;if(!uid){const local=URL.createObjectURL(f);setProfile(function(pp){return Object.assign({},pp,{avatar:local});});showToast("Photo added on this device — sign in to keep it");return;}setAvaAdding(true);uploadProfilePhoto(f).then(function(url){return saveProfileAvatar(uid,url).then(function(){return url;});}).then(function(url){setAvaAdding(false);setProfile(function(pp){return Object.assign({},pp,{avatar:url});});showToast("Profile photo added");}).catch(function(err){setAvaAdding(false);showToast((err&&err.message)||"Couldn’t upload that photo. Check your connection and try again.");});}}/></label>:undefined;
  const actions=<div style={{display:"flex",gap:8}}><button onClick={openEdit} title="Edit your profile, grades and disciplines" style={{...BTN_PRIMARY(C),flex:1}}>Edit profile</button><button onClick={()=>setSettingsOpen(true)} title="Account and privacy settings" style={{...BTN_SECONDARY(C),flex:1}}>Settings</button></div>;
  const notices=<>{(profileReadFailed||logsUnavailable||vouchesInUnavailable)?<div style={{fontSize:11.5,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:8,padding:"8px 9px",marginTop:12,lineHeight:1.45}}>{"Couldn’t load all of your profile just now, so some of it may be missing. Try again in a moment."}</div>:null}{uid&&USE_DB&&!verified&&!verificationUnavailable?<VerifyEmailPanel email={session&&session.user&&session.user.email} nudge={verifyNudge} onVerified={()=>{setVerified(true);verifHydratedRef.current=true;showToast("Email verified ✓");}}/>:null}</>;
  const availability=<div style={{background:C.card,borderRadius:12,border:"1px solid "+C.border,padding:"12px 16px"}}><div style={{fontSize:12,color:C.textMuted,marginBottom:10,lineHeight:1.5}}>When you usually get out.</div><div style={{display:"flex",gap:4}}>{AVAIL_SLOT_OPTS.map(o=>{const on=availSlotOn(myWeek,o[0]);return <button key={o[0]} onClick={()=>toggleAvail(o[0])} aria-pressed={on} style={{flex:"1 1 0",minWidth:0,padding:"8px 2px",borderRadius:8,border:"1px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textSub,fontSize:11.5,fontWeight:700,cursor:"pointer",textAlign:"center",lineHeight:1.25}}>{o[1]}</button>;})}</div>{!myAvail.length?<div style={{fontSize:11.5,color:C.textMuted,marginTop:10,fontStyle:"italic"}}>Not set yet — partners will see you as open to any schedule.</div>:null}</div>;
  const evidenceExtra=<><UnresolvedClimbsNote missing={logs.filter(l=>!routeById(l.routeId)).length}/>{recapYear(logs)!=null?<div {...clickable(()=>setRecapOpen(true))} style={{background:C.blueBg,border:"1px solid "+C.blueDim,borderRadius:12,padding:"12px 15px",marginBottom:14,cursor:"pointer",display:"flex",alignItems:"center",gap:12}}><div aria-hidden="true" style={{display:"flex",flexShrink:0}}><ActionIcon name="mountain" size={26} color={C.blue}/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:14.5,fontWeight:700}}>{"Your "+recapYear(logs)+" Year in Climbing"}</div><div style={{fontSize:11.5,color:C.textSub,marginTop:1}}>{tx("Tap to see your year wrapped — and share it.")}</div></div><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></div>:null}{(myFiledQ&&myFiledQ.data&&myFiledQ.data.length)?<div style={{marginBottom:14}}><MeH>Reports you’ve filed</MeH><MyFiledReports/></div>:filedReportsUnavailable?<div style={{marginBottom:14}}><MeH>Reports you’ve filed</MeH><div style={{background:C.card,borderRadius:12,border:"1px solid "+C.border,padding:"12px 16px",fontSize:12,color:C.textMuted,lineHeight:1.5}}>Couldn’t load the reports you’ve filed — try again in a moment.</div></div>:null}</>;
  const vouchesFooter=<>{givenVouches.length?<button onClick={()=>setVouchesGivenOpen(true)} style={{width:"100%",minHeight:44,display:"flex",alignItems:"center",gap:12,padding:"12px 16px",marginTop:12,background:C.card,border:"1px solid "+C.border,borderRadius:8,cursor:"pointer",color:C.text,textAlign:"left"}}><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><ActionIcon name="check" size={18} color={C.blue}/></span><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700}}>{"Vouches you've given · "+givenVouches.length}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:1}}>Only you see this list. Edit or withdraw one.</div></div><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></button>:null}</>;
  /* VOUCHES YOU'VE GIVEN is a modal over the whole screen, so it is drawn whatever profile tab is under it. It lived in the Vouches tab's footer, closed by an effect on any other tab, so a flag set from anywhere else opened nothing (and a walk had to pre-select the tab, which made the tab's own lines read as the overlay opening). */
  const givenPage=vouchesGivenOpen?createPortal(<div onClick={closeVouchesGiven} onKeyDown={e=>{if(e.key==="Escape")closeVouchesGiven();}} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Vouches you've given" style={{position:"fixed",inset:0,background:C.bg,zIndex:1300,overflowY:"auto",overscrollBehavior:"contain",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}}><div onClick={e=>e.stopPropagation()} style={{minHeight:"100%"}}><div style={{position:"sticky",top:0,background:C.surface,borderBottom:"1px solid "+C.border,padding:"calc(12px + env(safe-area-inset-top)) 16px 12px",display:"flex",alignItems:"center",gap:12,zIndex:2}}><button title="Back" aria-label="Back" onClick={closeVouchesGiven} style={POP_BACK}>{"←"}</button><div style={{fontSize:15,fontWeight:700}}>Vouches you've given</div></div><div style={{padding:"16px 16px 40px"}}><div style={{fontSize:12.5,color:C.textMuted,lineHeight:1.5,marginBottom:13}}>Climbers you vouched for. Edit what you said, or withdraw it.</div><div style={{display:"flex",flexDirection:"column",gap:8}}>{givenVouches.map((v,i)=>{const c=cById(v._targetId);return <div key={i} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px"}}><Av src={(c&&c.avatar)||v.targetAvatar||FALLBACK_AV} size={36}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700}}>{c?pubName(c):givenName(v,"A climber")}</div>{(v.removed||v.held)?<div style={{fontSize:11.5,color:C.amber,marginTop:1,lineHeight:1.4}}>{v.removed?"Removed by ClimbMatch Safety. It isn’t showing.":"Hidden while ClimbMatch Safety reviews it."}{v._dbId&&canAppeal()?<button onClick={()=>{openAppeal({kind:"vouch",id:v._dbId,label:"this vouch’s removal"});}} style={{marginLeft:6,background:"none",border:"none",padding:0,color:C.amber,fontSize:11.5,fontWeight:700,textDecoration:"underline",cursor:"pointer"}}>Appeal</button>:null}</div>:v.needsClimb?<div style={{fontSize:11.5,color:C.amber,marginTop:1,lineHeight:1.4}}>Not showing: the climb it rested on no longer counts. Edit it to pick another climb you did together.</div>:<div style={{fontSize:11.5,color:C.textMuted,marginTop:1}}>{[v.route,v.date].filter(Boolean).join(" · ")}</div>}</div><button onClick={()=>{/* the list stays open under the sheet (9850 over 1300): closing it first left ✕ on the Profile tab (owner, 2026-12-23) */setGiveVouchWith(c||{id:v._targetId,name:v.targetName||"A climber",username:v.targetUsername||undefined,showName:!!v.targetShowName,avatar:v.targetAvatar||FALLBACK_AV,objectiveIds:[]});}} aria-label={"Edit your vouch for "+(c?pubName(c):givenName(v,"this climber"))} style={{flexShrink:0,background:"none",border:"1px solid "+C.blueDim,color:C.blue,borderRadius:8,padding:"8px 12px",fontSize:12,fontWeight:700,cursor:"pointer"}}>Edit</button>{(uid&&v._dbId)?<button onClick={()=>{askConfirm({title:"Withdraw this vouch?",confirmLabel:"Withdraw"}).then(function(ok){if(!ok)return;setGivenVouches(function(pp){return pp.filter(function(x){return x!==v;});});revokeVouch(uid,v._targetId).then(function(){showToast("Vouch withdrawn");}).catch(function(err){setGivenVouches(function(pp){return pp.indexOf(v)>=0?pp:[v].concat(pp);});showToast((err&&err.message)?("Couldn’t withdraw that vouch — "+err.message):"Couldn’t withdraw that vouch. Try again.",3600);});});}} style={{background:"none",border:"1px solid "+C.border,color:C.textMuted,borderRadius:8,padding:"8px 12px",fontSize:12,fontWeight:700,cursor:"pointer",flexShrink:0}}>Revoke</button>:null}</div>;})}</div></div></div></div>,document.body):null;
  return <><FullProfile climber={myPublic} onClose={()=>setTab("today")} notify={showToast} routeById={profRouteById} mySpeedFtHr={mySpeedFtHr} onOpenRoute={openRoute} onResume={c=>setResumeFor(c)} onOpenReport={a=>setReport(a)} own={{profilePending:_profUnk?(profileReadFailed?"failed":"loading"):undefined,tab,onTab:setMeTab,pencil:(sec,what)=><MeEdit sec={sec} what={what}/>,avatar,actions,notices,matchCard:<MatchReadinessCard rows={rows}/>,speed:<SpeedProfile climber={ME} editable override={mySpeedFtHr} onSave={function(v){const prev=mySpeedFtHr;const n=Math.min(6000,Math.max(100,Math.round(Number(v)||0)));setMySpeedFtHr(n);if(uid)saveProfile(uid,{hiking_speed_ft_hr:n}).then(function(r){if(r&&r.error){setMySpeedFtHr(prev);showToast("Couldn’t save your pace — it is unchanged.");}});}}/>,availability,photos:<PhotoStrip photos={profilePhotos} alts={profilePhotoAlts} onDescribe={function(url,d){const next=Object.assign({},profilePhotoAlts,{[url]:d});if(!uid){setProfilePhotoAlts(next);return Promise.resolve();}return saveProfilePhotoAlts(uid,next,profilePhotos).then(function(row){setProfilePhotoAlts((row&&row.photo_alts)||{});});}} busy={photoAdding} err={photoAddErr} onAdd={function(file,preview){setPhotoAddErr("");if(!uid){setProfilePhotos(function(p){return [preview,...(p||[])];});showToast("Photo added on this device — sign in to keep it");return;}setPhotoAdding(true);uploadProfilePhoto(file).then(function(url){const next=[url].concat(profilePhotos||[]);return saveProfilePhotos(uid,next).then(function(){setProfilePhotos(next);showToast("Photo added ✓");});}).catch(function(e){setPhotoAddErr((e&&e.message)||"Couldn’t add that photo. Check your connection and try again.");}).finally(function(){setPhotoAdding(false);});}} onRemove={function(url){setPhotoAddErr("");if(!uid){setProfilePhotos(function(p){return (p||[]).filter(function(x){return x!==url;});});if(typeof url==="string"&&url.slice(0,5)==="blob:"){try{URL.revokeObjectURL(url);}catch(e){/* an object URL that is already revoked needs no revoking */}}showToast("Photo removed from this device");return Promise.resolve();}return removeProfilePhoto(uid,url,profilePhotos).then(function(next){setProfilePhotos(next);showToast("Photo removed");}).catch(function(e){showToast("Couldn’t remove that photo — "+((e&&e.message)||"try again"));throw e;});}}/>,evidenceExtra,vouchesFooter,vouchesUnavailable:!!(uid&&vouchesInUnavailable),vouchesLoading,objectivesUnavailable}}/>{givenPage}</>;
}
