import { knotHead } from "../../lib/accents.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { tx } from "../../lib/tapWords.js";
import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePaneTop } from "../../lib/usePaneTop.js";
import { AVAIL_SLOT_OPTS, C, CAT, DB_UID, relRecordOf, reliabilityText, LEVEL_DESC, LVL, ME, MOUNTAINS, ROUTES, SKILLS, SL, profileSkills, skillKeyOf, SZ6, VOUCH_RATING_LABEL, VOUCH_RATING_ORDER, availSlotOn, belayLabel, catOf, certExpiryInfo, compat, compatSummary, compatUnknown, compatWhy, crewPlace, distMiles, genderPronouns, mutualCount, mutualFirstNames, mutualLabel, profileGradeRows, pubFirst, pubName, realProfileId, seedHistoryFor, trophies, uApproxDist, uDistMi, useBadges, sortVouches, vouchAvg, vouchRowsFrom, weekOf, yearsSince } from "../../ClimbMatchCore.jsx";
import { HERO_BG, HERO_SHEEN } from "../../lib/ScreenHero";
import { POP_CLOSE_MEDIA } from "../../lib/popupChrome.js";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import { clickable } from "../../lib/clickable";
import { canReportContent, isDbRowId, openContentReport } from "../../lib/reportBus";
import { dbRouteToCamel, setVouchHidden, useClimberVouches, useFullProfile, useMatchObjectivesOfUsers, useObjectivesOfUser, usePartnerAreasOfUsers, useProfilesByIds, usePublicLists, useReliabilityOf, useRoutesByIds, useVerifiedUsers } from "../../lib/db";
import { displayGrade, gradeNumFor } from "../../lib/grade.js";
import ActionIcon from "./ActionIcon.tsx";
import SkillGuideLink from "./SkillGuideLink.tsx";
import { REFRESH_MONTHS, monthsSincePracticed, practicedLabel } from "../../lib/skillPractice.js";
import AscentPyramid, { type StoredPyramid } from "./AscentPyramid.tsx";
import SendsCairn from "./SendsCairn.tsx";
import Av from "./Av.tsx";
import BadgeGrid from "./BadgeGrid.tsx";
import Bar from "./Bar.tsx";
import Challenges, { type ChallengeAscent } from "./Challenges.tsx";
import Chevron from "./Chevron.tsx";
import DiscBadge from "./DiscBadge.tsx";
import DiscIcon from "./DiscIcon.tsx";
import ProfileGradeGrid from "./ProfileGradeGrid.tsx";
import EmptyState from "./EmptyState.tsx";
import Hr from "./Hr.tsx";
import Lbl from "./Lbl.tsx";
import LoadingRows from "./LoadingRows.tsx";
import PhotoStrip from "./PhotoStrip.tsx";
import Pill from "./Pill.tsx";
import SharedListView, { type SharedList } from "./SharedListView.tsx";
import SpeedCompat from "./SpeedCompat.tsx";
import SpeedProfile from "./SpeedProfile.tsx";
import Stars from "./Stars.tsx";
import TickList, { type LogRow, type Tick } from "./TickList.tsx";
import ClimbDaysHeatmap from "./ClimbDaysHeatmap.tsx";
import TopContribBadge from "./TopContribBadge.tsx";
import VouchCard, { type Vouch } from "./VouchCard.tsx";
import VouchSort, { type VouchSortKey } from "./VouchSort.tsx";

/** A route this sheet names: a seed route, a DB route hydrated by id, or the caller's `routeById` result. `catOf` and `crewPlace` read the whole row. */
export interface ProfileRoute {
  id: string;
  name: string;
  grade?: string | null;
  discipline?: string | null;
  style?: string | null;
  mountainId?: string | null;
  _dbArea?: { name?: string | null } | null;
  activity?: ReadonlyArray<ProfileActivity> | null;
  [k: string]: unknown;
}
/** One condition report on the route the sheet was opened from (`sharedRoute`). */
export interface ProfileActivity { date?: string | null; tickType?: string | null; condTags?: ReadonlyArray<string> | null }
/** An open crew the climber sits in, as the finder row carries it (`_route`/`_area` for crewPlace). */
export interface ProfileOpenCrew { id: string | number; spots?: number | null; [k: string]: unknown }
/** A join request or a crew invite waiting on you, with the crew's place already named by App. */
export interface ProfileCrewAsk { id: string | number; note?: string | null; routeName?: string | null }
/** One of YOUR crews, for the invite list. */
/** `full` is crewIsFull(crew): the same test accepting and inviting use, so this list cannot offer an Invite they would refuse. */
export interface ProfileMyCrew { id: string | number; name: string; count: number; max: number; full?: boolean; ready?: boolean }
/** A "Conditions only" report, which App keeps apart from logs. */
export interface ProfileCondReport { routeId?: string | null }
/**
 * The climber this sheet shows. A seed climber arrives fully populated; a REAL (uuid) profile arrives as a chip
 * (id/name/avatar) and is filled in here from `profiles`, received vouches, objectives and the verification read —
 * `_real` marks it, `_verKnown` says the verification read landed. The `__` fields are what App hydrated for it.
 */
export interface ProfileClimber {
  id?: string | number | null;
  name?: string | null;
  username?: string | null;
  showName?: boolean | null;
  resumePublic?: boolean | null;
  avatar?: string | null;
  bio?: string | null;
  location?: string | null;
  age?: number | string | null;
  gender?: string | null;
  /** 0475: pronoun slugs, up to four. */
  pronouns?: string[] | null;
  level?: string | null;
  years?: number | string | null;
  disciplines: ReadonlyArray<string>;
  skills?: ReadonlyArray<string> | null;
  certifications: ReadonlyArray<string>;
  certExpiry?: Record<string, string> | null;
  /** Last practiced month per SKILLS key, "YYYY-MM" (profiles.skill_practiced, 0430). */
  skillPracticed?: Record<string, string> | null;
  belayDevices?: Record<string, string> | null;
  climbGrades?: unknown;
  availability?: unknown;
  availWeek?: unknown;
  hikingSpeedFtHr?: number | null;
  sportGrade?: string | null;
  tradGrade?: string | null;
  boulderGrade?: string | null;
  objectiveIds: ReadonlyArray<string>;
  partnerAreaPaths?: ReadonlyArray<string | null | undefined>;
  /** The vouches that SHOW: every count and average on the profile reads this list. */
  vouches: Vouch[];
  /** On your own profile only: the vouches about you that you hid (0640). Listed under the rest, counted nowhere. */
  hiddenVouches?: Vouch[];
  communityVouches?: number;
  photos?: string[] | null;
  photoAlts?: Record<string, string> | null;
  pyramid?: StoredPyramid | null;
  verified?: boolean | null;
  _real?: boolean;
  _verKnown?: boolean;
  /** The rounded distance a nearby search returned; no coordinate is ever shared. */
  _distMi?: number | string | null;
  _tab?: string | null;
  /** The climb this profile was opened from (a route's Find tab): Invite to crew forms the crew on it. */
  _fromRoute?: ProfileRoute | null;
  _joinCrew?: ProfileOpenCrew | null;
  __selfLogs?: LogRow[] | null;
  __theirLogs?: LogRow[] | null;
  __theirLogsLoading?: boolean;
  __theirLogsFailed?: boolean;
  __profilePending?: "failed" | "loading";
  __selfCondReports?: ReadonlyArray<ProfileCondReport> | null;
  [k: string]: unknown;
}
/* HARDEST LOGGED, beside the grades a climber TYPED (Shredder audit, owner's note 2026-10-28). Shredder matches riders on
   what its GPS recorded rather than what they claim; the climbing version is the logbook. Per discipline: the hardest climb
   in the logs this viewer may read, and how many different climbs that is. A follow is not counted (you did not lead it),
   nor a top-rope except on a top-rope climb, nor anything that was not a completion. A climb we cannot resolve, or whose
   grade does not parse, adds nothing -- so this can only understate. Mountaineering and scrambling are walk-ups graded by
   class, which says nothing about a climber's level, so they are left out. */
