// Moved out of ClimbMatchCore.jsx verbatim so it can load lazily, off the first-paint
// bundle. It is rendered only from App (ClimbMatch.jsx) behind React.lazy + Suspense.
//
// FIRST RUN IS A STEPPED SETUP, one question per screen: welcome -> username -> photo -> home area ->
// climbing -> about you -> notifications -> "You're all set". Redesigned 2026-11-14 (owner: "make it
// look professional and complete with good ui and ux"), after a walkthrough as a new climber and a
// survey of how Strava, KAYA, Mountain Project, theCrag, Bumble BFF, Hinge, Meetup and Playtomic
// onboard people:
//   * On a phone it is a full-screen sheet; at 1024px+ it is a centred card with the steps listed in
//     a rail beside it, instead of a phone column floating in an empty window.
//   * "Step 2 of 6", one primary button per step, and "Skip for now" as a text link where a step is
//     optional -- never two buttons that do the same thing.
//   * Username: clean suggestions from the display name and a live "available / taken" line, so a
//     taken name is known before Continue (lib/username.js usernameIdeas, lib/db.js isUsernameFree).
//   * Home area: a typed town is matched AS YOU TYPE against our own town catalog (0544 places,
//     lib/db.js searchHomeTowns), and a pick records WHICH town it is (profiles.home_place_id).
//   * Climbing: a grade box only for each discipline picked; "About you" adds EXPERIENCE LEVEL
//     (profiles.level), which Partners filters by and setup had never asked.
//   * A finish screen with the profile as others see it and the next steps (Partners, photo, areas),
//     the KAYA "set up 0/6" idea, instead of a toast.
//
// WHAT IS REQUIRED (owner, 2026-11-14). A signed-in account must choose a USERNAME, a HOME AREA and
// its CLIMBING (disciplines, plus one grade when a picked discipline has a grade ladder); there is
// no Skip setup for it, only Sign out. The username is saved the moment Continue is pressed, because
// it is locked once chosen (0432: one change in the first 7 days) and must not wait on the last step.
// Photo, about-you and notifications stay optional. A guest, with no account to keep anything in,
// can still skip the lot. Zip and photo are asked for where they matter instead: Partners offers a
// zip for its distance searches (it lists climbers without one since 2026-11-24), and sending a request asks for a photo.
// A CLIMB, NOT A FORM (owner 2026-12-25, the "alive and interactive" mock-ups, approved the same day). On a phone
// the steps are knots on one rope up the left side (src/components/SetupRope.tsx): finishing a step ties its knot
// and the rope below turns orange, and the step label reads "Pitch 2 of 7". A signed-in climber's last question is
// new and skippable, "Pick a first objective" (src/components/FirstObjectivePick.tsx): climbs near the home town
// just given, of the kinds and grades just given, or a search; the pick is saved to Objectives before the finish
// screen names it. The finish screen is a summit: the ridge is drawn, and the climber signs a summit register
// (src/components/SummitRegister.tsx) before Go to Home and the next steps appear. Every question setup asked
// before is still asked, in the same order and saved the same way. Nothing moves until a tap, and nothing moves
// at all under reduced motion.
// EDITING (opened over a profile that already has disciplines) is the climbing step alone, as it
// always was -- preceded by the username step for an older account that never chose one -- and it
// closes on Save, with no finish screen.
//
// Each answer is stored where the profile editor stores it, so the two cannot disagree: the photo
// is uploaded and saved the moment it is chosen (saveProfileAvatar says why it cannot wait), the
// alerts are the Settings switches themselves (lib/notif-pref.js), and the rest goes back to App's
// onFinish, which writes the same columns saveEdit writes.
import Switch from "../src/components/Switch.tsx";
import { USE_DB } from "./supabase";
import { SOLID_LEDGE } from "./buttonStyles.js";
import { clickable } from "./clickable";
import { useEffect, useRef, useState } from "react";
import { usePaneTop } from "./usePaneTop.js";
import { C, DISC, GENDERS, HERO_BG, HERO_SHEEN, LEVEL_DESC, LVL, MOUNTAINS, PROFILE_GRADES, VL, YDSL, fuzzyMatch, localYmd, shortDate } from "../ClimbMatchCore.jsx";
import { isUsernameFree, saveProfileAvatar, searchHomeTowns, uploadProfilePhoto } from "./db";
import { saveProfile } from "./auth";
import { cleanUsername, usernameIdeas, usernameProblem, usernameSaveError, USERNAME_GRACE_DAYS } from "./username";
import { homeFromDevice } from "./homeFromDevice";
import { NOTIF_FLAGS } from "./notif-pref";
import { POP_BACK } from "./popupChrome.js";
import { useWideScreen } from "./wideLayout.js";
import DiscIcon from "../src/components/DiscIcon.tsx";
import ActionIcon from "../src/components/ActionIcon.tsx";
import Av from "../src/components/Av.tsx";
import SetupRope from "../src/components/SetupRope.tsx";
import SummitRegister from "../src/components/SummitRegister.tsx";
import FirstObjectivePick from "../src/components/FirstObjectivePick.tsx";
import { FONT_DISPLAY, FONT_MONO } from "./fonts.js";
import { gradeNumFor } from "./grade.js";

// The Settings > Notifications switches, in the words that screen uses.
const NOTIF_COPY = { crew: ["Crew updates", "Members joining, a climb coming up, how it went"], conditions: ["Condition reports", "Someone reports conditions on a climb you logged"], objectives: ["Your objectives", "Someone logs a climb you saved, one you didn’t send is back in season, or a target day you set has passed"], requests: ["Requests & vouches", "Friend / crew requests and vouches"], discussion: ["Discussion", "Replies to you, @mentions, and new comments where you posted"] };

// A Google account's photo, at a size worth keeping: its URL ends in a size suffix (=s96-c).
const bigGooglePhoto = (u) => String(u || "").replace(/=s\d+(-c)?$/, "=s400-c");

// Disciplines with a grade ladder: picking one of these means a grade is asked for before Continue.
const GRADED_DISC = ["rock", "bouldering", "alpine", "ice", "mixed", "aid"];

// Each step's name in the desktop rail and its icon above the question.
const STEP_META = { username: ["Username", "user"], photo: ["Photo", "camera"], home: ["Home area", "pin"], climb: ["Your climbing", "mountain"], about: ["About you", "partners"], alerts: ["Notifications", "bell"], objective: ["First objective", "mountain"] };

const LOGO = (size) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{display:"block",flexShrink:0}}><rect width="24" height="24" rx="5.5" fill={C.bg}/><g transform="translate(-1.44 -1.44) scale(0.42)" fill="none" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 50 L24 14 L33.5 33" stroke={C.brand}/><path d="M33.5 33 L42.5 22 L54 50" stroke={C.text}/><circle cx="33.5" cy="33" r="5.4" fill={C.bg} stroke="none"/><circle cx="33.5" cy="33" r="3.3" stroke={C.brand} strokeWidth="2.8"/></g></svg>;

