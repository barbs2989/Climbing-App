import FirstFew from "./FirstFew.tsx";
import type { Climber } from "../types/app.ts";
import { noteBox } from "../../lib/accents.js";
import { discLabel } from "../../lib/discLabels.js";
import { dayText, C, pubName, ME, climberLine, mutualCount, SZ6, mutualLabel, mutualFirstNames, pubFirst, gdlabel, shortDate, relTime } from "../../ClimbMatchCore.jsx";
import Av from "./Av.tsx";
import NewTag from "./NewTag.tsx";
import { groupReqAlertId, newBox, useShownAlerts } from "../../lib/newAlerts.js";
import type { NewAlerts } from "../../lib/newAlerts.js";
import ActionIcon from "./ActionIcon.tsx";
import { clickable } from "../../lib/clickable";
import Chevron from "./Chevron.tsx";
import { LogTagRow, LogTagAnswered } from "../../lib/LogTagConfirmations.jsx";
import { useState } from "react";
import Head from "./Head.tsx";
import { spotsLeftText } from "../../lib/crewSpots.js";
import { BTN_GO, BTN_QUIET, BTN_GOES } from "../../lib/buttonStyles.js";
import { rsvpGroupEvent, declineGroupEventInvite } from "../../lib/db";
import { patchQueries } from "../../lib/queryClientRef";
import type { ReactNode } from "react";
import { FONT_DISPLAY } from "../../lib/fonts.js";

type CrewRequestsViewId = string | number;
/** A climber as a request names them: a seed climber (integer id) or a real profile (uuid). */
interface CrewRequestsViewPerson extends Pick<Climber, "username" | "showName" | "avatar" | "online" | "objectiveIds"> {
  id: CrewRequestsViewId;
  name: string;
  verified?: boolean;
}
/** The place a crew is on, as crewPlace() resolves it. */
interface CrewRequestsViewPlace { kind?: string; disc?: string | null; name?: string; grade?: string | null; parentName?: string | null }
/** A climber asking onto a crew the climber runs. */
interface CrewRequestsViewJoinReq { id: CrewRequestsViewId; crewId: CrewRequestsViewId; climberId: CrewRequestsViewId; note?: string | null; since?: string | null }
/** A stored crew invite row, with the crew it names. */
interface CrewRequestsViewCrewInviteRow {
  crew_id: CrewRequestsViewId;
  note?: string | null;
  joined_at?: string | null;
  crews?: { cap?: number | null; created_by?: string | null; private?: boolean | null; dates?: string[] | null; agreed_date?: string | null; crew_members?: ReadonlyArray<{ status?: string }> | null } | null;
}
/** A group, as seed groups and stored groups both carry the fields read here. */
interface CrewRequestsViewGroup { id: string; name: string; memberIds?: ReadonlyArray<CrewRequestsViewId> }
/** An invite to a group or a request to join one. */
interface CrewRequestsViewGroupReq {
  type: string;
  groupId: string;
  /** The group's name as the invite read it, for when the groups read has not answered. */
  groupName?: string;
  fromId?: CrewRequestsViewId;
  climberId?: CrewRequestsViewId;
  invitedBy?: CrewRequestsViewId | null;
  since?: string | null;
  rules?: ReadonlyArray<unknown> | null;
  _db?: boolean;
}
interface CrewRequestsViewEventInvite {
  event_id: string;
  invited_by?: CrewRequestsViewId | null;
  created_at?: string | null;
  group_events?: { title?: string; event_date?: string; groups?: { name?: string } | null } | null;
}
/** A stored friend-request row (direction "out" is one the climber sent). */
interface CrewRequestsViewConnRow {
  _dbId: string;
  otherId: CrewRequestsViewId;
  direction: string;
  status: string;
  createdAt?: string | null;
  profile?: { name?: string | null; avatar?: string | null; username?: string | null; show_name?: boolean | null } | null;
}
/** A React Query result of which only the fields this screen reads are declared. */
interface CrewRequestsViewQuery<T> { data?: T | null; isPending?: boolean; refetch: () => unknown }

