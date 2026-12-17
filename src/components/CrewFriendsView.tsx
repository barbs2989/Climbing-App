import { FONT_DISPLAY } from "../../lib/fonts.js";
import { tx } from "../../lib/tapWords.js";
import { C, ME, pubName, climberLine, mutualCount, crewAskedToJoin, mtnOf, cById, CLIMBERS, DEMO_FILLERS, FILLER_CLIMBERS, mutualFirstNames, pubFirst } from "../../ClimbMatchCore.jsx";
import EmptyState from "./EmptyState.tsx";
import Av from "./Av.tsx";
import { clickable } from "../../lib/clickable";
import Chevron from "./Chevron.tsx";
import { BTN_SM, SOLID_FILL } from "../../lib/buttonStyles.js";
import Lbl from "./Lbl.tsx";
import FriendsFeed from "./FriendsFeed.tsx";
import { useVouchableAmong } from "../../lib/db";
import type { FeedFriend, FeedRoute, FriendsFeedProps } from "./FriendsFeed.tsx";
import type { Dispatch, SetStateAction } from "react";

type CrewFriendsViewId = string | number;
/** The log a kudos is given on, and whose it is. */
interface CrewFriendsViewKudosTarget { userId: string | number; logId: string }
/** A friend, a person you climbed with, or a suggestion: seed climbers carry integer ids, real profiles a uuid. */
interface CrewFriendsViewPerson extends FeedFriend {
  online?: boolean;
  objectiveIds?: ReadonlyArray<string>;
  disciplines?: ReadonlyArray<string>;
}
interface CrewFriendsViewRoute extends FeedRoute { mountainId?: string; _dbArea?: { name?: string } | null }
interface CrewFriendsViewCrew {
  id: CrewFriendsViewId;
  routeId?: string | number | null;
  members: ReadonlyArray<{ climberId?: CrewFriendsViewId; status?: string }>;
}
/** A climb you logged: who was on it and when ("YYYY-MM-DD"). */
interface CrewFriendsViewPastClimb { routeId: string; date: string; partners?: ReadonlyArray<CrewFriendsViewId> }
interface CrewFriendsViewSuggestion {
  id: CrewFriendsViewId;
  profile?: { name?: string | null; avatar?: string | null; username?: string | null; show_name?: boolean | null } | null;
  mutuals?: number;
  crewsTogether?: number;
  loggedTogether?: number;
}

export interface CrewFriendsViewProps {
  /** True for a real profile id (a uuid), false for a seed climber's integer id. */
  _isUid: (v: unknown) => boolean;
  _pastClimbs: ReadonlyArray<CrewFriendsViewPastClimb>;
  /** The real profiles of the people on those logged climbs, by uuid. */
  _pastPartnerById: Record<string, CrewFriendsViewPerson | undefined>;
  activeCrews: ReadonlyArray<CrewFriendsViewCrew>;
  blocked: ReadonlyArray<{ id: CrewFriendsViewId }>;
  connect: (c: CrewFriendsViewPerson) => void;
  connections: ReadonlyArray<CrewFriendsViewPerson>;
  /** The friends read failed: say so rather than "no friends". */
  connectionsUnavailable: boolean;
  crews: ReadonlyArray<{ members?: ReadonlyArray<{ climberId?: CrewFriendsViewId }> | null }>;
  formCrew: (routeId: string | number, partners: CrewFriendsViewPerson[]) => void;
  friendCrewOpen: CrewFriendsViewId | null;
  friendReqIn: ReadonlyArray<CrewFriendsViewId>;
  friendReqOut: ReadonlyArray<CrewFriendsViewId>;
  giveKudos: (name: string, route: string, target: CrewFriendsViewKudosTarget) => void;
  givenVouches: ReadonlyArray<{ _targetId?: CrewFriendsViewId }>;
  inviteToCrew: (crewId: CrewFriendsViewId, c: CrewFriendsViewPerson) => void;
  /** Ids of the logs the climber has already given kudos on. */
  kudosGivenLogs: ReadonlyArray<string>;
  /** Mutual friends by climber id. */
  mutuals: Record<string, ReadonlyArray<CrewFriendsViewPerson> | undefined>;
  onlineOnly: boolean;
  openDm: (c: CrewFriendsViewPerson) => void;
  openRoute: (route: CrewFriendsViewRoute) => void;
  pymkQ: { data?: CrewFriendsViewSuggestion[] | null } | null | undefined;
  realFriendFeed: FriendsFeedProps["realFeed"];
  /** String ids of the profiles the climber restricted. */
  restrictedIds: ReadonlySet<string>;
  routeById: (id: string) => CrewFriendsViewRoute | undefined;
  setFriendCrewOpen: Dispatch<SetStateAction<CrewFriendsViewId | null>>;
  setFriendsOpen: (open: boolean) => void;
  setGiveVouchWith: (c: CrewFriendsViewPerson) => void;
  setOnlineOnly: Dispatch<SetStateAction<boolean>>;
  setPartnersMode: (mode: string) => void;
  setProfileModal: (c: CrewFriendsViewPerson) => void;
  setSharedRoute: (r: null) => void;
  setTab: (tab: string) => void;
  showToast: (message: string) => void;
  uid: string | null;
  unvouch: (c: CrewFriendsViewPerson) => void;
}