export default function Onboarding({hasZip,onFinish,onSkip,onSignOut,onUsernameSaved,onDone,initial,onHelp,uid,googlePhoto,avatarNow,onAvatarChange,notifPrefs,onNotifChange,onFirstObjective}){
  const wide=useWideScreen();
  const [home,setHome]=useState(initial&&(initial.homeArea||initial.location)||"");const [disc,setDisc]=useState(initial&&initial.disciplines||[]);
  const [sg,setSg]=useState(initial&&initial.sportGrade||"N/A");const [tg,setTg]=useState(initial&&initial.tradGrade||"N/A");const [bg,setBg]=useState(initial&&initial.boulderGrade||"N/A");
  /* Ice, mixed and aid have no grade column: their grade lives in `climb_grades` (0237), as the profile
     editor writes it. An emptied grade is DELETED from the map, keeping any lead/follow role. */
  const [cg,setCg]=useState(initial&&initial.climbGrades||{});
  const setCgGrade=(k,v)=>setCg(m=>{const o={...m};const x={...(o[k]||{})};if(v&&v!=="N/A")x.grade=v;else delete x.grade;if(Object.keys(x).length)o[k]=x;else delete o[k];return o;});
  /* Frozen at open, like needUser below: finishing writes disciplines into App's profile (our `initial`),
     and a live re-read would flip a first run into EDITING under the finish screen. */
  const [editing]=useState(()=>!!(initial&&initial.disciplines&&initial.disciplines.length));
  const tog=v=>setDisc(d=>d.includes(v)?d.filter(x=>x!==v):[...d,v]);
  const areas=MOUNTAINS.filter(m=>m.id!=="world");
  const [homeQ,setHomeQ]=useState(()=>{const a=areas.find(x=>x.id===home);return a?a.name:home;});
  const [gender,setGender]=useState(initial&&initial.gender||"");
  const [level,setLevel]=useState(initial&&LVL[initial.level]?initial.level:"");
  /* Detected location: the zip is offered for partner search only when the lookup found one, and only with a box the climber can untick. */
  const [locBusy,setLocBusy]=useState(false);const [locErr,setLocErr]=useState("");const [zip,setZip]=useState("");/* The zip the climber TYPED under a picked US town (owner note 2026-11-26, the new-climber partner walk): a typed town saved no zip, so partner search asked for one again on Find partners. Never guessed from the town (lib/homeFromDevice.js: the nearest zip centre picked Leavenworth's neighbour). */const [zipTyped,setZipTyped]=useState(false);const [useZip,setUseZip]=useState(true);
  /* Typed-town lookup (submit only) and whether the box now holds a confirmed match. */
  const [towns,setTowns]=useState(null);const [townBusy,setTownBusy]=useState(false);const [townErr,setTownErr]=useState("");const [homeOkd,setHomeOkd]=useState(false);
  /* 0544: WHICH town the box names (a places.id), kept from the profile until the climber types over it. homeTyped: only a climber who has typed is shown matches -- the label already on file is not re-searched on open. */
  const [homePlaceId,setHomePlaceId]=useState(initial&&initial.homePlaceId||null);const [homeTyped,setHomeTyped]=useState(false);
  const toTown=function(t){return {location:t.name+", "+t.region,detail:t.county||"",placeId:t.id};};
  const townFail="Couldn’t look that up just now — you can keep what you typed.";
  /* Matches as you type: the catalog is our own table, so the OpenStreetMap no-type-ahead rule that held this to Enter no longer applies. */
  useEffect(function(){if(!USE_DB||!homeTyped||homeOkd||home)return;var q=(homeQ||"").trim();if(q.length<2)return;var live=true;var t=setTimeout(function(){setTownErr("");setTownBusy(true);searchHomeTowns(q,null,6).then(function(rs){if(!live)return;setTownBusy(false);setTowns(rs.map(toTown));}).catch(function(){if(!live)return;setTownBusy(false);setTowns(null);setTownErr(townFail);});},350);return function(){live=false;clearTimeout(t);};},[homeQ,homeTyped,homeOkd,home]);
  const [ava,setAva]=useState(avatarNow||"");const [avaBusy,setAvaBusy]=useState(false);const [avaErr,setAvaErr]=useState("");
  /* REQUIRED MODE: a real account. Guests keep every skip -- there is no account to require anything of. */
  const required=!!(uid&&USE_DB);
  /* Frozen at open: once the username is saved, App's profile (our `initial`) has one, and a live
     re-read would drop the step from `steps` and shift every later step's index under the climber. */
  const [needUser]=useState(()=>required&&!((initial&&initial.username)||"").trim());
  const [ideas]=useState(()=>usernameIdeas((initial&&initial.name)||""));
  const [un,setUn]=useState(()=>needUser?(ideas[0]||""):"");const [unErr,setUnErr]=useState("");const [unBusy,setUnBusy]=useState(false);const [unSaved,setUnSaved]=useState(!needUser);
  /* The live check: "" (nothing to say) | "checking" | "free" | "taken" | "unknown" (the read failed -- Continue still tries, and the save is the judge). */
  const [unState,setUnState]=useState("");
  /* The photo step needs somewhere to keep the photo: an account. Signed out there is no step rather than one that previews and forgets. */
  const steps=editing?(needUser?["username","climb"]:["climb"]):["intro"].concat(needUser?["username"]:[],required?["photo"]:[],["home","climb","about","alerts"],/* An objective is kept in the account, so only an account is asked for one. */required&&onFirstObjective?["objective"]:[]);
  const [si,setSi]=useState(0);const step=steps[si];const paneRef=useRef(null);usePaneTop(paneRef,si);
  const [doneShown,setDoneShown]=useState(false);
  /* The first objective: the row picked, the save in flight, why it failed, and the one that was stored (what the summit names). */
  const [obj,setObj]=useState(null);const [objBusy,setObjBusy]=useState(false);const [objErr,setObjErr]=useState("");const [objSaved,setObjSaved]=useState(null);
  /* The summit register is signed by a tap; Go to Home and the next steps follow it. */
  const [signed,setSigned]=useState(false);
  const next=()=>setSi(i=>Math.min(i+1,steps.length-1));const back=()=>setSi(i=>Math.max(i-1,0));
  const counted=steps.filter(s=>s!=="intro");const stepNo=counted.indexOf(step)+1;
  /* The grade boxes on screen: one per picked discipline that has a ladder. A grade already on file for a discipline no longer picked is kept, not shown. */
  const gradeRows=[].concat(disc.includes("rock")?[["Sport",sg,setSg,YDSL],["Trad",tg,setTg,YDSL]]:[],PROFILE_GRADES.filter(g=>g.k==="boulder"?disc.includes("bouldering"):!g.col&&disc.includes(g.k)).map(g=>g.k==="boulder"?["Boulder",bg,setBg,VL]:[g.label,(cg[g.k]&&cg[g.k].grade)||"N/A",v=>setCgGrade(g.k,v),g.ladder]));
  /* One grade, when a picked discipline has a ladder: partner matching reads grades, and "N/A" everywhere matched nobody. */
  const gradeNeeded=disc.some(d=>GRADED_DISC.includes(d));
  const gradeOk=!gradeNeeded||gradeRows.some(r=>r[1]&&r[1]!=="N/A");
  const climbOk=disc.length>0&&gradeOk;
  const homeOk=!required||!!((homeQ||"").trim()||home);
  const finish=()=>{if(!disc.length)return;onFinish({/* homeArea is saved into profiles.location, which partner rows print as the climber's city. Send what the box shows -- the picked name or the city already on file -- and fall back to `home` so an untouched box never blanks it. */homeArea:(homeQ||"").trim()||home,homePlaceId:homePlaceId,disciplines:disc,sportGrade:sg,tradGrade:tg,boulderGrade:bg,climbGrades:cg,gender:gender,level:level,zip:/^[0-9]{5}$/.test(zip)&&useZip?zip:""},{keepOpen:!editing});if(!editing)setDoneShown(true);};
  /* SAVE THE OBJECTIVE FIRST, THEN FINISH: the summit names it, so it must be stored by then. App's handler answers { ok } and says nothing itself; a failure is said here, on the step, and the climber can try again or skip. */
  const finishWithObjective=()=>{if(!obj||objBusy||!onFirstObjective)return;setObjErr("");setObjBusy(true);Promise.resolve(onFirstObjective(obj)).then(function(r){setObjBusy(false);if(r&&r.ok){setObjSaved(obj);finish();}else setObjErr("Couldn’t save "+obj.name+" to your Objectives. Try again, or skip this for now.");}).catch(function(){setObjBusy(false);setObjErr("Couldn’t save "+obj.name+" to your Objectives. Try again, or skip this for now.");});};
  const detect=()=>{setLocErr("");setTowns(null);setLocBusy(true);homeFromDevice().then(function(r){setLocBusy(false);setHome("");setHomeQ(r.location);setHomeOkd(true);setZip(r.zip);setUseZip(true);/* The town the device names, as a catalog town when one has that exact name in that state; else it stays a label. */setHomePlaceId(null);searchHomeTowns(r.city,r.region,8).then(function(rs){var hit=rs.find(function(t){return t.region===r.region&&t.name.toLowerCase()===String(r.city||"").toLowerCase();});if(hit)setHomePlaceId(hit.id);}).catch(function(){/* the town is filled either way */});}).catch(function(e){setLocBusy(false);setLocErr((e&&e.message)||"Couldn’t find where you are — type your town instead.");});};
  const lookUp=()=>{const q=(homeQ||"").trim();if(!USE_DB||q.length<2||townBusy)return;setTownErr("");setTownBusy(true);searchHomeTowns(q,null,6).then(function(rs){setTownBusy(false);setTowns(rs.map(toTown));}).catch(function(){setTownBusy(false);setTowns(null);setTownErr(townFail);});};
  /* Upload a COPY of a picked photo (or the Google one) into our own storage, the way the profile editor does, and save it at once. The Google URL is used as it is only if its image cannot be fetched to copy. */
  const keepPhoto=(file,fallbackUrl,onDoneP)=>{setAvaErr("");setAvaBusy(true);(file?uploadProfilePhoto(file):Promise.reject(new Error("no file"))).catch(function(e){if(fallbackUrl)return fallbackUrl;throw e;}).then(function(url){return saveProfileAvatar(uid,url).then(function(){return url;});}).then(function(url){setAvaBusy(false);setAva(url);if(onAvatarChange)onAvatarChange(url);if(onDoneP)onDoneP();}).catch(function(err){setAvaBusy(false);setAvaErr((err&&err.message)||"Couldn’t save that photo. Check your connection and try again.");});};
  const takeGooglePhoto=(onDoneP)=>{const u=bigGooglePhoto(googlePhoto);setAvaBusy(true);fetch(u).then(function(r){if(!r.ok)throw new Error(String(r.status));return r.blob();}).then(function(b){keepPhoto(new File([b],"google-photo.jpg",{type:b.type||"image/jpeg"}),u,onDoneP);}).catch(function(){keepPhoto(null,u,onDoneP);});};
  /* Save the username NOW: Continue is the commitment, and the 0432 lock starts here. */
  const saveUsername=()=>{const u=cleanUsername(un);const p=usernameProblem(u);if(p){setUnErr(p);return;}if(unState==="taken"){setUnErr("@"+u+" is taken — try another.");return;}setUnErr("");setUnBusy(true);saveProfile(uid,{username:u}).then(function(r){if(r&&r.error)throw r.error;setUnBusy(false);setUnSaved(true);if(onUsernameSaved)onUsernameSaved(u);next();}).catch(function(e){setUnBusy(false);setUnErr(usernameSaveError(e,u));});};
  /* LIVE AVAILABILITY, 400 ms after typing stops. A stale answer (the box changed meanwhile) is dropped. */
  useEffect(()=>{if(step!=="username")return undefined;const u=cleanUsername(un);if(!u||usernameProblem(u)||!USE_DB){setUnState("");return undefined;}setUnState("checking");let live=true;const t=setTimeout(function(){isUsernameFree(u,uid).then(function(free){if(live)setUnState(free?"free":"taken");}).catch(function(){if(live)setUnState("unknown");});},400);return function(){live=false;clearTimeout(t);};},[un,step,uid]);
  /* No way out of a required setup but finishing it or signing out. Once the username is saved, an EDITING open may still be cancelled. */
  const canLeave=!required||(editing&&unSaved);
  const leave=canLeave&&!doneShown?onSkip:undefined;
  const finishDone=(action)=>{if(onDone)onDone(action);else if(onSkip)onSkip();};

  /* ── shared pieces ── */
  /* THE ROPE (phone, first run): the steps as knots up the left side, in place of the progress bar. The website keeps its rail of steps. */
  const rope=!wide&&!editing;
  const H=(icon,t,sub,opt)=><div style={{marginBottom:24}}>
    {icon&&!rope?<div aria-hidden="true" style={{width:44,height:44,borderRadius:12,background:C.card,border:"1px solid "+C.border,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:16}}><ActionIcon name={icon} size={21} color={C.blue}/></div>:null}
    <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}><div role="heading" aria-level={2} style={{fontFamily:FONT_DISPLAY,textTransform:"uppercase",fontSize:30,fontWeight:600,letterSpacing:0.7,color:C.text,lineHeight:1.05}}>{t}</div>{opt?<span style={{fontSize:11,fontWeight:800,letterSpacing:0.5,textTransform:"uppercase",color:C.textSub,background:C.surface,border:"1px solid "+C.border,borderRadius:20,padding:"3px 8px"}}>Optional</span>:null}</div>
    {sub?<div style={{fontSize:14,color:C.textSub,lineHeight:1.55,marginTop:8}}>{sub}</div>:null}
  </div>;
  const chip=(on)=>({padding:"12px 16px",minHeight:44,boxSizing:"border-box",borderRadius:12,border:"1.5px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"});
  const primaryStyle=(ok)=>({width:wide?"auto":"100%",minWidth:wide?220:0,minHeight:50,padding:"12px 24px",boxSizing:"border-box",background:ok?C.actionSolid:C.border,boxShadow:ok?SOLID_LEDGE(C):"none",color:ok?C.onSolid:C.textSub,border:"none",borderRadius:12,fontSize:16,cursor:ok?"pointer":"default",fontWeight:800,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8});
  const linkBtn={background:"none",border:"none",color:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer",padding:"12px 8px",minHeight:44};
  const label={display:"block",fontSize:12,color:C.label,fontWeight:800,marginBottom:8,letterSpacing:0.5,textTransform:"uppercase"};
  const field={width:"100%",minHeight:48,padding:"12px 16px",borderRadius:12,border:"1px solid "+C.field,background:C.card,color:C.text,fontSize:16,boxSizing:"border-box",outline:"none"};

  /* The footer: ONE primary action, and "Skip for now" as a text link where the step is optional. A plain
     component holding only buttons, so its remount on each render costs no focus or typing. */
  const Foot=({primary,skip,extra})=><div style={{flexShrink:0,padding:wide?"16px 44px 24px":"12px 16px calc(14px + env(safe-area-inset-bottom))",borderTop:"1px solid "+C.border,background:C.surface}}>
    <div style={{display:"flex",flexDirection:wide?"row-reverse":"column",alignItems:wide?"center":"stretch",justifyContent:"space-between",gap:wide?12:2}}>{primary}{skip?<button onClick={skip} style={linkBtn}>Skip for now</button>:(wide?(extra||<span/>):null)}</div>
    {wide&&!skip?null:(extra||null)}
  </div>;

  /* ── the steps ── */
  let body=null,foot=null;
  if(doneShown){
    const shownName=(un||(initial&&initial.username)||"").trim();
    const where=(homeQ||"").trim()||home;
    const rows=[].concat(
      [["partners","Find climbing partners","Browse climbers and crews","partners"]],
      required&&!ava?[["camera","Add a profile photo","Optional","photo"]]:[],
      required?[["pin","List the areas you climb","So climbers there can find you","areas"]]:[],
      [["mountain","Explore climbs","Conditions, beta and plans for your next objective","climbs"]]);
    const regName=((initial&&initial.name)||"").trim()||(shownName?"@"+shownName:"Climber");
    body=<div style={{textAlign:"left"}}>
      <svg viewBox="0 0 310 96" role="img" aria-label="A ridge line reaching its summit" style={{display:"block",width:"100%",maxWidth:310,height:"auto"}}><path d="M0 92 L38 70 L62 78 L104 38 L128 52 L170 8 L196 34 L226 26 L262 62 L286 54 L310 80" fill="none" stroke={C.brand} strokeWidth="2" strokeLinejoin="miter" strokeDasharray="700" style={{animation:"cm-draw 1.3s ease-out"}}/><circle cx="170" cy="8" r="4" fill={C.bg} stroke={C.brand} strokeWidth="2"/></svg>
      <div role="heading" aria-level={2} style={{fontFamily:FONT_DISPLAY,textTransform:"uppercase",fontSize:36,fontWeight:600,letterSpacing:0.7,lineHeight:1,color:C.text,marginTop:12}}>You’re all set</div>
      <div style={{fontSize:14,color:C.textSub,lineHeight:1.55,margin:"8px 0 16px"}}>{required?"":(uid?"Your setup is saved. ":"Your setup is saved on this device — sign in to keep it. ")}Every summit has a register. {signed?"You signed this one.":"Sign yours to finish."}</div>
      <SummitRegister name={regName} dateText={shortDate(localYmd(new Date()))} home={where} kinds={disc.map(k=>DISC[k]?DISC[k].label:"").filter(Boolean)} signed={signed}/>
      {signed&&objSaved?<div style={{fontSize:14,color:C.textSub,lineHeight:1.5,marginTop:12}}>Your first objective: <b style={{color:C.text}}>{objSaved.name}</b>. It is in your Objectives.</div>:null}
      {signed?<div style={{marginTop:24}}>
      <div style={{...label,textAlign:"left"}}>Next steps</div>
      <div style={{display:"flex",flexDirection:"column",gap:wide?8:8}}>{rows.map(r=><button key={r[3]} onClick={()=>finishDone(r[3])} style={{display:"flex",alignItems:"center",gap:12,width:"100%",textAlign:"left",background:C.card,border:"1px solid "+C.border,borderRadius:8,padding:"12px 16px",minHeight:60,cursor:"pointer",boxSizing:"border-box"}}><span aria-hidden="true" style={{width:38,height:38,borderRadius:12,background:C.surface,border:"1px solid "+C.border,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><ActionIcon name={r[0]} size={18} color={C.brand}/></span><span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:14,fontWeight:700,color:C.text}}>{r[1]}</span><span style={{display:"block",fontSize:13,color:C.textSub,marginTop:2,lineHeight:1.4}}>{r[2]}</span></span><span aria-hidden="true" style={{color:C.textMuted,fontSize:18,flexShrink:0}}>›</span></button>)}</div>
      </div>:null}
    </div>;
    /* ONE primary action at a time: sign, then go. The register is the last thing setup asks for, and it is one tap. */
    foot=signed?<Foot primary={<button onClick={()=>finishDone("home")} style={primaryStyle(true)}>Go to Home</button>} extra={onHelp?<button onClick={()=>{finishDone("help");}} style={{...linkBtn,display:"block",width:wide?"auto":"100%",color:C.blue,fontSize:13,textAlign:wide?"left":"center",paddingLeft:wide?0:8}}>See how ClimbMatch works →</button>:null}/>:<Foot primary={<button onClick={()=>setSigned(true)} style={primaryStyle(true)}>Sign the register</button>}/>;
  }else if(step==="intro"){
    body=<div>
      {wide?null:<div style={{padding:"calc(16px + env(safe-area-inset-top)) 0 0"}}>
        <div style={{marginBottom:16}}>{LOGO(56)}</div>
        <div role="heading" aria-level={2} style={{fontFamily:FONT_DISPLAY,textTransform:"uppercase",fontSize:36,fontWeight:600,letterSpacing:0.7,lineHeight:1,color:C.text}}>Welcome to Climb<span style={{color:C.brand}}>Match</span></div>
        <div style={{fontSize:14,color:C.textSub,lineHeight:1.5,marginTop:12}}>{counted.length} short pitches so we can match you with the right partners and climbs.</div>
      </div>}
      {wide?<div style={{marginBottom:24}}><div role="heading" aria-level={2} style={{fontSize:30,fontWeight:800,letterSpacing:-0.5,color:C.text}}>Welcome to Climb<span style={{color:C.brand}}>Match</span></div><div style={{fontSize:16,color:C.textSub,lineHeight:1.55,marginTop:8}}>A few quick questions so we can match you with the right partners and climbs.</div></div>:null}
      <div style={{padding:wide?0:"16px 0 8px",display:"grid",gridTemplateColumns:wide?"1fr 1fr":"1fr",gap:wide?16:0}}>{[["shield","Trusted conditions","Beta, live conditions, and trip reports from climbers who were just there."],["partners","Partners & crews","Find climbers near you, check their vouches, and form a crew."],["calendar","Plan every climb","Day-by-day itineraries, a what-to-bring gear list, float plans, and live forecasts."],["award","Log, list & rank","Track ascents, build and share tick-lists, and see where you land on the leaderboard."]].map(f=><div key={f[1]} style={wide?{display:"flex",gap:12,alignItems:"flex-start",background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"16px 16px"}:{padding:"12px 0",borderTop:"1px solid "+C.borderLight}}>{wide?<div style={{width:38,height:38,borderRadius:12,background:C.card,border:"1px solid "+C.border,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><ActionIcon name={f[0]} size={18} color={C.blue}/></div>:null}<div><div style={{fontSize:14,fontWeight:700,color:C.text}}>{f[1]}</div><div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginTop:2}}>{f[2]}</div></div></div>)}</div>
    </div>;
    foot=<Foot primary={<button onClick={next} style={primaryStyle(true)}>Set up my profile</button>} skip={canLeave?onSkip:null} extra={<div style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:"0 16px",marginTop:4}}>
      <span style={{fontSize:13,color:C.textMuted,alignSelf:"center"}}>Takes about a minute.</span>
      {onHelp?<button onClick={onHelp} style={{...linkBtn,color:C.blue,fontSize:13,padding:"12px 4px"}}>How ClimbMatch works →</button>:null}
      {!canLeave&&onSignOut&&!wide?<button onClick={onSignOut} style={{...linkBtn,fontSize:13,padding:"12px 4px"}}>Not you? Sign out</button>:null}
    </div>}/>;
  }else if(step==="username"){
    const u=cleanUsername(un);
    const line=unErr?[C.red,unErr,"alert"]:unState==="checking"?[C.textMuted,"Checking…",null]:unState==="free"?[C.green,"@"+u+" is available",null]:unState==="taken"?[C.red,"@"+u+" is taken — try another, or tap a suggestion.",null]:[C.textMuted,"3–20 lowercase letters, numbers or underscores.",null];
    const okToGo=!!u&&!usernameProblem(u)&&unState!=="taken"&&unState!=="checking"&&!unBusy;
    body=<div>
      {H("user","Choose your username","This is how other climbers find, mention and vouch for you.")}
      <label htmlFor="cm-onb-username" style={label}>Username</label>
      <div style={{display:"flex",alignItems:"center",borderRadius:12,border:"1.5px solid "+(unErr||unState==="taken"?C.red:unState==="free"?C.green:C.blue),background:C.card,overflow:"hidden",minHeight:50}}><span aria-hidden="true" style={{padding:"0 0 0 16px",color:C.textMuted,fontSize:16,fontWeight:700}}>@</span><input id="cm-onb-username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={un} onChange={e=>{setUn(cleanUsername(e.target.value));setUnErr("");}} onKeyDown={e=>{if(e.key==="Enter"&&okToGo)saveUsername();}} placeholder="yourname" aria-invalid={!!unErr||unState==="taken"} aria-describedby="cm-onb-username-help" style={{flex:1,minWidth:0,padding:"12px 16px 12px 2px",border:"none",background:"transparent",color:C.text,fontSize:16,outline:"none"}}/>{unState==="free"?<span aria-hidden="true" style={{paddingRight:12,display:"flex"}}><ActionIcon name="check" size={18} color={C.green}/></span>:null}</div>
      <div id="cm-onb-username-help" role={line[2]||undefined} aria-live="polite" style={{fontSize:13,color:line[0],lineHeight:1.45,marginTop:8,fontWeight:unState==="free"||unState==="taken"||unErr?700:400}}>{line[1]}</div>
      {ideas.filter(x=>x!==u).length?<div style={{marginTop:16}}><div style={label}>Suggestions</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{ideas.filter(x=>x!==u).map(x=><button key={x} onClick={()=>{setUn(x);setUnErr("");}} style={{...chip(false),padding:"8px 12px",fontSize:14}}>@{x}</button>)}</div></div>:null}
      <div style={{display:"flex",gap:12,alignItems:"flex-start",background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginTop:20,fontSize:13,color:C.textSub,lineHeight:1.5}}><span style={{flexShrink:0,marginTop:1}}><ActionIcon name="lock" size={16} color={C.amber}/></span><span><b style={{color:C.text}}>Choose carefully.</b> You can change it once in the first {USERNAME_GRACE_DAYS} days; after that it’s locked, so climbers always know who they vouched for.</span></div>
    </div>;
    foot=<Foot primary={<button onClick={saveUsername} disabled={!okToGo} style={primaryStyle(okToGo)}>{unBusy?"Saving…":"Continue"}</button>}/>;
  }else if(step==="photo"){
    const shown=ava||(googlePhoto?bigGooglePhoto(googlePhoto):"");
    const pick=(e)=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(f)keepPhoto(f,null);};
    body=<div>
      {H("camera","Add a profile photo","Not needed to find partners — it just helps them recognise you at the crag. A clear photo of your face works best.",true)}
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:12,margin:"8px 0 4px"}}>
        <label aria-label={ava?"Choose a different photo":"Choose a photo"} style={{position:"relative",cursor:avaBusy?"default":"pointer",borderRadius:"50%"}}><Av src={shown} size={132}/><span aria-hidden="true" style={{position:"absolute",right:4,bottom:4,width:38,height:38,borderRadius:19,background:C.actionSolid,border:"3px solid "+C.bg,display:"flex",alignItems:"center",justifyContent:"center"}}><ActionIcon name="camera" size={17} color={C.onSolid}/></span><input type="file" accept="image/*" disabled={avaBusy} onChange={pick} style={{display:"none"}}/></label>
        {!ava&&googlePhoto?<div style={{fontSize:13,color:C.textSub,textAlign:"center"}}>Your Google photo — use it, or tap to choose another.</div>:null}
        {ava?<div style={{fontSize:13,color:C.green,fontWeight:700,display:"flex",alignItems:"center",gap:8}}><ActionIcon name="check" size={15} color={C.green}/>Photo saved — tap it to change.</div>:null}
        {avaErr?<div role="alert" style={{fontSize:13,color:C.red,lineHeight:1.45,textAlign:"center"}}>{avaErr}</div>:null}
        <div style={{fontSize:13,color:C.textMuted,lineHeight:1.45,textAlign:"center",maxWidth:340}}>Before it’s uploaded, the location your camera saved inside the photo is removed.</div>
      </div>
    </div>;
    const prim=ava?<button onClick={next} style={primaryStyle(true)}>Continue</button>:googlePhoto?<button onClick={function(){takeGooglePhoto(next);}} disabled={avaBusy} style={primaryStyle(!avaBusy)}>{avaBusy?"Saving…":"Use my Google photo"}</button>:<label style={{...primaryStyle(!avaBusy),cursor:avaBusy?"default":"pointer"}}><ActionIcon name="camera" size={18} color={avaBusy?C.textMuted:C.onSolid}/>{avaBusy?"Saving…":"Choose a photo"}<input type="file" accept="image/*" disabled={avaBusy} onChange={pick} style={{display:"none"}}/></label>;
    foot=<Foot primary={prim} skip={ava?null:next}/>;
  }else if(step==="home"){
    body=<div>
      {H("pin","Where do you mainly climb?","Your home area shows on your profile and helps us find partners and climbs near you. A town or city is enough.")}
      <button onClick={detect} disabled={locBusy} style={{width:"100%",minHeight:48,display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"12px 16px",borderRadius:8,border:"1px solid "+C.border,background:"transparent",color:C.text,fontSize:14,fontWeight:700,cursor:locBusy?"default":"pointer",marginBottom:16}}><ActionIcon name="pin" size={17} color={C.blue}/>{locBusy?"Finding you…":"Use my current location"}</button>
      {locErr?<div role="alert" style={{fontSize:13,color:C.amber,lineHeight:1.45,marginTop:-8,marginBottom:16}}>{locErr}</div>:null}
      <div style={{display:"flex",alignItems:"center",gap:12,margin:"0 0 12px",color:C.textMuted,fontSize:12,fontWeight:700}}><span style={{flex:1,height:1,background:C.border}}/>or type it<span style={{flex:1,height:1,background:C.border}}/></div>
      <div style={{position:"relative",marginBottom:12}}>
        <div style={{display:"flex",gap:8}}>
          <input aria-label={USE_DB?"Your home town or city":"Search a range, canyon, or peak"} value={homeQ} onChange={e=>{setHomeQ(e.target.value);setHome("");setZip("");setZipTyped(false);setHomeOkd(false);setHomePlaceId(null);setHomeTyped(true);setTownErr("");}} onKeyDown={e=>{if(e.key==="Enter")lookUp();}} placeholder={USE_DB?"Town or city — e.g. Leavenworth":"Search a range, canyon, or peak..."} style={{...field,flex:1,minWidth:0,border:"1.5px solid "+(homeOkd||home?C.green:homeQ?C.blue:C.field)}}/>
          {USE_DB?<button onClick={lookUp} disabled={townBusy||(homeQ||"").trim().length<2} aria-label="Look up this town" style={{flexShrink:0,width:48,minHeight:48,borderRadius:8,border:"1px solid "+C.border,background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",cursor:townBusy?"default":"pointer"}}><ActionIcon name="search" size={18} color={(homeQ||"").trim().length<2?C.textMuted:C.blue}/></button>:null}
        </div>
        {!USE_DB&&homeQ&&!home?(()=>{const ms=areas.filter(a=>fuzzyMatch(homeQ,a.name)).slice(0,7);return <div style={{position:"absolute",top:"100%",left:0,right:0,background:C.card,border:"1px solid "+C.border,borderRadius:12,marginTop:4,maxHeight:210,overflowY:"auto",overscrollBehavior:"contain",zIndex:5,boxShadow:"0 12px 30px rgba(0,0,0,0.5)"}}>{ms.length?ms.map(a=><div key={a.id} {...clickable(()=>{setHome(a.id);setHomeQ(a.name);})} style={{padding:"8px 12px",fontSize:14,fontWeight:700,cursor:"pointer",borderBottom:"1px solid "+C.borderLight,color:C.text}}>{a.name}</div>):<div style={{padding:"8px 12px",fontSize:13,color:C.textMuted}}>No match — keep typing</div>}</div>;})():null}
      </div>
      {townBusy?<div role="status" style={{fontSize:13,color:C.textMuted,marginBottom:12}}>Looking up “{(homeQ||"").trim()}”…</div>:null}
      {townErr?<div role="alert" style={{fontSize:13,color:C.amber,lineHeight:1.45,marginBottom:12}}>{townErr}</div>:null}
      {towns&&!homeOkd?(towns.length?<div role="group" aria-label="Matching towns" style={{display:"flex",flexDirection:"column",gap:8,marginBottom:12}}>{towns.map(t=><button key={t.placeId||t.location} onClick={()=>{setHomeQ(t.location);setHome("");setHomeOkd(true);setHomePlaceId(t.placeId||null);setTowns(null);}} style={{display:"flex",alignItems:"center",gap:12,textAlign:"left",width:"100%",minHeight:52,padding:"12px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.card,cursor:"pointer",boxSizing:"border-box"}}><ActionIcon name="pin" size={16} color={C.textSub}/><span style={{minWidth:0}}><span style={{display:"block",fontSize:14,fontWeight:700,color:C.text}}>{t.location}</span>{t.detail?<span style={{display:"block",fontSize:12,color:C.textMuted,marginTop:1}}>{t.detail}</span>:null}</span></button>)}</div>:<div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginBottom:12}}>No town by that name — check the spelling, or keep what you typed.</div>):null}
      {(homeOkd||home)&&(homeQ||"").trim()?<div style={{display:"flex",alignItems:"center",gap:8,fontSize:14,color:C.green,fontWeight:700,marginBottom:12}}><ActionIcon name="check" size={16} color={C.green}/>{homeQ}</div>:USE_DB&&(homeQ||"").trim().length>=2&&!towns&&!townBusy?<div style={{fontSize:13,color:C.textMuted,marginBottom:12}}>Press Enter or the search button to check the spelling.</div>:null}
      {zip&&!zipTyped&&uid&&USE_DB?<label style={{display:"flex",alignItems:"flex-start",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",fontSize:13,color:C.textSub,lineHeight:1.45,cursor:"pointer"}}><input type="checkbox" checked={useZip} onChange={e=>setUseZip(e.target.checked)} style={{marginTop:2,width:18,height:18,accentColor:C.blue,flexShrink:0}}/><span><b style={{color:C.text}}>Also save zip {zip} for partner search.</b> Only you can see it; other climbers see a rounded distance.</span></label>:null}
      {uid&&USE_DB&&!hasZip&&homeOkd&&/^us-/.test(homePlaceId||"")&&(zipTyped||!zip)?<label style={{display:"block",background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px"}}><span style={{display:"block",fontSize:13,color:C.text,fontWeight:700,marginBottom:8}}>Your zip code, for partner search <span style={{fontWeight:400,color:C.textMuted}}>(optional)</span></span><input inputMode="numeric" autoComplete="postal-code" maxLength={5} value={zip} onChange={e=>{setZip(e.target.value.replace(/[^0-9]/g,"").slice(0,5));setZipTyped(true);setUseZip(true);}} placeholder="e.g. 98101" style={{width:"100%",boxSizing:"border-box",minHeight:44,padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:16}}/><span style={{display:"block",fontSize:12,color:C.textMuted,marginTop:8,lineHeight:1.45}}>{zipTyped&&zip&&zip.length<5?"A zip code is five digits.":"Lets Crews › Find show who is near you. Only you can see it; other climbers see a rounded distance."}</span></label>:null}
    </div>;
    foot=<Foot primary={<button onClick={next} disabled={!homeOk} style={primaryStyle(homeOk)}>Continue</button>} skip={required?null:next}/>;
  }else if(step==="climb"){
    body=<div>
      {H("mountain",editing?"Edit your climbing":"What do you climb?","Pick everything you do. This is what partners are matched on.")}
      <div role="group" aria-label="Disciplines" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:24}}>{Object.keys(DISC).map(k=>{const on=disc.includes(k),cat=DISC[k];return <button key={k} onClick={()=>tog(k)} aria-pressed={on} style={{display:"flex",alignItems:"center",gap:8,minHeight:44,boxSizing:"border-box",padding:"8px 16px",borderRadius:22,border:`1.5px solid ${on?cat.color:C.border}`,background:on?cat.bg:C.surface,color:on?cat.color:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"}}><DiscIcon d={k} size={16}/>{cat.label}{on?<ActionIcon name="check" size={14} color={cat.color}/>:null}</button>;})}</div>
      {gradeRows.length?<div>
        <div style={{...label,marginBottom:3}}>Your grades</div>
        <div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginBottom:12}}>The grade you climb comfortably — at least one.</div>
        <div style={{display:"grid",gridTemplateColumns:wide?"1fr 1fr 1fr":"1fr 1fr",gap:12}}>{gradeRows.map(x=><div key={x[0]}><div style={{fontSize:13,color:C.textSub,fontWeight:700,marginBottom:4}}>{x[0]}</div><select aria-label={x[0]+" grade"} value={x[1]} onChange={e=>x[2](e.target.value)} style={{width:"100%",minHeight:48,padding:"12px 12px",borderRadius:8,border:"1.5px solid "+(x[1]&&x[1]!=="N/A"?C.blueDim:C.field),background:C.card,color:x[1]&&x[1]!=="N/A"?C.text:C.textMuted,fontSize:16,boxSizing:"border-box"}}><option value="N/A">Select grade</option>{x[1]!=="N/A"&&!x[3].includes(x[1])?<option>{x[1]}</option>:null}{x[3].map(g=><option key={g}>{g}</option>)}</select></div>)}</div>
        {!gradeOk?<div role="status" style={{fontSize:13,color:C.amber,lineHeight:1.45,marginTop:12}}>Add a grade for at least one of these, so partners at your level can find you.</div>:null}
      </div>:disc.length?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>No grade needed for these — you’re ready to continue.</div>:<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5}}>Pick at least one to continue.</div>}
    </div>;
    foot=<Foot primary={<button onClick={editing?finish:next} disabled={!climbOk} style={primaryStyle(climbOk)}>{editing?"Save changes":"Continue"}</button>}/>;
  }else if(step==="about"){
    body=<div>
      {H("partners","About you","Both help partners know what to expect. You can change them any time in Edit profile.",true)}
      <div style={label}>Experience</div>
      <div role="group" aria-label="Experience level" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{Object.keys(LVL).map(l=>{const on=level===l;return <button key={l} onClick={()=>setLevel(on?"":l)} aria-pressed={on} style={{...chip(on),textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",color:on?LVL[l].color:C.textSub,borderColor:on?LVL[l].color:C.border,background:on?LVL[l].bg:C.surface}}>{l}{on?<ActionIcon name="check" size={16} color={LVL[l].color}/>:null}</button>;})}</div>
      <div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginTop:8,minHeight:20}}>{level?LEVEL_DESC[level]:"Partners can filter by experience."}</div>
      <div style={{...label,marginTop:24}}>How do you identify?</div>
      <div role="group" aria-label="Gender" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{GENDERS.concat([["","Prefer not to say"]]).map(g=>{const on=gender===g[0];return <button key={g[0]||"none"} onClick={()=>setGender(g[0])} aria-pressed={on} style={Object.assign({},chip(on),{textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center"})}>{g[1]}{on?<ActionIcon name="check" size={16} color={C.blue}/>:null}</button>;})}</div>
      <div style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginTop:8}}>Shown on your profile beside your home area. “Prefer not to say” shows nothing.</div>
    </div>;
    foot=<Foot primary={<button onClick={next} style={primaryStyle(true)}>Continue</button>}/>;
  }else if(step==="alerts"){
    body=<div>
      {H("bell","Stay in the loop","Choose what shows up in your notifications. You can change these any time in Settings → Notifications.",true)}
      {NOTIF_FLAGS.map(function(k){var t=NOTIF_COPY[k]||[k,""];var on=notifPrefs?notifPrefs[k]!==false:true;return <div key={k} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,background:C.card,borderRadius:12,padding:"12px 16px",border:"1px solid "+C.border,marginBottom:8}}><div style={{minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{t[0]}</div><div style={{fontSize:13,color:C.textMuted,marginTop:2,lineHeight:1.4}}>{t[1]}</div></div><Switch C={C} on={on} onToggle={function(){if(onNotifChange)onNotifChange(k,!on);}} label={t[0]} big/></div>;})}
    </div>;
    const lastStep=si===steps.length-1;
    foot=<Foot primary={<button onClick={lastStep?finish:next} disabled={lastStep&&!climbOk} style={primaryStyle(!lastStep||climbOk)}>{lastStep?"Finish setup":"Continue"}</button>}/>;
  }else if(step==="objective"){
    const near=(homeQ||"").trim()||home;
    /* About the grade the climber gave, and a little past it: an objective is something to work towards. A letter grade is about 0.3 on the rock scale; a boulder grade is 1. */
    const rockN=Math.max(gradeNumFor(sg==="N/A"?"":sg,"sport")||0,gradeNumFor(tg==="N/A"?"":tg,"trad")||0);const boulderN=gradeNumFor(bg==="N/A"?"":bg,"bouldering");
    body=<div>
      {H("mountain","Pick a first objective","One climb you want to do"+(near?", near "+near:"")+". It goes in your Objectives, where you can plan it and find partners for it.",true)}
      <FirstObjectivePick placeId={homePlaceId||null} home={near} discs={disc} caps={{rock:rockN?rockN+0.3:null,bouldering:boulderN!=null?boulderN+1:null}} picked={obj} onPick={function(r){setObj(r);setObjErr("");}}/>
      {objErr?<div role="alert" style={{fontSize:13,color:C.red,lineHeight:1.45,marginTop:12}}>{objErr}</div>:null}
    </div>;
    const okObj=!!obj&&!objBusy&&climbOk;
    foot=<Foot primary={<button onClick={finishWithObjective} disabled={!okObj} style={primaryStyle(okObj)}>{objBusy?"Saving…":"Finish setup"}</button>} skip={objBusy?null:finish}/>;
  }

  /* ── the frame ──
     ONE dialog root for phone and desktop, with its way out (Skip setup / Cancel / Sign out) written
     inline: check:dialog-dismiss and check:clickable read this JSX, and two roots or a button held in
     a variable read as dialogs with no exit. */
  const showOut=!doneShown&&(canLeave||!!onSignOut);
  const outLabel=canLeave?(editing?"Cancel":"Skip setup"):"Sign out";
  const outGo=canLeave?onSkip:onSignOut;
  const inRail=wide&&!editing;
  const rail=inRail?counted.map((s,i)=>{const cur=!doneShown&&s===step,did=doneShown||i<stepNo-1;return <div key={s} aria-current={cur?"step":undefined} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0"}}><span aria-hidden="true" style={{width:26,height:26,borderRadius:13,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,background:did?C.actionSolid:"transparent",border:"1.5px solid "+(did?C.actionSolid:cur?C.brand:C.border),color:did?C.onSolid:cur?C.text:C.textMuted}}>{did?<ActionIcon name="check" size={14} color={C.onSolid}/>:i+1}</span><span style={{fontSize:14,fontWeight:cur?800:600,color:cur?C.text:did?C.textSub:C.textMuted}}>{(STEP_META[s]||[s])[0]}</span></div>;}):null;
  const hasTop=step!=="intro"&&!doneShown;
  return <div onClick={leave} role="dialog" aria-label={editing?"Edit your profile":"Set up your profile"} aria-modal="true" style={wide?{position:"fixed",inset:0,background:C.scrimStrong,zIndex:1300,display:"flex",alignItems:"center",justifyContent:"center",padding:24,boxSizing:"border-box"}:{position:"fixed",inset:0,background:C.scrimStrong,zIndex:1300,display:"flex",justifyContent:"center"}}>
    <div onClick={e=>e.stopPropagation()} style={wide?{display:"flex",width:editing?600:960,maxWidth:"100%",height:"min(760px, 100%)",background:C.bg,border:"1px solid "+C.border,borderRadius:20,overflow:"hidden",boxShadow:"0 30px 80px rgba(0,0,0,0.55)"}:{display:"flex",background:C.bg,width:"100%",maxWidth:520,height:"100%",boxSizing:"border-box",borderLeft:"1px solid "+C.borderLight,borderRight:"1px solid "+C.borderLight}}>
      {/* THE DESKTOP RAIL: the steps, done ones ticked, the current one bold. */}
      {inRail?<div style={{width:280,flexShrink:0,background:HERO_BG,boxShadow:HERO_SHEEN,borderRight:"1px solid "+C.border,padding:"30px 24px",display:"flex",flexDirection:"column",boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>{LOGO(36)}<span style={{fontSize:19,fontWeight:800,color:C.text,letterSpacing:-0.3}}>Climb<span style={{color:C.brand}}>Match</span></span></div>
        <div style={{fontSize:13,fontWeight:800,letterSpacing:0.6,textTransform:"uppercase",color:C.label,margin:"34px 0 8px"}}>Set up your profile</div>
        <div style={{flex:1}}>{rail}</div>
        <div style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>{doneShown?"All done.":"Takes about a minute."}</div>
        {showOut?<div style={{marginLeft:-4}}><button onClick={outGo} style={{...linkBtn,padding:"12px 4px"}}>{outLabel}</button></div>:null}
      </div>:null}
      <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
        <div style={{flex:1,minHeight:0,display:"flex"}}>
        {rope?<SetupRope knots={counted.length+2} at={doneShown?counted.length+1:stepNo} label={doneShown?"Setup finished":stepNo?"Step "+stepNo+" of "+counted.length:"Welcome"}/>:null}
        <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
        {hasTop?<div style={{padding:wide?"16px 44px 8px":rope?"calc(10px + env(safe-area-inset-top)) 12px 8px 4px":"calc(10px + env(safe-area-inset-top)) 14px 8px",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:12,minHeight:44}}>
            {si>0?<button title="Back" aria-label="Back" onClick={back} style={POP_BACK}>{"←"}</button>:null}
            <div style={rope?{flex:1,fontFamily:FONT_MONO,fontSize:11,letterSpacing:1.5,textTransform:"uppercase",color:C.textSub}:{flex:1,textAlign:wide?"left":"center",fontSize:13,fontWeight:700,color:C.textSub}}>{editing||!stepNo?"":(rope?"Pitch ":"Step ")+stepNo+" of "+counted.length}</div>
            {showOut&&!inRail?<button onClick={outGo} style={{...linkBtn,flexShrink:0,padding:"12px 4px"}}>{canLeave?(editing?"Cancel":"Skip setup"):"Sign out"}</button>:null}
          </div>
          {editing||rope?null:<div role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={counted.length} aria-valuenow={stepNo} aria-valuetext={"Step "+stepNo+" of "+counted.length} style={{height:5,borderRadius:3,background:C.borderLight,overflow:"hidden",marginTop:8}}><div style={{width:(stepNo/counted.length*100)+"%",height:"100%",background:C.blue,borderRadius:4,transition:"width .25s ease"}}/></div>}
        </div>:null}
        <div ref={paneRef} style={{flex:1,minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:wide?"24px 44px 30px":rope?(doneShown?"calc(16px + env(safe-area-inset-top)) 16px 24px 4px":"8px 16px 24px 4px"):(step==="intro"&&!doneShown?"8px 20px 20px":"16px 20px 24px")}}><div style={{maxWidth:wide?560:520,margin:"0 auto"}}>{body}</div></div>
        </div>
        </div>
        {foot}
      </div>
    </div>
  </div>;
}