const LOGGED_CATS=["sport","trad","toprope","bouldering","alpine","ice","mixed","aid"];
const NOT_LED: Record<string, 1>={Attempt:1,"Turned around":1,Fell:1,Hung:1,Project:1,Conditions:1,Follow:1};
export interface LoggedHardest { k: string; label: string; grade: string; n: number }
export function loggedHardest(logs: ReadonlyArray<LogRow>, routeById?: (id: string | number) => ProfileRoute | null | undefined): LoggedHardest[] {
  const by: Record<string, { best: number; grade: string; ids: Record<string, 1> }> = {};
  (logs||[]).forEach(l=>{
    const t=String(l.tickType||"");if(NOT_LED[t])return;
    const r=routeById?routeById(l.routeId):null;if(!r)return;
    const c=catOf(r);if(LOGGED_CATS.indexOf(c)<0)return;
    if(t==="Top-rope"&&c!=="toprope")return;
    const num=gradeNumFor(r.grade,c);const shown=displayGrade(r);if(num==null||!shown)return;
    const b=by[c]||(by[c]={best:-Infinity,grade:"",ids:{}});b.ids[String(r.id)]=1;
    if(num>b.best){b.best=num;b.grade=shown;}
  });
  return LOGGED_CATS.filter(c=>by[c]).map(c=>({k:c,label:(CAT[c]||{}).label||c,grade:by[c].grade,n:Object.keys(by[c].ids).length}));
}
export interface FullProfileProps {
  climber: ProfileClimber;
  onClose: () => void;
  /** Toast. */
  notify?: (msg: string, ms?: number) => void;
  restricted?: boolean;
  onRestrict?: (c: ProfileClimber, on: boolean) => void;
  onJoinCrew?: (oc: ProfileOpenCrew) => void;
  onConnect?: (c: ProfileClimber) => void;
  /** Friendship with the viewer: "friends", "out" (request sent), "in" (request received), or none. */
  fstate?: string | null;
  /** The route the sheet was opened from, for its last-climbed line. */
  sharedRoute?: ProfileRoute | null;
  onResume?: (c: ProfileClimber) => void;
  onFormCrew?: (r: ProfileRoute) => void;
  onMessage?: (c: ProfileClimber) => void;
  /** A logged climb's row (the tick list) or a challenge list's ascent. */
  onOpenReport?: (t: Tick | ChallengeAscent) => void;
  onBlock?: (c: ProfileClimber) => void;
  onReport?: (c: ProfileClimber) => void;
  /** Your relation to them for the catch gate: "crew" counts as close. */
  onVouch?: (c: ProfileClimber) => void;
  joinReq?: ProfileCrewAsk | null;
  onAcceptJoin?: (id: string | number) => void;
  onDeclineJoin?: (id: string | number) => void;
  crewInv?: ProfileCrewAsk | null;
  onAcceptInv?: (id: string | number) => void;
  onDeclineInv?: (id: string | number) => void;
  myCrews?: ReadonlyArray<ProfileMyCrew> | null;
  onInviteToCrew?: (crewId: string | number) => void;
  vouched?: boolean;
  onUnvouch?: (c: ProfileClimber) => void;
  /** App's mutual-friends map; read only through mutualCount/mutualLabel/mutualFirstNames. */
  mutuals?: unknown;
  onShowMutuals?: (c: ProfileClimber) => void;
  /** Your pace override, for the speed comparison. */
  mySpeedFtHr?: number | null;
  onOpenRoute?: (r: { id: string | number; name: string }) => void;
  routeById?: (id: string | number) => ProfileRoute | null | undefined;
  /** Set only by your own Profile tab (MeTab): the page drawn in place, not as a popup, with your own editable pieces in it. */
  own?: OwnProfileSlots;
}
/* YOUR OWN PROFILE TAB IS THIS PAGE (owner, profile redesign 2026-12-02): MeTab draws FullProfile with `own`, so you edit the page other climbers read, in their order. Each slot is a piece only you get; Preview opens this component WITHOUT them, as others see it. */
export interface OwnProfileSlots {
  /** The open tab, App's meTabOn, so ?mt= still reaches one. */
  tab: string;
  onTab: (t: string) => void;
  /** A section's Edit button: opens Edit profile at that section (openEdit). */
  pencil: (sec: string, what: string) => ReactNode;
  avatar?: ReactNode;
  actions?: ReactNode;
  notices?: ReactNode;
  matchCard?: ReactNode;
  speed?: ReactNode;
  availability?: ReactNode;
  photos?: ReactNode;
  evidenceExtra?: ReactNode;
  vouchesFooter?: ReactNode;
  vouchesUnavailable?: boolean;
  /** Your received vouches are still loading: the tab says so, not "No vouches yet". */
  vouchesLoading?: boolean;
  objectivesUnavailable?: boolean; profilePending?: "failed" | "loading";
}