/* crewView==="friends"&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function CrewFriendsView({_isUid,_pastClimbs,_pastPartnerById,activeCrews,blocked,connect,connections,connectionsUnavailable,crews,formCrew,friendCrewOpen,friendReqIn,friendReqOut,giveKudos,givenVouches,inviteToCrew,kudosGivenLogs,mutuals,onlineOnly,openDm,openRoute,pymkQ,realFriendFeed,restrictedIds,routeById,setFriendCrewOpen,setFriendsOpen,setGiveVouchWith,setOnlineOnly,setPartnersMode,setProfileModal,setSharedRoute,setTab,showToast,uid,unvouch}: CrewFriendsViewProps){
  /* WHICH FRIENDS YOU CAN VOUCH FOR (0640): a vouch rests on a climb you two share, so the feed's Vouch button is drawn
     only beside a friend you share one with. One read for the whole list; while it is loading or failed nothing is
     known, and the button is left out rather than offered to refuse. A profile's own Vouch button explains the rule. */
  const vouchableQ=useVouchableAmong(uid?connections.map(c=>c.id).filter((x): x is string=>typeof x==="string"):[],!!uid);
  return <div style={{marginBottom:18}}>
          
          {/* No presence system exists for a real friend, so `online` is never set on one and this chip read
              "0 online now" — and, tapped, "None of your friends are online" — about people nobody measured. */}{connections.some(c=>typeof c.online==="boolean")?<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:11}}><button onClick={()=>setOnlineOnly(v=>!v)} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",borderRadius:20,border:"1px solid "+(onlineOnly?C.green:C.border),background:onlineOnly?C.greenBg:C.surface,cursor:"pointer"}}><span style={{width:7,height:7,borderRadius:4,background:C.green,display:"inline-block"}}></span><span style={{fontSize:12,fontWeight:700,color:onlineOnly?C.green:C.textSub}}>{connections.filter(c=>c.online).length+" online now"}</span></button>{onlineOnly?<span style={{fontSize:11.5,color:C.textMuted}}>{tx("Tap to show everyone")}</span>:null}</div>:null}{onlineOnly&&!connections.some(c=>c.online)?<EmptyState C={C} icon="partners" style={{marginBottom:10}}>None of your friends are online right now — check back later or find new partners below.</EmptyState>:null}
          {connections.length?<div>{[...connections].filter(c=>!onlineOnly||c.online).sort((a,b)=>(b.online?1:0)-(a.online?1:0)).slice(0,5).map(c=>{const sObj=(c.objectiveIds||[]).filter(id=>ME.objectiveIds.includes(id)).map(id=>routeById(id)).filter(Boolean) as CrewFriendsViewRoute[];const fopen=friendCrewOpen===c.id;return <div key={c.id} style={{borderBottom:"1px solid "+C.borderLight}}><div style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0"}}><div onClick={()=>{setSharedRoute(null);setProfileModal(c);}} style={{cursor:"pointer",flexShrink:0}}><Av src={c.avatar} size={42} online={c.online}/></div><div style={{flex:1,minWidth:0}}><div {...clickable(()=>{setSharedRoute(null);setProfileModal(c);})} style={{fontSize:13.5,fontWeight:700,cursor:"pointer"}}>{/* pubName, not the raw name: the profile and the inbox already gate a climber's display name behind their own `showName` and these two did not, so one person rendered as "Quinn Fixture" on the friends list and "@quinnfixture" on their profile — two of four surfaces in the SAME trust tier disagreeing. Unified on the gate, now that 0175 makes the setting real. */pubName(c)}</div>{sObj.length?<button onClick={()=>setFriendCrewOpen(o=>o===c.id?null:c.id)} aria-expanded={fopen} style={{minHeight:44,display:"inline-flex",alignItems:"center",gap:4,marginTop:2,padding:0,background:"none",border:"none",color:C.green,fontWeight:600,fontSize:11.5,cursor:"pointer"}}>{""+sObj.length+" shared objective"+(sObj.length!==1?"s":"")}<Chevron inline open={fopen} size={13} color={"currentColor"}/></button>:<div {...clickable(()=>{setSharedRoute(null);setProfileModal(c);})} style={{fontSize:11.5,marginTop:1,color:C.textMuted,cursor:"pointer"}}>{climberLine(c)+(c.online?" · online":"")+(mutualCount(c.id,mutuals)?" · "+mutualCount(c.id,mutuals)+" mutual":"")}</div>}</div><button onClick={()=>openDm(c)} title="Message" style={{flexShrink:0,padding:"8px 12px",background:C.blueChip,color:C.onSolid,border:"1px solid "+C.blueChip,borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>Message</button>{givenVouches.some(v=>v._targetId===c.id)?<button onClick={()=>unvouch(c)} aria-pressed={true} title={tx("You vouched — tap to withdraw")} style={{flexShrink:0,padding:"8px 12px",background:C.greenBg,color:C.green,border:"1px solid "+C.greenDim,borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>✓ Vouched</button>:<button onClick={()=>setGiveVouchWith(c)} title="Vouch" style={{flexShrink:0,padding:"8px 12px",background:C.greenBg,color:C.green,border:"1px solid "+C.green,borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"}}>Vouch</button>}</div>{fopen?<div style={{background:C.surface,border:"1px solid "+C.blueDim,borderRadius:12,padding:"8px 12px",margin:"0 0 10px 53px"}}><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,letterSpacing:0.7,marginBottom:8,textTransform:"uppercase"}}>{"You both want "+(sObj.length===1?"this climb":"these "+sObj.length+" climbs")}</div>{sObj.map(r=>{const ex=activeCrews.find(cr=>cr.routeId===r.id);const asked=crewAskedToJoin(ex,c.id);const already=!asked&&ex&&ex.members.some(m=>m.climberId===c.id);return <div key={r.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"4px 0"}}><div {...clickable(()=>openRoute(r))} style={{minWidth:0,cursor:"pointer",flex:1}}><div style={{fontSize:12.5,fontWeight:600,color:C.text,overflowWrap:"anywhere"}}>{""+r.name}</div><div style={{fontSize:11.5,color:C.textMuted}}>{mtnOf(r)+" · "+r.grade}</div></div>{asked?<span style={{flexShrink:0,fontSize:12,fontWeight:700,color:C.amber}}>Asked to join</span>:already&&ex.members.some(m=>m.climberId===c.id&&m.status==="invited")?<span style={{flexShrink:0,fontSize:12,fontWeight:700,color:C.amber}}>Invited</span>:already?<span style={{flexShrink:0,fontSize:12,fontWeight:700,color:C.green}}>✓ On this crew</span>:ex?<button onClick={()=>inviteToCrew(ex.id,c)} style={{...BTN_SM,minHeight:36,flexShrink:0,background:C.amberBg,color:C.amber,border:"1px solid "+C.amber,whiteSpace:"nowrap",minWidth:134,textAlign:"center"}}>+ Invite to crew</button>:<button onClick={()=>formCrew(r.id,[c])} style={{...BTN_SM,minHeight:36,flexShrink:0,...SOLID_FILL(C),color:C.onSolid,border:"1px solid "+C.actionSolid,whiteSpace:"nowrap",minWidth:134,textAlign:"center"}}>Form crew</button>}</div>;})}</div>:null}</div>;})}{connections.length>5?<button onClick={()=>setFriendsOpen(true)} style={{width:"100%",marginTop:10,padding:"9px",background:C.card,border:"1px solid "+C.border,borderRadius:8,color:C.blue,fontSize:13,fontWeight:600,cursor:"pointer"}}>{"See all "+connections.length+" friends →"}</button>:null}</div>:<div style={{fontSize:13,color:C.textSub,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px"}}>{connectionsUnavailable?"Couldn’t load your friends — this is not an empty list. Check your connection and try again.":"No friends yet. Add climbers from their profile, the leaderboard, or notifications, and accept requests here."}</div>}<button onClick={()=>{setPartnersMode("partners");setTab("discover");}} style={{width:"100%",marginTop:4,padding:"12px",background:C.blueBg,border:"1px solid "+C.blueDim,borderRadius:8,color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer"}}>Find more friends →</button>{(()=>{const myFids=connections.map(function(x){return x.id;});const ex: Record<string, number>={};[0 as CrewFriendsViewId].concat(myFids).concat(friendReqOut).concat(friendReqIn).concat(blocked.map(function(b){return b.id;})).forEach(function(i){ex[i]=1;});const byP: Record<string, { routeId: string; date: string }>={};_pastClimbs.forEach(function(cl){(cl.partners||[]).forEach(function(pid){if(ex[pid])return;if(!byP[pid]||cl.date>byP[pid].date)byP[pid]={routeId:cl.routeId,date:cl.date};});});const _who=function(pid: CrewFriendsViewId){return _isUid(pid)?_pastPartnerById[pid]:cById(pid);};/* Count only who renders, so "N to add" is the carousel under it. */const ids=Object.keys(byP).map(function(k){return /^\d+$/.test(k)?Number(k):k;}).filter(function(pid){return !!_who(pid);});if(!ids.length)return null;ids.sort(function(a,b){return byP[b].date.localeCompare(byP[a].date);});return <div style={{marginTop:18,paddingTop:15,borderTop:"1px solid "+C.borderLight}}><div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:3}}><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7}}>People you’ve climbed with</div><span style={{fontSize:12,color:C.textMuted}}>{ids.length+" to add"}</span></div><div style={{fontSize:11.5,color:C.textMuted,marginBottom:9}}>From climbs you’ve logged together — not connected yet.</div><div data-cm-scroll-x="" style={{display:"flex",gap:12,overflowX:"auto",paddingBottom:4,marginLeft:-2,marginRight:-2,paddingLeft:2,paddingRight:2}}>{ids.map(function(pid){const c=_who(pid);if(!c)return null;const r: { name?: string }=routeById(byP[pid].routeId)||{};return <div key={pid} style={{flexShrink:0,width:160,background:C.card,border:"1px solid "+C.greenDim,borderRadius:12,padding:"12px 12px 12px",textAlign:"center"}}><div {...clickable(function(){setSharedRoute(null);setProfileModal(c);})} style={{cursor:"pointer"}}><Av src={c.avatar} size={58} online={c.online}/><div style={{fontSize:13.5,fontWeight:700,marginTop:8,overflowWrap:"anywhere"}}>{pubName(c)}</div><div style={{fontSize:12,color:C.green,marginTop:3,fontWeight:700}}>{<Lbl s={"Climbed together"}/>}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2,overflowWrap:"anywhere"}}>{(r.name||"a route")+" · "+(function(){const q=byP[pid].date.split("-");return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][(+q[1])-1]+" "+q[0];})()}</div></div><button onClick={function(){connect(c);}} aria-label={"Add "+pubName(c)} style={{width:"100%",marginTop:9,padding:"9px",background:C.green,color:C.onBright,border:"none",borderRadius:8,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>+ Add friend</button></div>;})}</div></div>;})()}{(()=>{const myFids=connections.map(x=>x.id);const pend=friendReqOut.concat(friendReqIn);const excl: Record<string, number>={};[0 as CrewFriendsViewId].concat(myFids).concat(pend).forEach(function(i){excl[i]=1;});_pastClimbs.forEach(function(cl){(cl.partners||[]).forEach(function(pid){excl[pid]=1;});});const climbed: Record<string, number>={};crews.forEach(function(cr){(cr.members||[]).forEach(function(m){if(m.climberId&&!excl[m.climberId])climbed[m.climberId]=1;});});const _realPymk=(uid&&pymkQ&&pymkQ.data)?pymkQ.data.filter(function(r){return !excl[r.id]&&!restrictedIds.has(String(r.id))&&!(blocked||[]).some(function(b){return b.id===r.id;});}).map(function(r){const p=r.profile||{};return {c:{id:r.id,name:p.name||"Climber",avatar:p.avatar||"",username:p.username||"",showName:!!p.show_name,disciplines:[],objectiveIds:[]},mc:r.mutuals||0,ct:(r.crewsTogether||0)>0||(r.loggedTogether||0)>0};}):null;const pool=(CLIMBERS as CrewFriendsViewPerson[]).concat(DEMO_FILLERS?FILLER_CLIMBERS.slice(0,40):[]);const scored: { c: CrewFriendsViewPerson; mc: number; ct: boolean }[]=_realPymk||pool.filter(function(c){return !excl[c.id];}).map(function(c){return {c:c,mc:mutualCount(c.id,mutuals),ct:!!climbed[c.id]};}).filter(function(o){return o.mc>0||o.ct;});scored.sort(function(a,b){return ((b.ct?1:0)-(a.ct?1:0))||(b.mc-a.mc);});const top=scored.slice(0,8);if(!top.length)return null;return <div style={{marginTop:18,paddingTop:15,borderTop:"1px solid "+C.borderLight}}><div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:9}}><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7}}>People you may know</div><span style={{fontSize:12,color:C.textMuted}}>{top.length+" suggested"}</span></div><div data-cm-scroll-x="" style={{display:"flex",gap:12,overflowX:"auto",paddingBottom:4,marginLeft:-2,marginRight:-2,paddingLeft:2,paddingRight:2}}>{top.map(function(o){const c=o.c;const reason=o.ct?"Climbed together":(o.mc+" mutual friend"+(o.mc!==1?"s":""));const mn=o.ct?null:mutualFirstNames(c.id,mutuals).slice(0,2).join(", ");return <div key={c.id} style={{flexShrink:0,width:152,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px 12px",textAlign:"center"}}><div {...clickable(function(){setSharedRoute(null);setProfileModal(c);})} style={{cursor:"pointer"}}><Av src={c.avatar} size={58} online={c.online}/><div style={{fontSize:13.5,fontWeight:700,marginTop:8,overflowWrap:"anywhere"}}>{pubName(c)}</div><div style={{fontSize:12,color:o.ct?C.green:C.blue,marginTop:3,fontWeight:700,overflowWrap:"anywhere"}}>{reason}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2,minHeight:13,overflowWrap:"anywhere"}}>{mn||(o.ct?"You’ve climbed together":"")}</div></div><button onClick={function(){connect(c);}} aria-label={"Add "+pubName(c)} style={{width:"100%",marginTop:9,padding:"9px",background:C.blueChip,color:C.onSolid,border:"1px solid "+C.blueDim,borderRadius:8,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>+ Add friend</button></div>;})}</div></div>;})()}<FriendsFeed connections={connections} realFeed={realFriendFeed} realKudosOn={it=>kudosGivenLogs.indexOf((it.kt as CrewFriendsViewKudosTarget).logId)>=0} onRealKudos={it=>giveKudos((it.a as { user: string }).user,(it.route as FeedRoute).name,it.kt as CrewFriendsViewKudosTarget)} onOpenRoute={r=>{openRoute(r);}} onOpenProfile={c=>c.id===0?setTab("me"):setProfileModal(c)} onKudos={it=>showToast("Kudos sent to "+pubFirst(it.f))} onMsg={c=>openDm(c)} onVouch={c=>setGiveVouchWith(c)} onUnvouch={unvouch} hasVouched={id=>givenVouches.some(v=>v._targetId===id)} canVouch={f=>!uid||typeof f.id!=="string"||!!(vouchableQ.data&&vouchableQ.data[f.id])}/>
          
        </div>;
}