/** A log_tags_for_me row: a partner's logged climb that tags the climber. */
interface CrewRequestsViewLogTag { log_id: string; author_name?: string | null; author_username?: string | null; route_name?: string | null; route_grade?: string | null; date_climbed?: string | null; tick_type?: string | null; verdict?: string | null }
export interface CrewRequestsViewProps {
  /** Which requests are new; showing them here saves them as seen. */
  news: NewAlerts;
  /** Unanswered climbs to confirm, answered here with the same row the bell uses. */
  logTags: ReadonlyArray<CrewRequestsViewLogTag>;
  /** The climbs to confirm already answered, newest first, each with a Change. */
  logTagsAnswered: ReadonlyArray<CrewRequestsViewLogTag>;
  _connRow: (otherId: CrewRequestsViewId) => CrewRequestsViewConnRow | null;
  _groupPerson: (id: CrewRequestsViewId | null | undefined) => CrewRequestsViewPerson | null | undefined;
  /** True for a real profile id (a uuid), false for a seed climber's integer id. */
  _isUid: (v: unknown) => boolean;
  _openEventInvites: ReadonlyArray<CrewRequestsViewEventInvite>;
  _reqClimber: (id: CrewRequestsViewId) => CrewRequestsViewPerson | null | undefined;
  /** Optimistically sets the RSVP in the cache; returns the undo. */
  _rsvpPatch: (eventId: string, going: boolean) => () => void;
  acceptJoin: (id: CrewRequestsViewId) => void;
  acceptRealCrewInvite: (row: CrewRequestsViewCrewInviteRow) => void;
  acceptReq: (c: CrewRequestsViewPerson) => void;
  allJoinIn: ReadonlyArray<CrewRequestsViewJoinReq>;
  blocked: ReadonlyArray<{ id: CrewRequestsViewId }> | null;
  /** The friends read failed: say so rather than "no requests". */
  connectionsUnavailable: boolean;
  createdGroups: ReadonlyArray<CrewRequestsViewGroup>;
  crewInvitePlace: (row: CrewRequestsViewCrewInviteRow) => CrewRequestsViewPlace | null;
  crewInviterById: (id: string | null | undefined) => CrewRequestsViewPerson | undefined;
  /** The crew-invites read failed: say so rather than "no invites". */
  crewInvitesUnavailable: boolean;
  crewMemberById: (id: CrewRequestsViewId) => CrewRequestsViewPerson | null | undefined;
  crews: ReadonlyArray<{ id: CrewRequestsViewId }>;
  declineJoin: (id: CrewRequestsViewId) => void;
  declineRealCrewInvite: (row: CrewRequestsViewCrewInviteRow) => void;
  declineReq: (id: CrewRequestsViewId) => void;
  friendReqIn: ReadonlyArray<CrewRequestsViewId>;
  friendReqOut: ReadonlyArray<CrewRequestsViewId>;
  groupAnyPerson: (id: CrewRequestsViewId | null | undefined) => CrewRequestsViewPerson | null | undefined;
  groupEventsQ: CrewRequestsViewQuery<unknown>;
  groupJoinReqCard: (rq: CrewRequestsViewGroupReq, group: CrewRequestsViewGroup, key: number, inGroup: boolean, fresh?: boolean) => ReactNode;
  groupMark: (group: CrewRequestsViewGroup, size: number) => ReactNode;
  /** Group invites and join requests, seed and stored. */
  groupReqsAll: ReadonlyArray<CrewRequestsViewGroupReq>;
  /** Accepts a group invite; a group with rules asks for the agreement first. */
  answerGroupInvite: (group: CrewRequestsViewGroup, rules?: ReadonlyArray<unknown> | null) => void;
  declineGroupInvite: (group: CrewRequestsViewGroup) => void;
  openGroup: (id: string) => void;
  /** These reads failed: the screen names what may be missing. */
  groupRequestsUnavailable: boolean;
  eventInvitesUnavailable: boolean;
  logTagsUnavailable: boolean;
  /** The crews read failed, so a climber asking to join one of them is not here. */
  crewsUnavailable: boolean;
  mutuals: Record<string, ReadonlyArray<CrewRequestsViewPerson> | undefined>;
  myConnQ: CrewRequestsViewQuery<ReadonlyArray<CrewRequestsViewConnRow>> | null | undefined;
  /** The crews the climber has asked to join, still pending. */
  myCrewAsks: () => ReadonlyArray<{ id: CrewRequestsViewId; org?: CrewRequestsViewPerson | null }>;
  myCrewInvitesQ: CrewRequestsViewQuery<ReadonlyArray<CrewRequestsViewCrewInviteRow>>;
  /** The invites still worth answering: a trip ahead, from a climber who is not blocked. */
  myCrewInvites: ReadonlyArray<CrewRequestsViewCrewInviteRow>;
  myEventInvitesQ: CrewRequestsViewQuery<unknown>;
  myGroupsQ: CrewRequestsViewQuery<ReadonlyArray<CrewRequestsViewGroup>>;
  openCrewCard: (id: CrewRequestsViewId) => void;
  /** Ids of the groups the climber has asked to join. */
  pendingGroups: ReadonlyArray<string>;
  placeOf: (crew: { id: CrewRequestsViewId }) => CrewRequestsViewPlace | null;
  /** The note each requester sent, by climber id. */
  reqNotes: Record<string, string | undefined>;
  sentWhen: (ts: number) => string;
  setMutualModal: (c: CrewRequestsViewPerson) => void;
  setProfileModal: (c: CrewRequestsViewPerson) => void;
  setSharedRoute: (r: null) => void;
  showToast: (message: string) => void;
  uid: string | null;
  withdrawGroupReq: (group: CrewRequestsViewGroup) => void;
  withdrawJoin: (id: CrewRequestsViewId) => void;
  withdrawReq: (c: CrewRequestsViewPerson) => void;
}