export default function FullProfile({restricted,onRestrict,notify,climber,onClose,onJoinCrew,onConnect,fstate,sharedRoute,onResume,onFormCrew,onMessage,onOpenReport,onBlock,onReport,onVouch,joinReq,onAcceptJoin,onDeclineJoin,crewInv,onAcceptInv,onDeclineInv,myCrews,onInviteToCrew,vouched,onUnvouch,mutuals,onShowMutuals,mySpeedFtHr,onOpenRoute,routeById,own}: FullProfileProps){
  // Real (uuid) profiles arrive with only a few fields (id/name/avatar from a
  // member chip or search row), while this component was written against the
  // fully-populated seed climbers — bare access blanked the whole app (compat's
  // b.objectiveIds.includes, vouches.reduce, LVL[undefined].color). Fetch what
  // is real (profile row, received vouches), default the
  // rest, and HIDE seed-only sections rather than showing zeros we don't know.
  const _realId=realProfileId(climber.id);
  const realProfileQ=useFullProfile(_realId);
  /* VOUCHES ARE READ SIGNED IN (0640): a vouch says who climbed with whom, and when. A guest's read would be refused, which is neither "couldn't load" nor "none", so it is not attempted and the tab says to sign in. */
  const _guestVouches=!!_realId&&!DB_UID;
  const realVouchesQ=useClimberVouches(_guestVouches?null:_realId);
  const _vAuthorIds=useMemo(()=>_realId?[...new Set((realVouchesQ.data||[]).map((r: { from_id: string })=>r.from_id))]:[],[_realId,realVouchesQ.data]);
  const vAuthorsQ=useProfilesByIds(_vAuthorIds);
  // Their PUBLIC lists (user_lists.shared). Nothing read that flag before; a climber could make a list
  // public and no one could ever see it. _realId is null for a seed climber, which disables the read.
  const pubListsQ=usePublicLists(_realId);const [openList,setOpenList]=useState<SharedList | null>(null);
  /* A real climber's OBJECTIVES. Every door into this screen (friends, partner rows, route viewers,
     Ranks) builds a real climber with objectiveIds:[], and the tab below resolved ids against the
     seed ROUTES only -- so a real profile always read "No objectives listed yet". The table is readable
     by its owner alone (0615), so this asks objectives_of_user(), which answers for a climber who has not
     blocked you and is discoverable or your friend; the routes are read by id, because a DB route is not in ROUTES. */
  const realObjQ=useObjectivesOfUser(_realId);/* THE SCORE'S INPUTS ARE THE PARTNER ROW'S, whichever door opened this sheet (compat audit 2026-11-18): the objectives that still count for a match (crag routes are a tick list, 0300) and their LISTED AREAS. The tab below keeps every objective; only the match % reads these. Only the partner row carried listed areas, so a profile opened from Friends, a chat, a crew or a link said "Areas: not listed by both of you" and scored up to 10 points lower than the same profile opened from Partners. */const matchObjQ=useMatchObjectivesOfUsers(_realId?[_realId]:[]);const partnerAreasQ=usePartnerAreasOfUsers(_realId?[_realId]:[]);const _objIds=useMemo(()=>(_realId&&realObjQ.data)?realObjQ.data:[],[_realId,realObjQ.data]);
  const objRoutesQ=useRoutesByIds(_objIds.filter(id=>!ROUTES.some(r=>r.id===id)));
  const _objRoute=useMemo(()=>{const m: Record<string, ProfileRoute>={};(objRoutesQ.data||[]).forEach((r: { id: string | number })=>{m[r.id]=dbRouteToCamel(r);});return function(id: string | number): ProfileRoute | null{return ROUTES.find(x=>x.id===id)||m[id]||(routeById?routeById(id):null)||null;};},[objRoutesQ.data,routeById]);
  /* Whether THEY are verified. verification_records is owner-read only, so until 0232 every real climber
     read as unverified to everyone but themselves: no ✓ on this avatar, an amber "Unverified" on their
     résumé. `_verKnown` is false while the read is in flight or failed, and the résumé shows NO chip
     then, rather than calling a verified climber unverified. */
  const realVerQ=useVerifiedUsers(_realId?[_realId]:[]);
  /* RELIABILITY (0519): THEIR record and MINE in one read, because the match counts both sides. */
  const _relQ=useReliabilityOf((DB_UID?[DB_UID]:[]).concat(_realId&&_realId!==DB_UID?[_realId]:[]),!!DB_UID);/* A failed read scores as no record (neutral) rather than holding the % back for good. */const _relUnavailable=_relQ.isError;
  climber=useMemo(function(){
    if(!_realId)return climber;
    const p=realProfileQ.data||{};
    const vouches: Vouch[]=vouchRowsFrom(realVouchesQ.data,vAuthorsQ.data).filter((v: Vouch)=>!v.hidden);
    return Object.assign({},climber,{_real:true,vouches:vouches,communityVouches:vouches.length,objectiveIds:realObjQ.data||climber.objectiveIds||[],photos:climber.photos||[],photoAlts:climber.photoAlts,/* Their stored certifications and skills (0181) and the 0237 fields. These read the CALL SITE's copy before, which for a real climber is always empty -- so nothing they listed ever reached anyone. */certifications:(Array.isArray(p.certifications)&&p.certifications.length)?p.certifications:(climber.certifications||[]),skills:(Array.isArray(p.skills)&&p.skills.length)?profileSkills(p.skills):profileSkills(climber.skills),level:p.level||climber.level,/* 0299: years from the year they started; their résumé and compare grid read `years`. */years:p.climbing_since?yearsSince(p.climbing_since):climber.years,climbGrades:(p.climb_grades&&typeof p.climb_grades==="object")?p.climb_grades:climber.climbGrades,certExpiry:(p.cert_expiry&&typeof p.cert_expiry==="object")?p.cert_expiry:climber.certExpiry,skillPracticed:(p.skill_practiced&&typeof p.skill_practiced==="object")?p.skill_practiced:climber.skillPracticed,belayDevices:(p.belay_devices&&typeof p.belay_devices==="object"&&Object.keys(p.belay_devices).length)?p.belay_devices:climber.belayDevices,/* 0209: their stored availability, week grid and pace, which the schedule card and SpeedCompat read. */availability:Array.isArray(p.availability)&&p.availability.length?p.availability:(climber.availability||[]),availWeek:Array.isArray(p.avail_week)&&p.avail_week.length?p.avail_week:(climber.availWeek||[]),hikingSpeedFtHr:Number(p.hiking_speed_ft_hr)||climber.hikingSpeedFtHr,disciplines:p.disciplines||climber.disciplines||[],name:p.name||climber.name,avatar:p.avatar||climber.avatar,username:p.username||climber.username,bio:p.bio||climber.bio,location:p.location||climber.location,sportGrade:p.sport_grade||climber.sportGrade,tradGrade:p.trad_grade||climber.tradGrade,boulderGrade:p.boulder_grade||climber.boulderGrade,/* THE TWO PRIVACY FIELDS THIS MEMO USED TO DROP. It re-hydrates name, username, bio,
       location and grades from an authoritative select("*"), so `showName` and
       `resumePublic` were whatever the CALL SITE happened to carry — and a call site that
       carried neither got `resumePublic === undefined`, which the button's `!== false`
       gate reads as PUBLIC. Reading them here closes it for every caller at once rather
       than one chip at a time.
       The fallbacks are asymmetric on purpose. While the row is still loading `p` is {},
       so an unknown `resume_public` degrades to `!!climber.resumePublic` — absent means
       HIDE. Being briefly wrong about a button costs a reload; being wrong the other way
       publishes a resume somebody made private. *//* Gender and pronouns (0359, 0475) from the same authoritative row: the near-me search (partners_near) returns neither, so a profile opened from it printed no gender at all. */gender:p.gender!==undefined?(p.gender||undefined):climber.gender,pronouns:p.pronouns!==undefined?(Array.isArray(p.pronouns)&&p.pronouns.length?p.pronouns:undefined):climber.pronouns,showName:p.show_name!=null?!!p.show_name:!!climber.showName,resumePublic:p.resume_public!=null?!!p.resume_public:!!climber.resumePublic,verified:realVerQ.data?realVerQ.data.has(_realId):climber.verified===true,_verKnown:!!realVerQ.data});
  },[climber,_realId,realProfileQ.data,realVouchesQ.data,vAuthorsQ.data,realObjQ.data,realVerQ.data]);
  const [ptS,setPtS]=useState(climber._tab&&climber._tab!=="speed"?climber._tab:"overview");const pt=own?own.tab:ptS;const setPt=own?own.onTab:setPtS;const [invOpen,setInvOpen]=useState(false);/* The Vouches tab's sort order (sortVouches, in core). */const [vsort,setVSort]=useState<VouchSortKey>("new");const invRef=useRef<HTMLDivElement | null>(null);/* The mutual-friends sheet swaps the climber while this sheet stays mounted: the next profile opens at its top. */const sheetRef=useRef<HTMLDivElement | null>(null);usePaneTop(sheetRef,climber.id);/* INVITE TO CREW DOES SOMETHING YOU CAN SEE (owner walkthrough 2026-11-14): it only opened the crews panel far below the fold, so it looked dead, and with no crews there was no panel at all. With crews it opens the panel and brings it into view; with none it starts a crew with them -- on the climb this profile was opened for, a climb you both saved, one of theirs, or one of yours, in that order -- and with no climb anywhere it shows their objectives to pick from. */const inviteToCrewTap=()=>{if(myCrews&&myCrews.length){setInvOpen(true);setTimeout(()=>{const el=invRef.current;if(el)el.scrollIntoView({behavior:"smooth",block:"center"});},60);return;}if(climber._fromRoute&&onFormCrew){onFormCrew(climber._fromRoute);return;}const theirs=climber.objectiveIds||[];const ids=([] as Array<string | number>).concat(sharedRoute&&sharedRoute.id!=null?[sharedRoute.id]:[],theirs.filter(id=>ME.objectiveIds.includes(id)),theirs,ME.objectiveIds||[]);let pick: ProfileRoute | null=null;for(const id of ids){pick=_objRoute(id);if(pick)break;}if(pick&&onFormCrew){onFormCrew(pick);return;}setPt("objectives");};
  const isSelf=climber.id===ME.id;
  /* WHAT A READER CAN DO ABOUT A VOUCH (owner 2026-12-09, migration 0640). On YOUR OWN profile: hide it (it leaves your
     profile and every count, as if it were not given; the voucher is not told) or show it again, and report it. On
     someone else's: report it. Never a public reply. Only a real vouch has a row to act on, and nobody reports their own. */
  const _vBtn={minHeight:36,padding:"6px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.textSub,fontSize:12,fontWeight:700,cursor:"pointer"};
  const vouchActions=(v: Vouch,hidden: boolean)=>{const id=v.id;if(!id||!isDbRowId(id))return null;const hide=own?<button key="h" onClick={()=>{setVouchHidden(id,!hidden).then(()=>{if(notify)notify(hidden?"That vouch is showing on your profile again":"Vouch hidden. It is off your profile and your vouch count",3200);}).catch((e: { message?: string } | null)=>{if(notify)notify("Couldn’t "+(hidden?"show":"hide")+" that vouch"+(e&&e.message?" — "+e.message:". Try again."),3600);});}} aria-label={(hidden?"Show the vouch from ":"Hide the vouch from ")+v.from} style={_vBtn}>{hidden?"Show on my profile":"Hide from my profile"}</button>:null;const report=canReportContent()&&v.fromId!==DB_UID?<button key="r" onClick={()=>openContentReport({kind:"vouch",id:id,label:"this vouch"})} aria-label={"Report the vouch from "+v.from} style={_vBtn}>Report</button>:null;return hide||report?<>{hide}{report}</>:null;};
  /* Their vouches could not be read (or, on your own profile, yours): the tab says so rather than "No vouches yet". */
  const vouchesUnavailable=!!((_realId&&realVouchesQ.isError)||(own&&own.vouchesUnavailable));
  /* Their objectives (or, on your own profile, yours) and their public lists could not be read: say so, never "none listed". */
  const objUnavailable=!!((_realId&&realObjQ.isError)||(own&&own.objectivesUnavailable));
  const pubListsUnavailable=!!pubListsQ.isError;
  /* A section heading, with its Edit on your own profile; and the line an empty section of yours shows. */
  const _secHead=(title: string, sec: string, what: string)=><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:8}}><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,color:C.text,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase"}}>{title}</div>{own?own.pencil(sec,what):null}</div>;
  /* Your own profile row failed or is loading (own): its empty fallback is not "not set". */const _pp=own?own.profilePending:climber.__profilePending;const _notSet=(what: string)=><div style={{fontSize:12.5,color:_pp==="failed"?C.amber:C.textMuted,fontStyle:"italic",lineHeight:1.45}}>{/* the profile read failed or is still loading: own profile is on its empty fallback, which is not "not set" */_pp==="failed"?"Couldn’t load this just now — it is not an empty profile.":_pp==="loading"?"Loading…":what+" not set yet. Tap Edit to add them."}</div>;
  /* The logs the profile's challenges read: seed history, then your own or the ones their visibility lets you read. */
  const _chLogs=useMemo(()=>seedHistoryFor(climber).map((t: Tick): LogRow=>({routeId:t.route.id,tickType:t.tickType,stars:t.stars,date:t.date})).concat(climber.__selfLogs||climber.__theirLogs||[]),[climber]);
  /* TROPHY CASE: the badges they earned, near the top of the profile, where Strava puts a climber's recent trophies -- not under every log. */
  const _trophies=trophies(useBadges(_chLogs,routeById));
  const _loggedHardest=useMemo(()=>loggedHardest(_chLogs,routeById),[_chLogs,routeById]);
  /* A REAL climber is scored too, by the partner row's rule: once their objectives have landed and no more than two of the
     match's signals are unknown. Their distance is the rounded one a nearby search returned (no coordinate is ever
     shared), so it is only known when the sheet was opened from that search. */
  const _meM=Object.assign({},ME,{objectiveIds:Array.isArray(ME.matchObjectiveIds)?ME.matchObjectiveIds:(ME.objectiveIds||[])},DB_UID?{reliability:_relQ.data?_relQ.data[DB_UID]:undefined}:{});
  const _mObj: string[] | undefined=(_realId&&matchObjQ.data)?(matchObjQ.data as Record<string, string[]>)[_realId]:undefined;
  const _mAreas: string[]=(Array.isArray(climber.partnerAreaPaths)&&climber.partnerAreaPaths.length)?climber.partnerAreaPaths.filter((x): x is string=>!!x):((_realId&&partnerAreasQ.data)?((partnerAreasQ.data as Record<string, Array<{path?: string | null}>>)[_realId]||[]):[]).map(l=>l.path).filter((x): x is string=>!!x);
  /* A failed listed-areas read must not hold the % back forever: score without the area term (it reads "not listed by both", scored neutral). */
  const _areasUnavailable=partnerAreasQ.isError;
  const _scoreReady=!climber._real||(!!_mObj&&(!!partnerAreasQ.data||_areasUnavailable)&&(!DB_UID||!!_relQ.data||_relUnavailable));
  const _them=climber._real?Object.assign({},climber,{objectiveIds:_mObj||[],partnerAreaPaths:_mAreas,reliability:_relQ.data?_relQ.data[_realId||""]:undefined}):climber;
  const _unkN=climber._real?compatUnknown(_meM,_them):0;
  /* THE MATCH IN ONE SENTENCE (2026-11-23), over the checklist: the same pair the score reads, and their listed-area names when the read has them. */
  const _sumNames: Record<string, string>={};((_realId&&partnerAreasQ.data)?((partnerAreasQ.data as Record<string, Array<{path?: string | null; name?: string | null}>>)[_realId]||[]):[]).forEach(l=>{if(l.path&&l.name)_sumNames[l.path]=l.name;});const _sum: string | null=compatSummary(_meM,_them,_sumNames);
  const score=climber._real?((_scoreReady&&_unkN<3)?compat(_meM,_them):null):compat(_meM,_them),dist=climber._real?(climber._distMi!=null?Number(climber._distMi):null):distMiles(ME,climber),_ratedVouches=climber.vouches.filter(v=>vouchAvg(v)!=null),avgVouch=_ratedVouches.length?_ratedVouches.reduce((s,v)=>s+(vouchAvg(v)||0),0)/_ratedVouches.length:null,_vouchCats=VOUCH_RATING_ORDER.map((k: string): [string, number] | null=>{const xs=climber.vouches.map(v=>Number(v.ratings?v.ratings[k]:undefined)).filter(n=>n>=1&&n<=5);return xs.length?[k,xs.reduce((s,x)=>s+x,0)/xs.length]:null;}).filter((x): x is [string, number]=>!!x),_vouchSkills=Object.entries(climber.vouches.reduce<Record<string, number>>((m,v)=>{(v.skills||[]).forEach(k=>{m[k]=(m[k]||0)+1;});return m;},{})).sort((a,b)=>b[1]-a[1]);/* Each category averages only the vouches that RATED it. Dividing by every vouch counted a category someone left blank as a zero, which a blank-by-default form would have made the norm. */const tcol=C.border;
  /* The card is overflow CLIP, not hidden: `hidden` makes it a scroll container, and a sticky child then sticks to a box that never scrolls -- the ✕ scrolled away with the profile, so leaving a long one meant scrolling back up to find it. The ✕ rides in a zero-height sticky row, dark-filled so it reads over the text it floats above; the hero keeps a same-sized gap where it rests. */
  /* THE BODY, drawn in one of two frames. Your own Profile tab (own) draws it in place. Everyone else gets the popup, and there the CARD is the dialog's ONLY child: index.html's phone rule stretches every direct child div of a dialog to the full height and makes it the scroller, and usePaneTop resets that first child -- a second child (a ✕ row beside the card, 2026-12-02 review) became a full-screen layer over the card that swallowed every tap. So the ✕ rides inside the card, in a zero-height sticky row, as it always did. The card is overflow CLIP, not hidden: `hidden` makes it a scroll container. */
  const _body=<>
      <div style={{background:HERO_BG,boxShadow:HERO_SHEEN,padding:16}}>
        {own?null:<div aria-hidden="true" style={{height:POP_CLOSE_MEDIA.height,marginBottom:10}}></div>}
        <div style={{display:"flex",gap:12,alignItems:"flex-start",marginBottom:12}}><div style={{position:"relative",padding:2,borderRadius:"50%",background:tcol+"33"}}>{own&&own.avatar?own.avatar:<Av src={climber.avatar} size={72}/>}{/* On your own tab with no photo yet, own.avatar carries the add-photo "+" in this corner; the tick would cover it and take the tap. */climber.verified&&!(own&&own.avatar)?<div style={{position:"absolute",bottom:0,right:0,width:20,height:20,background:C.green,borderRadius:"50%",border:`2px solid ${C.surface}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12}}>✓</div>:null}</div><div style={{flex:1}}><div role={own?"heading":undefined} aria-level={own?1:undefined} style={{color:C.text,fontWeight:700,fontSize:19}}>{pubName(climber)}{climber.age?", "+climber.age:""}</div>{/* STAT LINE (competitor review batch A, item 8): climbs logged · vouches, real climbers only, from the same counts the Logged Climbs heading and the vouches section print below. */}{(()=>{if(!climber._real&&!isSelf)return <div style={{marginTop:6}}></div>;const lg=climber.__selfLogs||climber.__theirLogs||[];const nl=(climber.__theirLogsLoading||climber.__theirLogsFailed)?0:seedHistoryFor(climber).length+lg.length;const nv=climber.communityVouches||0;/* The vouch count moves to the STAR ROW below when there is one, so the header says it once. */const parts=[nl?nl+(nl===1?" climb logged":" climbs logged"):"",(nv&&avgVouch==null)?nv+(nv===1?" vouch":" vouches"):""].filter(Boolean);return parts.length?<div style={{color:C.textSub,fontSize:12.5,fontWeight:600,marginTop:5}}>{parts.join(" · ")}</div>:<div style={{marginTop:6}}></div>;})()}{/* VOUCH STARS IN THE HEADER (owner, 2026-11-23): the average of the vouches that rated, out of five, and how many people vouched, for context -- before, the stars sat only inside the Vouches tab. Tapping it opens that tab. A vouch that endorsed without rating counts as a vouch but not toward the average, so "N rated" is said when the two differ. */avgVouch!=null?(()=>{const nAll=Math.max(climber.vouches.length,Number(climber.communityVouches)||0),nR=_ratedVouches.length,a1=avgVouch.toFixed(1);const who=nAll+(nAll===1?" person vouched":" people vouched");return <button onClick={()=>setPt("vouches")} aria-label={"Vouch rating "+a1+" out of 5, "+who+(nR<nAll?", "+nR+" rated":"")+". Open vouches"} style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginTop:6,padding:0,background:"none",border:"none",cursor:"pointer",textAlign:"left",fontFamily:"inherit"}}><span aria-hidden="true" style={{display:"inline-flex",letterSpacing:1}}><Stars n={avgVouch} size={15} outOf={5}/></span><span aria-hidden="true" style={{fontSize:13,fontWeight:800,color:C.amber}}>{a1}</span><span aria-hidden="true" style={{fontSize:12.5,fontWeight:600,color:C.textSub}}>{who+(nR<nAll?" · "+nR+" rated":"")}</span></button>;})():null}{/* RELIABILITY (owner, 2026-11-23): what crewmates reported after crew trips, in plain counts -- never a score (the trust score was removed on 2026-10-21). Nothing at all until there is a trip on record, and nothing while the read is out: a failed read must not read as a clean one. An example climber has no crew trips, so no record, and prints nothing here either. */(()=>{const _rec=climber._real?(_relQ.data?_relQ.data[_realId||""]:null):(isSelf&&DB_UID)?(_relQ.data?_relQ.data[DB_UID]||null:null):relRecordOf(climber);const _t=reliabilityText(_rec||null);return _t&&_t.trips?<div style={{display:"flex",alignItems:"center",gap:8,marginTop:6,fontSize:12.5,fontWeight:600,color:C.textSub}}><span aria-hidden="true" style={{display:"inline-flex",flexShrink:0}}><ActionIcon name="crews" size={13} color={C.green}/></span><span style={{minWidth:0,overflowWrap:"anywhere"}}>{_t.trips}</span></div>:null;})()}{(()=>{const tb=<TopContribBadge climber={climber}/>;return tb?<div style={{marginTop:6}}>{tb}</div>:null;})()}{mutualCount(climber.id,mutuals)?<div {...clickable(()=>onShowMutuals&&onShowMutuals(climber))} style={{fontSize:12,color:C.blue,fontWeight:600,marginTop:6,display:"flex",alignItems:"center",gap:4,cursor:onShowMutuals?"pointer":"default"}}><span style={{display:"inline-flex"}}><ActionIcon name="crews" size={13} color={C.blue}/></span><span style={{minWidth:0,overflowWrap:"anywhere"}}>{mutualLabel(climber.id,mutuals)+(mutualFirstNames(climber.id,mutuals).length?" · "+mutualFirstNames(climber.id,mutuals).slice(0,3).join(", "):"")}</span>{onShowMutuals?<span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>:null}</div>:null}<div style={{fontSize:13,marginTop:3,color:C.textSub,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><span>{<Lbl s={"📍 "+(climber.location||"Location not set")}/>}</span>{/* YEARS CLIMBING (owner, 2026-11-23): the résumé and the partner card already said it, and your own Profile tab's header; this header did not. From the year they started (0299); a zero or an unset year prints nothing. *//* THE SEPARATORS ARE DRAWN, NOT TYPED. As text, each dot was an element holding only a dot, which is what check:zero reads as a separator printed for a missing value: it was red on every PR from #3696, which added the years one. */Number(climber.years)>0?<><span aria-hidden="true" style={{width:3,height:3,borderRadius:"50%",background:C.textMuted,flexShrink:0}}/><span>{Number(climber.years)+"yr exp"}</span></>:null}{genderPronouns(climber.gender,climber.pronouns)?<><span aria-hidden="true" style={{width:3,height:3,borderRadius:"50%",background:C.textMuted,flexShrink:0}}/><span>{genderPronouns(climber.gender,climber.pronouns)}</span></>:null}{dist!=null&&isFinite(dist)?<><span aria-hidden="true" style={{width:3,height:3,borderRadius:"50%",background:C.textMuted,flexShrink:0}}/><span style={{color:C.blue}}>{(climber._real?(dist<=5?"under "+uApproxDist(5):"~"+uApproxDist(dist)):uDistMi(+dist.toFixed(1)))+" away"}</span></>:null}</div><div style={{display:"flex",gap:4,marginTop:7,flexWrap:"wrap"}}>{LVL[climber.level||""]?<Pill label={climber.level} color={LVL[climber.level||""].color} bg={LVL[climber.level||""].bg} sm/>:null}</div></div></div>{/* DISCIPLINES under the photo, a full-width row (the Disciplines section that sat low on Overview is gone, 2026-12-02): beside a 72px photo six pills wrapped into ragged rows. */climber.disciplines&&climber.disciplines.length?<div data-profile-discs="" style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>{climber.disciplines.map(d=><DiscBadge key={d} id={d} sm/>)}</div>:null}{own?<div style={{marginTop:13}}>{own.actions}</div>:!isSelf?<div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:13}}><button onClick={()=>{if(fstate!=="friends"&&onConnect)onConnect(climber);}} disabled={fstate==="friends"} aria-pressed={fstate==="out"} title={fstate==="out"?tx("Tap to withdraw your request"):undefined} style={{flex:1,padding:"9px 4px",borderRadius:8,border:"1px solid "+(fstate==="friends"?C.green:fstate==="out"?C.border:C.blueDim),cursor:fstate==="friends"?"default":"pointer",fontSize:11.5,fontWeight:700,whiteSpace:"nowrap",background:fstate==="friends"?C.greenBg:fstate==="out"?C.surface:C.blueBg,color:fstate==="friends"?C.green:fstate==="out"?C.textMuted:"#fff"}}>{fstate==="friends"?"✓ Friend":fstate==="out"?"Requested · undo":fstate==="in"?"Accept":"+ Friend"}</button><button onClick={()=>onMessage&&onMessage(climber)} style={{flex:1,padding:"9px 4px",borderRadius:8,border:`1px solid ${C.blueDim}`,background:C.blueBg,color:"#fff",fontSize:11.5,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>Message</button><button onClick={inviteToCrewTap} style={{flex:1,padding:"9px 4px",borderRadius:8,border:`1px solid ${C.blueDim}`,background:C.blueBg,color:"#fff",fontSize:11.5,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>Invite to crew</button>{onVouch?(vouched?<button onClick={()=>onUnvouch&&onUnvouch(climber)} aria-pressed={true} title={tx("You vouched — tap to withdraw")} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:"9px 4px",borderRadius:8,border:"1px solid "+C.green,background:C.greenBg,color:C.green,fontSize:11.5,fontWeight:700,whiteSpace:"nowrap",boxSizing:"border-box",cursor:"pointer"}}>{"✓ Vouched"}</button>:<button onClick={()=>onVouch(climber)} aria-label={"Vouch for "+pubFirst(climber)} style={{flex:1,padding:"9px 4px",borderRadius:8,border:"1px solid "+C.blueDim,background:C.blueBg,color:C.onSolid,fontSize:11.5,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>Vouch</button>):null}</div>:null}{crewInv?<div style={{background:C.blueBg,border:`1px solid ${C.blueDim}`,borderRadius:12,padding:"12px 13px",marginTop:12,marginBottom:12}}><div style={{fontSize:13,fontWeight:700,color:C.blue,marginBottom:3}}>Invited you to their crew</div><div style={{fontSize:12,color:C.text,lineHeight:1.45,marginBottom:crewInv.note?8:10}}>{pubName(climber)+" invited you to climb "+(crewInv.routeName||"with their crew")+". Look over their profile, then respond."}</div>{crewInv.note?<div style={{fontSize:12,color:C.textSub,background:"rgba(0,0,0,0.3)",borderRadius:8,padding:"8px 9px",marginBottom:10,lineHeight:1.4,fontStyle:"italic"}}>{"“"+crewInv.note+"”"}</div>:null}<div style={{display:"flex",gap:12}}><button onClick={()=>onAcceptInv&&onAcceptInv(crewInv.id)} style={{flex:1,padding:"9px",background:C.green,color:C.onBright,border:"none",borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>Accept & join</button><button onClick={()=>onDeclineInv&&onDeclineInv(crewInv.id)} style={{flex:1,padding:"9px",background:C.surface,color:C.textMuted,border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,cursor:"pointer"}}>Decline</button></div></div>:null}{(!isSelf&&myCrews&&myCrews.length)?<div ref={invRef} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 16px",marginTop:12,marginBottom:12,scrollMarginTop:72}}><div style={{fontSize:13,fontWeight:700,color:C.text,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:invOpen?9:0}}><span style={SZ6}>Invite {(pubName(climber)||"").split(" ")[0]} to one of your crews</span><button onClick={()=>setInvOpen(o=>!o)} aria-label="Crews" aria-expanded={invOpen} style={{minHeight:44,minWidth:44,flexShrink:0,border:`1px solid ${C.border}`,background:C.surface,color:C.textSub,borderRadius:8,padding:"8px 12px",fontSize:12,fontWeight:700,cursor:"pointer"}}><Chevron open={invOpen} color={C.blue}/></button></div>{invOpen?<div style={{display:"flex",flexDirection:"column",gap:8}}>{myCrews.map(c=><div key={c.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"8px 12px",borderRadius:8,background:C.surface,border:`1px solid ${C.border}`}}><div style={{minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{c.name}</div><div style={{fontSize:12,color:c.ready?C.green:C.textMuted}}>{(c.max?c.count+" of "+c.max+" climbers":c.count+" climber"+(c.count!==1?"s":""))+(c.ready?" · ready to climb":"")}</div></div>{c.full?<span style={{flexShrink:0,padding:"8px 4px",fontSize:12,fontWeight:700,color:C.textMuted}}>Crew full</span>:<button onClick={()=>onInviteToCrew&&onInviteToCrew(c.id)} style={{flexShrink:0,padding:"9px 13px",borderRadius:8,border:`1px solid ${C.blue}`,background:C.blueBg,color:"#fff",fontSize:12,fontWeight:700,cursor:"pointer"}}>Invite to crew</button>}</div>)}</div>:null}</div>:null}{joinReq?<div style={{background:C.amberBg,border:`1px solid ${C.amber}`,borderRadius:12,padding:"12px 13px",marginTop:12,marginBottom:12}}><div style={{fontSize:13,fontWeight:700,color:C.amber,marginBottom:3}}>Wants to join your crew</div><div style={{fontSize:12,color:C.text,lineHeight:1.45,marginBottom:joinReq.note?8:10}}>{"Asked to join your "+(joinReq.routeName||"crew")+". Review the profile below, then decide."}</div>{joinReq.note?<div style={{fontSize:12,color:C.textSub,background:"rgba(0,0,0,0.3)",borderRadius:8,padding:"8px 9px",marginBottom:10,lineHeight:1.4,fontStyle:"italic"}}>{"“"+joinReq.note+"”"}</div>:null}<div style={{display:"flex",gap:12}}><button onClick={()=>onAcceptJoin&&onAcceptJoin(joinReq.id)} style={{flex:1,padding:"9px",background:C.green,color:C.onBright,border:"none",borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>Accept into crew</button><button onClick={()=>onDeclineJoin&&onDeclineJoin(joinReq.id)} style={{flex:1,padding:"9px",background:C.surface,color:C.textMuted,border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,cursor:"pointer"}}>Decline</button></div></div>:null}
        {climber.bio?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginTop:10}}>{climber.bio}</div>:null}{LEVEL_DESC[climber.level||""]?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.4,marginTop:6}}>{LEVEL_DESC[climber.level||""]}</div>:null}
      </div>
      {sharedRoute?(()=>{const reps=(sharedRoute.activity||[]).filter((a): a is ProfileActivity & { date: string }=>!!(a&&a.date)).slice().sort((a,b)=>b.date.localeCompare(a.date));const last=reps[0];const fmt=(d: number)=>d<1?"today":d===1?"1 day ago":d<45?d+" days ago":d<365?Math.round(d/30)+" months ago":Math.round(d/365)+" year"+(d>=730?"s":"")+" ago";let txt: string,col: string,bg: string;if(!last){txt="No condition reports yet. Be the first to log it";col=C.textMuted;bg=C.surface;}else{const d=Math.floor((Date.now()-new Date(last.date+"T12:00:00").getTime())/86400000);const fresh=d<=30;const tags=(last.condTags||[]).slice(0,3);col=fresh?C.teal:C.textMuted;bg=fresh?C.tealDim:C.surface;txt="Last climbed "+fmt(d)+(last.tickType?" · "+last.tickType:"")+(tags.length?" · "+tags.join(" · "):"");}return <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 16px",background:bg,borderBottom:`1px solid ${C.border}`,fontSize:11.5,color:col,fontWeight:600}}><span style={{flex:1,minWidth:0}}>{txt}</span></div>;})():null}{climber._joinCrew?(function(){const oc=climber._joinCrew;if(!oc)return null;/* ONE place, a route or an area (0302); the finder row carries `_route`/`_area`, so this resolves without App's lookups. */const rt=crewPlace(oc,{});return <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:C.blueBg,borderBottom:"1px solid "+C.blueDim}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:12.5,fontWeight:700,color:C.blue}}>{"In the "+(rt&&rt.name?rt.name:"this")+" crew"}</div><div style={{fontSize:12,color:C.textSub,marginTop:1}}>{oc.spots+" spot"+(oc.spots!==1?"s":"")+" open · vet them, then join"}</div></div><button onClick={function(){if(onJoinCrew)onJoinCrew(oc);}} style={{flexShrink:0,padding:"9px 16px",borderRadius:12,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{<Lbl s={"Join this crew"}/>}</button></div>;})():null}<div style={{display:"flex",background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"0 8px"}}>{/* The four tabs SHARE the row and never scroll (owner, 2026-12-16: they fit the page, so the swipe strip, its hidden scrollbar and the lane kept clear for iOS's indicator went). Their labels need ~280px with this padding, inside a 320px phone. */}<div style={{display:"flex",flex:"1 1 auto",minWidth:0}}>{[["overview","Overview"],["skills","Skills"],["vouches","Vouches"],["objectives","Objectives"]].map(x=><button key={x[0]} onClick={()=>setPt(x[0])} aria-current={pt===x[0]?"true":undefined} style={{flex:"1 1 auto",minWidth:0,padding:"13px 6px",border:"none",background:"transparent",color:pt===x[0]?C.blue:C.textSub,fontSize:14.5,fontWeight:pt===x[0]?"700":"600",cursor:"pointer",borderBottom:`3px solid ${pt===x[0]?C.blue:"transparent"}`,whiteSpace:"nowrap"}}>{x[1]}</button>)}</div></div>
      <div style={{padding:"22px 16px 16px"}}>
        {pt==="overview"?<div>
          {/* THE OVERVIEW ORDER (owner, profile redesign 2026-12-02): this page answers "should I rope up with this person?", so fit comes first, then ability (grades, certifications, pace), then logistics (when they are free), then the evidence (résumé, sends, logged climbs), then photos and badges. Your own Profile tab draws THIS component (own), so the two orders cannot drift. */}
          {!isSelf&&score!=null?<div title="How well your climbing lines up. Blends where you climb (your shared objectives or listed areas), grade range, disciplines, pace, availability overlap, reliability and whether each of you is verified." style={{background:C.blueBg,borderRadius:12,padding:"12px 13px",marginBottom:13,border:`1px solid ${C.blueDim}`}}><div style={{fontSize:12,fontWeight:700,color:"#fff",marginBottom:4}}>COMPATIBILITY WITH YOU — {score}%</div><Bar val={score} color={score>=75?C.green:C.blue}/><div style={{fontSize:12,color:C.textSub,marginTop:4}}>{(score>=80?"Excellent match":score>=60?"Good match":"Limited overlap")+(_unkN?" · based on limited info":"")+(dist!=null&&isFinite(dist)?" · "+(climber._real?(dist<=5?"under "+uApproxDist(5):"~"+uApproxDist(dist)):uDistMi(+dist.toFixed(1)))+" away":"")}</div>{_sum?<div data-match-summary="" style={{fontSize:13,color:C.text,lineHeight:1.45,marginTop:8}}>{_sum}</div>:null}<div style={{fontSize:11.5,fontWeight:800,color:C.text,letterSpacing:0.4,textTransform:"uppercase",marginTop:10,marginBottom:5}}>How you match</div>{compatWhy(_meM,_them).map(r=>{const ic=r.tone==="good"?["✓",C.green]:r.tone==="part"?["~",C.amber]:r.tone==="bad"?["✕",C.red]:["?",C.textMuted];return <div key={r.k} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:12.5,color:r.tone==="unk"?C.textMuted:C.textSub,lineHeight:1.4,marginTop:3}}><span aria-hidden="true" style={{flex:"0 0 14px",textAlign:"center",fontWeight:800,color:ic[1]}}>{ic[0]}</span><span style={{minWidth:0}}>{r.text}</span></div>;})}</div>:null}
          {own&&own.matchCard?own.matchCard:null}
          {(!isSelf&&climber.objectiveIds.filter(id=>ME.objectiveIds.includes(id)).length>0)?(()=>{const so=climber.objectiveIds.filter(id=>ME.objectiveIds.includes(id)).map(_objRoute).filter((r): r is ProfileRoute=>!!r);return so.length?<div style={{background:C.card,border:"1px solid "+C.green+"55",borderRadius:12,padding:"12px 16px",marginBottom:12}}><div style={{fontSize:13,fontWeight:700,color:C.green,marginBottom:9,display:"flex",alignItems:"center",gap:8}}><ActionIcon name="partners" size={14} color={C.green}/><span>You both want {so.length+" "+(so.length>1?"climbs":"climb")} — start a crew</span></div><div style={{display:"flex",flexDirection:"column",gap:8}}>{so.map(r=><div key={r.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"8px 12px",borderRadius:8,background:C.surface,border:"1px solid "+C.border}}><div style={{minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{r.name}</div><div style={{fontSize:12,color:C.textMuted,display:"flex",alignItems:"center",gap:4}}><DiscIcon d={catOf(r)} size={11}/>{((CAT[catOf(r)]||{}).label||catOf(r))+(r.grade?" · "+r.grade:"")}</div></div><button onClick={e=>{e.stopPropagation();if(onFormCrew)onFormCrew(r);}} style={{flexShrink:0,padding:"8px 12px",borderRadius:8,border:"1px solid "+C.green,background:C.greenBg,color:C.green,fontSize:12,fontWeight:700,cursor:"pointer"}}>Form a crew</button></div>)}</div></div>:null;})():null}
          {(()=>{const gs=profileGradeRows(climber).filter(g=>g.grade||g.follow);/* What they say, then what their logbook shows -- each labelled, neither overriding the other. */const lg=_loggedHardest;return (gs.length||lg.length||own)?<div style={{marginBottom:14}}>{(gs.length||own)?<>{_secHead("Hardest grades","grades","your grades and disciplines")}{gs.length?<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"8px 12px 2px"}}><ProfileGradeGrid rows={gs}/></div>:_notSet("Your grades are")}</>:null}{lg.length?<div style={{marginTop:gs.length?12:0}}><div style={{fontSize:13,color:C.text,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",marginBottom:4,...knotHead(C.green)}}>Hardest logged</div><div style={{fontSize:11.5,color:C.textMuted,lineHeight:1.4,marginBottom:8}}>{(isSelf?"From your logbook":"From the climbs "+pubFirst(climber)+" logged that you can see")+". Follows and attempts are not counted."}</div><div style={{display:"flex",flexDirection:"column",gap:8}}>{lg.map(x=><div key={x.k} style={{display:"flex",alignItems:"center",gap:8,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"8px 12px"}}><DiscIcon d={x.k} size={14}/><span style={{flex:1,minWidth:0,fontSize:13,fontWeight:700,color:C.text}}>{x.label}</span><span style={{fontSize:14,fontWeight:800,color:C.green}}>{x.grade}</span><span style={{fontSize:11.5,color:C.textMuted,minWidth:58,textAlign:"right"}}>{x.n+" climb"+(x.n===1?"":"s")}</span></div>)}</div></div>:null}</div>:null;})()}
          {/* CERTIFIED (owner, profile redesign 2026-12-02): the strongest trust signal a stranger can show, one line on Overview; the detail stays on the Skills tab, which a tap opens. Nothing at all when there is nothing to say, except on your own profile, which says it is not set. */(()=>{const cs=climber.certifications||[];const sk=(climber.skills||[]).length;const bd=Object.keys(climber.belayDevices||{}).length;const parts=[sk?sk+(sk===1?" skill":" skills"):"",bd?bd+(bd===1?" belay device":" belay devices"):""].filter(Boolean);if(!cs.length&&!parts.length)return own?<div style={{marginBottom:14}}>{_secHead("Certifications & skills","certs","your certifications, belay devices and skills")}{_notSet("Certifications and skills are")}</div>:null;const certTxt=cs.map(c=>{const ex=certExpiryInfo(climber.certExpiry?climber.certExpiry[c]:undefined);return c+(ex&&ex.expired?" (expired)":"");}).join(" · ");return <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}><button data-certified-line="" onClick={()=>setPt("skills")} style={{flex:1,minWidth:0,minHeight:44,display:"flex",alignItems:"center",gap:9,padding:"12px 12px",background:C.card,border:"1px solid "+C.border,borderRadius:8,cursor:"pointer",textAlign:"left",fontFamily:"inherit",color:C.text}}><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><ActionIcon name="shield" size={16} color={C.green}/></span><span style={{flex:1,minWidth:0,fontSize:13,lineHeight:1.4,overflowWrap:"anywhere"}}>{cs.length?<><b>Certified:</b>{" "+certTxt}</>:null}{(cs.length&&parts.length?" · ":"")+parts.join(" · ")}</span><Chevron color={C.textMuted}/></button>{own?own.pencil("certs","your certifications, belay devices and skills"):null}</div>;})()}
          {/* Their pace lives on Overview beside the comparison (owner 2026-11-14): a Speed tab held one small card. */}<div style={{marginBottom:!isSelf?10:14}}>{_pp?<div style={{background:C.card,borderRadius:12,padding:"12px 16px",border:`1px solid ${C.border}`}}><div style={{fontSize:12,fontWeight:700,color:C.blue,marginBottom:8}}>SPEED PROFILE</div>{_notSet("")}</div>:own&&own.speed?own.speed:<SpeedProfile climber={climber}/>}</div>{!isSelf?<SpeedCompat a={mySpeedFtHr!=null?Object.assign({},ME,{hikingSpeedFtHr:mySpeedFtHr}):ME} b={climber}/>:null}
          {(()=>{const av=weekOf(climber);return <div id={own?"me-availability":undefined} style={{marginTop:0,marginBottom:14,scrollMarginTop:8}}>{_secHead("Availability","availability","your availability")}{_pp?_notSet(""):own&&own.availability?own.availability:av.length?<div style={{display:"flex",gap:4}}>{AVAIL_SLOT_OPTS.map(o=>{const on=availSlotOn(av,o[0]);return <span key={o[0]} style={{flex:"1 1 0",minWidth:0,textAlign:"center",lineHeight:1.25,padding:"8px 2px",borderRadius:13,border:"1px solid "+(on?C.blue:C.border),background:on?C.blueBg:C.surface,color:on?C.onSolid:C.textMuted,fontSize:11.5,fontWeight:700}}>{o[1]}</span>;})}</div>:<div style={{fontSize:12.5,color:C.textMuted}}>Not shared yet</div>}</div>;})()}
          <Hr/>
          {(own||climber.resumePublic!==false)?<button onClick={()=>onResume&&onResume(climber)} style={{width:"100%",padding:"12px 13px",background:HERO_BG,boxShadow:HERO_SHEEN,border:"1px solid "+C.border,borderRadius:8,cursor:"pointer",display:"flex",alignItems:"center",gap:12,textAlign:"left",marginBottom:13}}><span style={{flexShrink:0,display:"flex"}}><ActionIcon name="doc" size={18} color={C.blue}/></span><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{own?"My climbing résumé"+(climber.resumePublic===false?" · only you can see it":""):"View climbing résumé"}</div><div style={{fontSize:11.5,color:C.textSub,marginTop:2}}>{own?"Your one-page summary — sends, courses & experience":"Sends by grade, courses & verified experience"}</div></div><Chevron color={C.textMuted}/></button>:<div style={{padding:"12px 16px",fontSize:12.5,color:C.textMuted,background:C.card,textAlign:"center",borderRadius:8,border:"1px solid "+C.border,marginBottom:13}}>This climber keeps their résumé private</div>}
          {(()=>{/* Your own logs, or another real climber's (__theirLogs, hydrated by App). */const _lg=climber.__selfLogs||climber.__theirLogs;return ((_lg&&_lg.length)||climber.pyramid)?<div style={{marginBottom:12}}><SL>Sends by grade</SL><div style={{fontSize:12,color:C.textMuted,margin:"-2px 0 8px",lineHeight:1.5}}>{climber.__selfLogs?"Your sends by grade — where you operate and what you can project.":"Their sends by grade — a quick read on where they operate."}</div>{/* Your own profile keeps the exact-grade, per-style bars; another climber's is the banded cairn (owner, 2026-12-16). The résumé keeps the bars for everyone. */}{climber.__selfLogs?<AscentPyramid routeById={routeById} logs={_lg} pyramid={climber.pyramid}/>:<SendsCairn routeById={routeById} logs={_lg} pyramid={climber.pyramid}/>}</div>:null;})()}{climber.__theirLogsFailed?null:<Challenges hideBadges routeById={routeById} logs={_chLogs} condReports={climber.__selfCondReports} who={realProfileId(climber.id)?pubName(climber):climber.name} self={!!climber.__selfLogs} onOpen={onOpenRoute} onOpenReport={onOpenReport}/>}
          <div style={{marginBottom:12}}><SL>{"Logged Climbs"+(climber.__theirLogsLoading||climber.__theirLogsFailed?"":" · "+(seedHistoryFor(climber).length+(climber.__selfLogs||climber.__theirLogs||[]).length))}</SL>{climber.__theirLogsFailed?<div style={{fontSize:12,color:C.amber,marginBottom:6,lineHeight:1.5}}>{"Couldn’t load "+(isSelf?"your":"their")+" logbook right now — this isn’t an empty one."}</div>:climber.__theirLogsLoading?<LoadingRows C={C} label={"Loading "+(isSelf?"your":"their")+" logbook…"} style={{marginBottom:6}}/>:null}{/* A logbook that failed to load, or has not loaded yet, draws NO list: TickList given no rows says "No logged climbs yet", which is a claim about the account (check:outage, run 48367509405). The line above already says which it is. */}{(climber.__theirLogsFailed||climber.__theirLogsLoading)?null:<div style={{background:C.surface,borderRadius:12,padding:"2px 12px",border:`1px solid ${C.border}`}}>{/* CLIMBING DAYS (batch B, item 18): the year grid over their own logs, real climbers only; seed history is not a calendar. */}{(()=>{const lg=climber.__selfLogs||climber.__theirLogs||[];return climber._real&&lg.length?<div style={{padding:"12px 0 8px"}}><ClimbDaysHeatmap C={C} dates={lg.map(function(l: {date?: string | null}){return l.date;})} whose={pubFirst(climber)+"’s"}/></div>:null;})()}<TickList routeById={routeById} climber={climber} logs={climber.__selfLogs||climber.__theirLogs||[]} onOpen={onOpenReport} initial={6}/></div>}</div>
          {own&&own.evidenceExtra?own.evidenceExtra:null}
          {own&&_pp?<div style={{marginBottom:13}}>{/* the strip writes the WHOLE photos list: from the empty fallback, adding one would replace the stored ones */}<SL>Photos</SL>{_notSet("")}</div>:own&&own.photos?<div style={{marginBottom:13}}>{own.photos}</div>:climber.photos&&climber.photos.length?<div style={{marginBottom:13}}><PhotoStrip photos={climber.photos} alts={climber.photoAlts}/></div>:null}
          {/* Another climber with none, or whose logs are loading or failed, shows nothing: no badge is not a claim this sheet can make. */}{_trophies.length?<div style={{marginBottom:14}}><SL>{"Badges · "+_trophies.length}</SL><BadgeGrid badges={_trophies}/></div>:(climber.__selfLogs?<div style={{marginBottom:14}}><SL>Badges</SL><div style={{fontSize:12.5,color:C.textMuted,lineHeight:1.5}}>No badges yet.</div></div>:null)}
        </div>:null}
        {pt==="skills"?<div>
          {/* SKILLS (owner, 2026-11-14): this tab used to open on an "Overall safety score /100" -- a made-up number nobody entered. It now leads with the skills the climber listed on their own profile (Edit profile → Skills). */}{own?<div style={{display:"flex",justifyContent:"flex-end",marginBottom:4}}>{own.pencil("certs","your certifications, belay devices and skills")}</div>:null}<SL>Skills</SL><div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:12}}>{(climber.skills||[]).length?(climber.skills||[]).map(sk=><span key={sk} style={{fontSize:12,color:C.text,background:C.surface,border:"1px solid "+C.border,padding:"3px 8px",borderRadius:8}}><SkillGuideLink skillKey={skillKeyOf(sk)||undefined} label={"Guide: "+sk}>{sk}</SkillGuideLink>{(()=>{/* 0430: when they last practiced it; on your own profile, a refresher hint after REFRESH_MONTHS (lib/skillPractice.js). */const k=skillKeyOf(sk);const ym=k&&climber.skillPracticed?climber.skillPracticed[k]:null;if(!ym)return null;const age=monthsSincePracticed(ym);return <span style={{color:C.textMuted}}>{" · practiced "+practicedLabel(ym)}{isSelf&&age!=null&&age>=REFRESH_MONTHS?<span style={{color:C.amber,fontWeight:700}}>{" · time for a refresher"}</span>:null}</span>;})()}</span>):_pp?_notSet(""):<span style={{fontSize:12,color:C.textMuted}}>{isSelf?"None listed yet — add yours in Edit profile.":"None listed."}</span>}</div>
          {(climber.belayDevices&&Object.keys(climber.belayDevices).length)?<div style={{marginBottom:12}}><SL>BELAY DEVICE PROFICIENCY</SL><div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{Object.entries(climber.belayDevices).map(([dev,lvl])=><span key={dev} style={{fontSize:12,padding:"2px 8px",borderRadius:8,background:lvl==="Expert"?C.greenBg:lvl==="Proficient"?C.blueBg:C.amberBg,color:lvl==="Expert"?C.green:lvl==="Proficient"?"#fff":C.amber,fontWeight:600}}>{belayLabel(dev)} · {lvl}</span>)}</div></div>:null}
          <Hr/><SL>Certifications</SL><div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:12}}>{climber.certifications.length?climber.certifications.map(c=>{const ex=certExpiryInfo(climber.certExpiry?climber.certExpiry[c]:undefined);return <span key={c} style={{fontSize:12,color:ex&&ex.expired?C.amber:C.text,background:ex&&ex.expired?C.amberBg:C.surface,border:"1px solid "+(ex&&ex.expired?C.amberBg:C.border),padding:"3px 8px",borderRadius:8}}>{c}{ex?" · "+ex.label:""}</span>;}):_pp?_notSet(""):<span style={{fontSize:12,color:C.textMuted}}>None listed.</span>}</div>
          
        </div>:null}
        {pt==="vouches"?<div>
          {/* A real climber's vouches arrive in two reads (the vouches, then their authors' names), and until
             both land `climber.vouches` is []. The tab used to render that as "No vouches yet" on every open, for as
             long as the read took, and for good when it failed, then swap the real list in underneath the reader. */}{_guestVouches?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5,padding:"18px 4px"}}>Sign in to read the vouches climbers have given. Each one names the climb they did together.</div>:vouchesUnavailable?<div style={{fontSize:13,color:C.amber,lineHeight:1.5,padding:"18px 4px"}}>{"Couldn’t load "+(isSelf?"your":"their")+" vouches — this is not a claim there are none. Check your connection and try again."}</div>:((_realId&&(realVouchesQ.isLoading||vAuthorsQ.isLoading))||(own&&own.vouchesLoading))?<div role="status" style={{textAlign:"center",padding:30,color:C.textMuted,fontSize:12}}>{"Loading vouches…"}</div>:<>
          {climber.vouches.length>0?<div style={{background:C.card,borderRadius:12,padding:12,marginBottom:12,border:`1px solid ${C.border}`}}><div style={{display:"flex",gap:12,alignItems:"stretch"}}><div style={{textAlign:"center",background:C.amberBg,border:`1px solid ${C.amber}`,borderRadius:12,padding:"12px 8px",display:"flex",flexDirection:"column",justifyContent:"center",minWidth:64,flexShrink:0}}>{avgVouch!=null?<><div style={{fontSize:28,fontWeight:800,color:C.amber,lineHeight:1}}>{avgVouch.toFixed(1)}</div><div style={{margin:"5px 0 3px",whiteSpace:"nowrap"}}><Stars n={avgVouch} size={11}/></div></>:<div style={{fontSize:30,fontWeight:800,color:C.amber,lineHeight:1}}>{climber.vouches.length}</div>}<div style={{fontSize:11.5,color:C.textMuted,fontWeight:600}}>{climber.vouches.length+" vouch"+(climber.vouches.length!==1?"es":"")}</div></div><div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",justifyContent:"center"}}>{_vouchCats.length?<div style={{display:"grid",gridTemplateColumns:"auto minmax(24px,1fr) auto",columnGap:8,rowGap:4,alignItems:"center"}}>{_vouchCats.map(([k,avg])=>[<span key={k+"l"} style={{fontSize:12,color:C.textMuted,lineHeight:1.3}}>{VOUCH_RATING_LABEL[k]}</span>,<div key={k+"b"}><Bar val={avg} max={5} color={C.blue} h={5}/></div>,<span key={k+"v"} style={{fontSize:12,color:C.textSub,textAlign:"right"}}>{avg.toFixed(1)}</span>])}</div>:<div style={{fontSize:12,color:C.textSub,lineHeight:1.45}}>No star ratings yet. These vouches endorse without rating.</div>}</div></div>{_vouchSkills.length?<div style={{marginTop:11,paddingTop:12,borderTop:"1px solid "+C.borderLight}}><div style={{fontSize:11.5,fontWeight:700,color:C.label,letterSpacing:0.4,marginBottom:6}}>SKILLS VOUCHED FOR</div><div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{_vouchSkills.map(([k,n])=><span key={k} style={{fontSize:12,fontWeight:600,background:C.blueBg,color:C.onSolid,padding:"3px 8px",borderRadius:20}}>{(SKILLS[k]?SKILLS[k].label:k)+(n>1?" ×"+n:"")}</span>)}</div></div>:null}</div>:null}
          {climber.vouches.length>1?<VouchSort id="vouch-sort-profile" value={vsort} onChange={setVSort}/>:null}
          {sortVouches(climber.vouches,vsort).map((v,i)=>{const _rid=v.routeId;return <VouchCard key={v.id||i} v={v} actions={vouchActions(v,false)} onOpenRoute={_rid&&onOpenRoute?()=>{const _r=(routeById&&routeById(_rid))||{id:_rid,name:v.route||"",_thin:true};onOpenRoute(_r);}:undefined}/>;})}
          {!climber.vouches.length?<EmptyState C={C} icon="shield">{own&&climber.hiddenVouches&&climber.hiddenVouches.length?"No vouches showing on your profile":"No vouches yet"}</EmptyState>:null}
          {own&&climber.hiddenVouches&&climber.hiddenVouches.length?<><div style={{fontSize:11.5,fontWeight:700,color:C.label,letterSpacing:0.4,margin:"16px 0 8px"}}>{"HIDDEN BY YOU · "+climber.hiddenVouches.length}</div>{climber.hiddenVouches.map((v,i)=><VouchCard key={v.id||("h"+i)} v={v} hidden actions={vouchActions(v,true)}/>)}</>:null}
          </>}{own&&own.vouchesFooter?own.vouchesFooter:null}
        </div>:null}
                {pt==="objectives"?<div><SL>Objectives</SL>{objUnavailable?<div style={{fontSize:13,color:C.amber,lineHeight:1.5}}>{"Couldn’t load "+(isSelf?"your":"their")+" objectives. Check your connection and try again."}</div>:(_realId&&realObjQ.isLoading)?<LoadingRows C={C} label="Loading objectives…"/>:climber.objectiveIds.length?<div style={{fontSize:12,color:C.textMuted,marginBottom:9,lineHeight:1.5}}>{isSelf?"Other climbers see your objectives here — a climber who saves the same climb is matched with you as a partner for it.":tx("Tap to plan a crew on any of these — even ones not yet on your list.")}</div>:<EmptyState C={C} icon="target">{isSelf?"No objectives listed yet. Save a climb you want to do and it shows here, where partners who want it too can find you.":"No objectives listed yet."}</EmptyState>}{(objUnavailable||(_realId&&realObjQ.isLoading))?null:climber.objectiveIds.map(id=>{const r=_objRoute(id);/* Your own list is not "shared" with yourself: every row read "You both want this!" on your own profile. */const shared=!isSelf&&ME.objectiveIds.includes(id);return r?<div key={id} style={{background:shared?C.blueBg:C.card,borderRadius:12,padding:"12px 12px",marginBottom:7,border:`1px solid ${shared?C.blueDim:C.border}`,display:"flex",alignItems:"center",gap:12}}><div style={{flex:1,minWidth:0}}><div style={{fontWeight:700,fontSize:13.5}}>{r.name}</div><div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{[(r._dbArea&&r._dbArea.name)||(MOUNTAINS.find(m=>m.id===r.mountainId)||{}).name,r.grade].filter(Boolean).join(" · ")}</div>{shared?<div style={{fontSize:12,color:C.blue,marginTop:3}}>You both want this!</div>:null}</div>{onFormCrew?<button onClick={()=>onFormCrew(r)} style={{flexShrink:0,padding:"8px 11px",background:shared?C.actionSolid:C.blueBg,color:shared?C.onSolid:"#fff",border:shared?"none":"1px solid "+C.blueDim,borderRadius:8,fontSize:12.5,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{shared?"Plan together":"Suggest crew"}</button>:null}</div>:null;})}{_realId?<div style={{marginTop:16}}><SL>Public lists</SL>{pubListsUnavailable?<div style={{fontSize:13,color:C.amber,lineHeight:1.5}}>{"Couldn’t load "+(isSelf?"your":"their")+" lists. Check your connection and try again."}</div>:pubListsQ.isLoading?<LoadingRows C={C} label="Loading lists…"/>:!(pubListsQ.data||[]).length?<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5}}>{isSelf?"You haven’t made a list public. Turn on Show on my profile under a list in Logbook › Objectives.":"No public lists yet."}</div>:(pubListsQ.data||[]).map(function(pl){const n=(pl.routeIds||[]).length;return <button key={pl.id} onClick={function(){setOpenList(pl);}} aria-label={"Open list "+pl.name} style={{display:"block",width:"100%",textAlign:"left",padding:"12px 13px",marginBottom:7,borderRadius:8,border:"1px solid "+C.border,background:C.card,cursor:"pointer"}}><span style={{display:"flex",alignItems:"center",gap:8}}><span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{pl.name}</span><span style={{flexShrink:0,fontSize:12,color:C.textMuted}}>{n+(n===1?" climb ›":" climbs ›")}</span></span>{pl.description?<span style={{display:"block",fontSize:12,color:C.textSub,lineHeight:1.45,marginTop:4,overflowWrap:"anywhere"}}>{pl.description}</span>:null}</button>;})}</div>:null}{openList?<SharedListView list={openList} notify={notify} onClose={function(){setOpenList(null);}} onOpenRoute={function(r){setOpenList(null);if(onOpenRoute)onOpenRoute(r);}} routeById={routeById}/>:null}</div>:null}
      </div>
      {!isSelf?<div style={{display:"flex",justifyContent:"center",gap:32,padding:"2px 16px 8px"}}><button onClick={()=>onReport&&onReport(climber)} style={{background:"none",border:"none",color:C.textMuted,fontSize:12,cursor:"pointer",textDecoration:"underline",padding:"8px 12px"}}>Report</button>{onRestrict?<button onClick={()=>{if(restricted){onRestrict(climber,false);return;}askConfirm({title:"Restrict "+pubFirst(climber)+"?",body:"A quieter option than blocking: their messages go to Message requests without a badge, and their friend requests stop pinging you. They aren’t told, and they can still see your profile and message you.",confirmLabel:"Restrict",danger:false}).then(function(ok){if(ok)onRestrict(climber,true);});}} style={{background:"none",border:"none",color:C.textMuted,fontSize:12,cursor:"pointer",textDecoration:"underline",padding:"8px 12px"}}>{restricted?"Unrestrict":"Restrict"}</button>:null}<button onClick={()=>{if(onBlock)askConfirm({title:"Block "+pubFirst(climber)+"?",body:"This also removes them as a friend and clears any friend requests between you.",confirmLabel:"Block"}).then(function(ok){if(ok)onBlock(climber);});}} style={{background:"none",border:"none",color:C.red,fontSize:12,cursor:"pointer",textDecoration:"underline",padding:"8px 12px"}}>Block {pubFirst(climber)}</button></div>:null}
    </>;
  if(own)return <div data-own-profile="" style={{padding:16}}>{own.notices?<div style={{marginBottom:12}}>{own.notices}</div>:null}<div style={{background:C.surface,borderRadius:14,width:"100%",border:"1px solid "+C.border,overflow:"clip"}}>{_body}</div></div>;
  return createPortal(<div ref={sheetRef} onClick={onClose} role="dialog" aria-label="Climber profile" aria-modal="true" style={{position:"fixed",inset:0,background:C.scrimStrong,zIndex:9800,overflowY:"auto",overscrollBehavior:"contain",display:"flex",alignItems:"flex-start",justifyContent:"center",padding:"12px 8px"}}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.surface,borderRadius:18,width:"100%",maxWidth:480,border:`1px solid ${C.border}`,overflow:"clip"}}>
      <div style={{position:"sticky",top:0,zIndex:5,height:0,display:"flex",justifyContent:"flex-end",padding:"0 16px"}}><button onClick={onClose} aria-label="Close" style={Object.assign({},POP_CLOSE_MEDIA,{marginTop:16,boxShadow:"0 2px 10px rgba(0,0,0,0.45)"})}>✕</button></div>
      {_body}
    </div>
  </div>,document.body);
}