/* crewView==="requests"&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function CrewRequestsView({news,logTags,logTagsAnswered,_connRow,_groupPerson,_isUid,_openEventInvites,_reqClimber,_rsvpPatch,acceptJoin,acceptRealCrewInvite,acceptReq,allJoinIn,blocked,connectionsUnavailable,createdGroups,crewInvitePlace,crewInviterById,crewInvitesUnavailable,crewMemberById,crews,declineJoin,declineRealCrewInvite,declineReq,friendReqIn,friendReqOut,groupAnyPerson,groupEventsQ,groupJoinReqCard,groupMark,groupReqsAll,answerGroupInvite,declineGroupInvite,openGroup,groupRequestsUnavailable,eventInvitesUnavailable,logTagsUnavailable,crewsUnavailable,mutuals,myConnQ,myCrewAsks,myCrewInvitesQ,myCrewInvites,myEventInvitesQ,myGroupsQ,openCrewCard,pendingGroups,placeOf,reqNotes,sentWhen,setMutualModal,setProfileModal,setSharedRoute,showToast,uid,withdrawGroupReq,withdrawJoin,withdrawReq}: CrewRequestsViewProps){
  const [answeredOpen,setAnsweredOpen]=useState(false);
  /* NEW REQUESTS ARE HIGHLIGHTED (owner 2026-12-24), under the same ids as the bell, so one seen there is not new here. */
  const isNew=news.isNew;useShownAlerts(true,logTags.map(t=>"ltag_"+t.log_id).concat(myCrewInvites.map(x=>"cinvdb_"+x.crew_id),allJoinIn.map(x=>"cjr_"+x.id),friendReqIn.map(id=>"freq_"+id),groupReqsAll.map(groupReqAlertId),_openEventInvites.map(x=>"evinv_"+x.event_id)),news);
  /* one heading for every section (they had grown three looks) */
  const head=(title: string,sub?: string)=><div style={{margin:"20px 0 8px"}}><Head C={C}>{title}</Head>{sub?<div style={{fontSize:12,color:C.textMuted,marginTop:3,lineHeight:1.45}}>{sub}</div>:null}</div>;
  const crewNone=<div style={{textAlign:"center",padding:"24px 16px",marginTop:12,background:C.surface,borderRadius:12}}><div style={{display:"flex",justifyContent:"center",marginBottom:8}}><ActionIcon name="partners" size={26} color={C.textMuted}/></div><div style={{fontSize:14,fontWeight:600,color:C.text}}>{crewInvitesUnavailable?"Couldn’t load your crew invites":"No crew invites"}</div><div style={{fontSize:12,color:C.textSub,marginTop:4}}>{crewInvitesUnavailable?"An invite you already have would not be shown, so do not read this as none waiting.":"When a partner invites you to their crew, it lands here."}</div></div>;
  const friendNone=<div style={{textAlign:"center",padding:"24px 16px",marginTop:12,background:C.surface,border:"1px dashed "+C.border,borderRadius:12}}><div style={{display:"flex",justifyContent:"center",marginBottom:8}}><ActionIcon name="user" size={30} color={C.textMuted}/></div><div style={{fontSize:14,fontWeight:600,color:C.text}}>{connectionsUnavailable?"Couldn’t load your friend requests":"No friend requests yet"}</div><div style={{fontSize:12,color:C.textSub,marginTop:4,lineHeight:1.5}}>{connectionsUnavailable?"A request already waiting on you would not be shown, so do not read this as none.":"When someone asks to connect, they will show up here so you can review them together."}</div></div>;
  /* A FAILED READ IS NOT "NOTHING WAITING": the kinds with no empty box of their own simply left the screen. */
  const missing=[logTagsUnavailable?"climbs to confirm":null,crewsUnavailable?"requests to join your crews":null,groupRequestsUnavailable?"group invites and requests":null,eventInvitesUnavailable?"event invites":null].filter(Boolean);
  return <div style={{marginBottom:16}}>{missing.length?<div role="status" style={{fontSize:13,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginTop:12,lineHeight:1.45}}>{"Couldn’t load your "+missing.join(", ")+". Anything waiting there is not shown."}</div>:null}{logTags.length?<div>{head("Climbs to confirm ("+logTags.length+")")}{<FirstFew items={logTags} first={5} noun="climbs to confirm">{t=><LogTagRow key={t.log_id} fresh={isNew("ltag_"+t.log_id)} tag={t} showToast={showToast}/>}</FirstFew>}</div>:null}{logTagsAnswered.length?<div style={{marginTop:logTags.length?4:16}}><button onClick={()=>setAnsweredOpen(o=>!o)} aria-expanded={answeredOpen} style={{width:"100%",minHeight:44,display:"flex",alignItems:"center",justifyContent:"space-between",background:"none",border:"none",padding:"0 2px",color:C.textSub,fontSize:13,fontWeight:700,cursor:"pointer"}}><span>{"Tags you’ve answered ("+logTagsAnswered.length+")"}</span><Chevron open={answeredOpen} color={C.textMuted}/></button><div style={{fontSize:12,color:C.textMuted,padding:"0 2px",marginTop:-8,marginBottom:8,lineHeight:1.45}}>Climbs a partner logged with you, and whether you said you were there. Change an answer here.</div>{answeredOpen?logTagsAnswered.map(t=><LogTagAnswered key={t.log_id} tag={t} showToast={showToast}/>):null}</div>:null}{crewInvitesUnavailable?crewNone:null}{myCrewInvites.length?<div>{head("Crew invites ("+myCrewInvites.length+")","Climbers inviting you onto their trip party for a climb or a crag session.")}{<FirstFew items={myCrewInvites} first={5} noun="crew invites">{function(row){const inviter=crewInviterById(row.crews&&row.crews.created_by);const r=crewInvitePlace(row);return <div key={row.crew_id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8,...newBox(isNew("cinvdb_"+row.crew_id))}}>{/* WHO IS ASKING (three-climber walk, 2026-12-24): the one request row whose climber could not be opened, so you were asked to rope up with a name. */}<div {...(inviter?clickable(function(){setSharedRoute(null);setProfileModal(inviter);}):{})} style={{display:"flex",alignItems:"center",gap:12,marginBottom:8,cursor:inviter?"pointer":"default"}}><Av src={inviter&&inviter.avatar} size={40}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700}}><NewTag on={isNew("cinvdb_"+row.crew_id)}/>{inviter?pubName(inviter):"A climber"}</div><div style={{fontSize:12,color:C.textSub,marginTop:1}}>{"wants you on their crew for "+(r&&r.name?r.name:"a climb")}</div>{/* THE CREW BEFORE YOU ANSWER (walkthrough 2026-11-14: the sheet promised "anyone you invite sees the crew details", and the invite showed only the climb's name). Where, how hard, which day, how many are in. */(function(){const cw=row.crews||{};const where=(r&&r.parentName&&r.parentName!==r.name)?r.parentName:null;const g=(r&&r.grade)||null;const fmt=function(d: string){return dayText(d,"weekday");};const ds=Array.isArray(cw.dates)?cw.dates:[];const day=cw.agreed_date?("Day: "+fmt(cw.agreed_date)):(ds.length===1?("Proposed: "+fmt(ds[0])):(ds.length>1?(ds.length+" days proposed"):"No day yet"));const inN=Array.isArray(cw.crew_members)?cw.crew_members.filter(function(m: {status?: string}){return m&&m.status==="confirmed";}).length:0;/* an area says nothing about what you would be climbing; a route's grade does */const disc=r&&r.kind==="area"&&r.disc?discLabel(r.disc):null;const bits=[where,disc,g,day,inN?(inN+" already in"):null,/* the first to say yes are in (0703), so how many spots are left is worth knowing before you answer */cw.cap?spotsLeftText(Math.max(0,cw.cap-inN)):null].filter(Boolean);return bits.length?<div style={{fontSize:12,color:C.text,marginTop:3,lineHeight:1.45}}>{bits.join(" · ")}</div>:null;})()}{/* PRIVATE (0426): say so before they answer -- who is on it stays between the people on it. */row.crews&&row.crews.private?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>Private crew · only the people on it see who’s in it</div>:null}{row.joined_at?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{sentWhen(Date.parse(row.joined_at))}</div>:null}</div></div>{row.note?<div style={{fontSize:13,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>{"“"+row.note+"”"}</div>:null}<div style={{display:"flex",gap:12}}><button onClick={()=>acceptRealCrewInvite(row)} style={{...BTN_GO(C),minHeight:44,flex:1}}>✓ Accept</button><button onClick={()=>declineRealCrewInvite(row)} style={BTN_QUIET(C)}>Decline</button></div></div>;}}</FirstFew>}</div>:null}{/* Climbers asking onto a crew YOU run. These reached the crew card, Home's Unfinished business and the bell, but not this screen, which says it holds everything waiting on you (owner, 2026-10-22). */}{allJoinIn.length?<div>{head("Asking to join your crews ("+allJoinIn.length+")","Climbers who want onto a crew you started.")}{<FirstFew items={allJoinIn} first={5} noun="requests">{function(jq){const cl=crewMemberById(jq.climberId);const cw=crews.find(function(c){return c.id===jq.crewId;});const rt=cw?placeOf(cw):null;return <div key={jq.id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8,...newBox(isNew("cjr_"+jq.id))}}><div {...clickable(function(){if(cl){setSharedRoute(null);setProfileModal(cl);}})} style={{display:"flex",alignItems:"center",gap:12,marginBottom:8,cursor:cl?"pointer":"default"}}><Av src={cl&&cl.avatar} size={40}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}><NewTag on={isNew("cjr_"+jq.id)}/>{cl?pubName(cl):"A climber"}</div><div style={{fontSize:12,color:C.textSub,marginTop:1}}>{"asked to join your crew for "+(rt&&rt.name?rt.name:"a climb")}</div>{jq.since?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{sentWhen(Date.parse(jq.since))}</div>:null}</div></div>{jq.note?<div style={{fontSize:13,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>{"“"+jq.note+"”"}</div>:null}<div style={{display:"flex",gap:12}}><button onClick={function(){acceptJoin(jq.id);}} style={{...BTN_GO(C),minHeight:44,flex:1}}>✓ Accept</button><button onClick={function(){declineJoin(jq.id);}} style={{...BTN_QUIET(C),flex:1}}>Decline</button><button onClick={function(){openCrewCard(jq.crewId);}} style={BTN_GOES(C)}>Crew</button></div></div>;}}</FirstFew>}</div>:null}{connectionsUnavailable&&!friendReqIn.length?friendNone:null}{(()=>{const REQS=friendReqIn.map(_reqClimber).filter(Boolean) as CrewRequestsViewPerson[];if(!REQS.length)return null;return <div style={{marginBottom:12}}>{head("Friend requests ("+REQS.length+")","Climbers asking to connect with you.")}{<FirstFew items={REQS} first={5} noun="friend requests">{c=>{const sn=(c.objectiveIds||[]).filter(id=>ME.objectiveIds.includes(id)).length;const _rq=_connRow(c.id);return <div key={c.id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8,...newBox(isNew("freq_"+c.id))}}><div style={{display:"flex",alignItems:"center",gap:12,marginBottom:8}}><div onClick={()=>{setSharedRoute(null);setProfileModal(c);}} style={{cursor:"pointer",flexShrink:0}}><Av src={c.avatar} size={40} online={c.online}/></div><div {...clickable(()=>{setSharedRoute(null);setProfileModal(c);})} style={{flex:1,minWidth:0,cursor:"pointer"}}><div style={{fontSize:14,fontWeight:600,display:"flex",alignItems:"center",gap:4}}><NewTag on={isNew("freq_"+c.id)}/>{pubName(c)}{c.verified?<span style={{color:C.green,fontSize:12}}>✓</span>:null}</div><div style={{fontSize:12,color:C.textMuted}}>{climberLine(c)+(sn>0?" · "+sn+" shared objective"+(sn!==1?"s":""):"")}</div>{_rq&&_rq.createdAt?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{sentWhen(Date.parse(_rq.createdAt))}</div>:null}</div></div>{mutualCount(c.id,mutuals)?<div {...clickable(()=>setMutualModal(c))} style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:C.blue,fontWeight:700,marginBottom:12,cursor:"pointer"}}><span style={{display:"inline-flex"}}><ActionIcon name="crews" size={13} color={C.blue}/></span><span style={SZ6}>{mutualLabel(c.id,mutuals)+(mutualFirstNames(c.id,mutuals).length?" · incl. "+mutualFirstNames(c.id,mutuals).slice(0,2).join(", "):"")}</span><span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span></div>:null}{reqNotes[c.id]?<div style={{color:C.text,...noteBox(C.blue,C.surface),padding:"8px 12px",marginBottom:12}}><div style={{marginBottom:3,fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{"Note from "+pubFirst(c)}</div><div style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>{"“"+reqNotes[c.id]+"”"}</div></div>:null}<div style={{display:"flex",gap:12}}><button onClick={()=>acceptReq(c)} style={{...BTN_GO(C),minHeight:44,flex:"1.5 1 0",padding:"8px"}}>✓ Accept friend</button><button onClick={()=>declineReq(c.id)} style={{...BTN_QUIET(C),flex:1}}>Decline</button><button onClick={()=>{setSharedRoute(null);setProfileModal(c);}} style={BTN_GOES(C)}>Profile</button></div></div>;}}</FirstFew>}</div>;})()}{/* Every request waiting on YOU sits above the ones you sent, as LinkedIn splits Received from Sent: group invites and group join requests used to render BELOW "Waiting on others". */}{groupReqsAll.length?(function(){const gsec=function(title: string,sub: string,list: ReadonlyArray<CrewRequestsViewGroupReq>){return list.length?<div>{head(title+" ("+list.length+")",sub)}<FirstFew items={list} first={5} noun="requests">{gcard}</FirstFew></div>:null;};const gcard=function(rq: CrewRequestsViewGroupReq,i: number){const cl=createdGroups.concat(((myGroupsQ||{}).data)||[]).find(function(c){return c.id===rq.groupId;})||/* the groups read is still out, or failed: the heading counts this request, so its card is drawn */{id:rq.groupId,name:rq.groupName||(rq.type==="invite"?"a group":"your group")};if(rq.type==="invite"){/* LOOK BEFORE YOU ANSWER: who asked opens their profile, and Group opens the group; the card used to offer neither. */const from=rq.invitedBy?groupAnyPerson(rq.invitedBy):null;return <div key={i} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8,...newBox(isNew(groupReqAlertId(rq)))}}><div {...(from?clickable(function(){setSharedRoute(null);setProfileModal(from);}):{})} style={{display:"flex",alignItems:"center",gap:12,marginBottom:8,cursor:from?"pointer":"default"}}>{from?<Av src={from.avatar} size={38}/>:null}<div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700}}><NewTag on={isNew(groupReqAlertId(rq))}/>{from?pubFirst(from)+" invited you":"You’re invited"}</div><div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{"to join "+cl.name}</div>{rq.since?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{sentWhen(Date.parse(rq.since))}</div>:null}</div>{gdlabel(cl)?<span style={{fontSize:11,fontWeight:700,color:C.textSub,background:C.surface,borderRadius:8,padding:"2px 8px",flexShrink:0}}>{gdlabel(cl)}</span>:null}</div><div style={{display:"flex",gap:12}}><button onClick={function(){answerGroupInvite(cl,rq.rules);}} style={{...BTN_GO(C),minHeight:44,flex:1}}>✓ Accept</button><button onClick={function(){declineGroupInvite(cl);}} style={{...BTN_QUIET(C),flex:1}}>Decline</button><button onClick={function(){openGroup(cl.id);}} aria-label={"Look at "+cl.name} style={BTN_GOES(C)}>Group</button></div></div>;}return groupJoinReqCard(rq,cl,i,false,isNew(groupReqAlertId(rq)));};return <div style={{marginBottom:16}}>{gsec("Group invites","Groups inviting you to join them.",groupReqsAll.filter(function(r){return r.type==="invite";}))}{gsec("Requests to join your groups","Climbers asking to join a group you moderate.",groupReqsAll.filter(function(r){return r.type!=="invite";}))}</div>;})():null}{/* Event invites sit OUTSIDE the group-requests block: inside it, an event invite with no group request beside it never rendered. Same list as Home's amber alerts (_openEventInvites): an event still ahead you are not going to. */}{_openEventInvites.length?<div style={{marginBottom:16}}>{head("Event invites ("+_openEventInvites.length+")","Group events you have been invited to.")}{<FirstFew items={_openEventInvites} first={5} noun="event invites">{function(row){const inv=_groupPerson(row.invited_by);const ev=row.group_events||{};const gname=(ev.groups&&ev.groups.name)||"a group";return <div key={row.event_id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8,...newBox(isNew("evinv_"+row.event_id))}}><div style={{fontSize:14,fontWeight:700}}><NewTag on={isNew("evinv_"+row.event_id)}/>{(ev.title||"An event")+(ev.event_date?" · "+shortDate(ev.event_date):"")}</div><div {...(inv?clickable(function(){setSharedRoute(null);setProfileModal(inv);}):{})} style={{fontSize:12,color:C.textSub,marginTop:2,cursor:inv?"pointer":"default"}}><span style={inv?{color:C.blue,fontWeight:700}:undefined}>{inv?pubName(inv):"A climber"}</span>{" invited you · "+gname}</div>{row.created_at?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{sentWhen(Date.parse(row.created_at))}</div>:null}<div style={{display:"flex",gap:12,marginTop:8}}><button onClick={function(){const _undo=_rsvpPatch(row.event_id,true);rsvpGroupEvent(row.event_id,uid,true).then(function(){myEventInvitesQ.refetch();if(groupEventsQ.refetch)groupEventsQ.refetch();}).catch(function(e){_undo();showToast(/full/i.test((e&&e.message)||"")?"This event is full.":"Couldn’t RSVP — try again.");});}} style={{...BTN_GO(C),minHeight:44,flex:1}}>✓ Going</button><button onClick={function(){const _undo=patchQueries(["my-event-invites"],function(d: unknown){return Array.isArray(d)?d.filter(function(r){return r.event_id!==row.event_id;}):d;});declineGroupEventInvite(row.event_id,uid).then(function(){myEventInvitesQ.refetch();}).catch(function(){_undo();showToast("Couldn’t decline that invite — try again.");});}} style={{...BTN_QUIET(C),flex:1}}>Decline</button></div></div>;}}</FirstFew>}</div>:null}{/* NOTHING OF A KIND, after everything that does wait (Requests audit 2026-12-25): the two empty boxes stood above a group invite or an event invite and pushed it off the first screen. A read that has not answered is not "none". */}{!crewInvitesUnavailable&&!myCrewInvites.length&&!(uid&&myCrewInvitesQ.isPending)?crewNone:null}{!connectionsUnavailable&&!friendReqIn.length&&!(uid&&myConnQ&&myConnQ.isPending)?friendNone:null}{/* REQUESTS YOU'VE SENT (phase 5). Withdrawing a request used to be reachable only by finding the person
   again and tapping "Requested · undo" on their profile. Same rows as the friend state (direction out,
   pending -- or declined, which stays quiet and reads as sent), so this list and every "Requested" button agree.
   A withdrawal starts 0267's 21-day wait before asking that climber again, and the confirm sheet says so. */}{(function(){const _bl: Record<string, number>={};(blocked||[]).forEach(function(b){_bl[b.id]=1;});const sent=(uid&&myConnQ&&myConnQ.data||[]).filter(function(r){return r.direction==="out"&&(r.status==="pending"||r.status==="declined")&&!_bl[r.otherId]&&!(r.createdAt&&(Date.now()-Date.parse(r.createdAt))>90*86400000);});/* ...and every other request I sent (owner, 2026-10-22: "anything pending related to requests"): crews I asked to join, which only the Crews tab listed, and groups I asked to join, which only Groups › Your groups listed. One section, as LinkedIn's Invitations › Sent is: each row says what it is and has its own Withdraw. */const _cAsks=myCrewAsks();const _gAsks=pendingGroups.map(function(id){return createdGroups.find(function(c){return c.id===id;});}).filter(Boolean) as CrewRequestsViewGroup[];/* A request to an example climber is local state, not a row, and its card already reads "Requested · tap to undo" -- list it too, so this section and every Requested button agree. */const _localOut=friendReqOut.filter(function(id){return !_isUid(id)&&!_bl[id];}).map(_reqClimber).filter(Boolean) as CrewRequestsViewPerson[];const _tot=sent.length+_localOut.length+_cAsks.length+_gAsks.length;if(!_tot)return null;const _wbtn={...BTN_QUIET(C),flexShrink:0};const _pill=<span style={{flexShrink:0,fontSize:11,fontWeight:700,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:20,padding:"2px 8px",whiteSpace:"nowrap"}}>Pending</span>;return <div style={{marginBottom:12}}>{head("Waiting on others ("+_tot+")","Requests you’ve sent that nobody has answered yet. Withdraw any you no longer want; unanswered friend requests expire after 90 days.")}{<FirstFew items={_cAsks} first={4} noun="crew requests">{function(oc){const r=placeOf(oc)||{};const org=oc.org||null;return <div key={"cj_"+oc.id} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}><Av src={org&&org.avatar} size={36}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{r.name||"A crew"}</div><div style={{fontSize:12,color:C.textMuted,overflowWrap:"anywhere"}}>{"You asked to join"+(org?" "+pubFirst(org)+"’s crew":" this crew")}</div></div>{_pill}<button onClick={function(){withdrawJoin(oc.id);}} aria-label={"Withdraw your request to join the crew for "+(r.name||"this climb")} style={_wbtn}>Withdraw</button></div>;}}</FirstFew>}{<FirstFew items={_gAsks} first={4} noun="group requests">{function(cl){return <div key={"gj_"+cl.id} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}>{groupMark(cl,36)}<div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{cl.name}</div><div style={{fontSize:12,color:C.textMuted}}>You asked to join this group</div></div>{_pill}<button onClick={function(){withdrawGroupReq(cl);}} aria-label={"Withdraw your request to join "+cl.name} style={_wbtn}>Withdraw</button></div>;}}</FirstFew>}{<FirstFew items={_localOut} first={4} noun="friend requests">{function(c){return <div key={"fo_"+c.id} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}><div {...clickable(function(){setSharedRoute(null);setProfileModal(c);})} style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0,cursor:"pointer"}}><Av src={c.avatar} size={36}/><div style={{minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{pubName(c)}</div><div style={{fontSize:12,color:C.textMuted}}>Friend request · sent</div></div></div>{_pill}<button onClick={function(){withdrawReq(c);}} aria-label={"Withdraw your friend request to "+pubName(c)} style={_wbtn}>Withdraw</button></div>;}}</FirstFew>}{<FirstFew items={sent} first={4} noun="friend requests">{function(r){const p=r.profile||{};const c={id:r.otherId,name:p.name||"Climber",avatar:p.avatar||"",username:p.username||"",showName:!!p.show_name,disciplines:[],objectiveIds:[],_conn:true};return <div key={r._dbId} style={{display:"flex",alignItems:"center",gap:12,background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}><div {...clickable(function(){setSharedRoute(null);setProfileModal(c);})} style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0,cursor:"pointer"}}><Av src={c.avatar} size={36}/><div style={{minWidth:0}}><div style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{pubName(c)}</div><div style={{fontSize:12,color:C.textMuted}}>{"Friend request · "+(r.createdAt?"sent "+relTime(Date.parse(r.createdAt)):"sent")}</div></div></div>{_pill}<button onClick={function(){withdrawReq(c);}} aria-label={"Withdraw your friend request to "+pubName(c)} style={_wbtn}>Withdraw</button></div>;}}</FirstFew>}</div>;})()}</div>;
}
