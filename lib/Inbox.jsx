import FirstFew from "../src/components/FirstFew.tsx";
import { knotHead } from "./accents.js";
import { FONT_DISPLAY } from "./fonts.js";
import { VIEW_TAB } from "./buttonStyles.js";
import { HOME_GLOW } from "./ScreenHero";
// Moved out of ClimbMatchCore.jsx verbatim so it can load lazily, off the first-paint
// bundle. It is rendered only from App (ClimbMatch.jsx) behind React.lazy + Suspense.
import { tx } from "./tapWords.js";
import { clickable } from "./clickable";
import { searchMatches } from "./search";
import { useProfilesByIds, useMessageSearch, useCrewLastMessages } from "./db";
import { useEffect, useRef, useState } from "react";
import { dayText, C, DLOCALE, FALLBACK_AV, ME, ROUTES, SZ5, crewPlace, crewSize, localYmd, onImgErr, pubFirst, pubName } from "../ClimbMatchCore.jsx";
import { photoThumb } from "./photoThumb";
import { orderInbox, crewStepLine, sharedRouteOf, dmClimbOf, dmClimbLine } from "./inboxOrder.js";
import SwipeRow from "../src/components/SwipeRow.tsx";
import Av from "../src/components/Av.tsx";
import DayTag from "../src/components/DayTag.tsx";
import { SR_ONLY } from "./srOnly.js";
import ActionIcon from "../src/components/ActionIcon.tsx";
import EmptyDrawing from "../src/components/EmptyDrawing.tsx";
import { POP_BACK } from "./popupChrome.js";
import ListPage, { ListPageEmpty } from "../src/components/ListPage.tsx";
import { HEAD_H, MSG_LIST_W, ZOOM } from "./wideLayout.js";
import { dmKey, crewKey, MUTE_CHOICES } from "./conversationState.js";
import { usePaneTop } from "./usePaneTop.js";
import { previewText, PREVIEW_LINE, isMessageRequest } from "./chatPreview.js";

/* `pane` is the desktop website's placement (lib/wideLayout.js): "side" is the LEFT PANE of the
   two-pane Messages page — a MSG_LIST_W column at the page block's left edge, the open conversation
   drawn to its right — and "drop" is the drop-down under the top bar's chat icon, whose header
   opens the two-pane page (onExpand). Absent on a phone: the full-screen view, as before.
   Both are drawn at the website's ZOOM (owner 2026-11-04) like the page beside them; being fixed,
   each zooms ITSELF, so its own top/left/width are written divided by ZOOM. */
const PANE_STYLE={
  side:{zoom:ZOOM,position:"fixed",top:HEAD_H/ZOOM,bottom:0,left:"calc(var(--cm-wide-left) / "+ZOOM+")",width:MSG_LIST_W/ZOOM,background:C.bg,zIndex:35,overflowY:"auto",overscrollBehavior:"contain",borderRight:"1px solid "+C.border,borderLeft:"1px solid "+C.border,boxSizing:"border-box"},
  drop:{zoom:ZOOM,position:"fixed",top:70/ZOOM,right:"calc(var(--cm-shell-right) / "+ZOOM+")",width:400/ZOOM,maxHeight:"calc((100vh - 90px) / "+ZOOM+")",background:C.surface,zIndex:1450,overflowY:"auto",overscrollBehavior:"contain",border:"1px solid "+C.border,borderRadius:12,boxShadow:"0 18px 50px rgba(0,0,0,0.6)",boxSizing:"border-box"},
};
/* MANAGING A CONVERSATION (0422, owner 2026-11-14: "audit what Facebook does — blocking, mute, mark as unread,
   delete … swipe to delete or archive"). As Messenger: swipe RIGHT to archive, LEFT to delete (your copy only;
   it asks first), and a ⋯ beside every thread opens the rest inline under it — Mark as unread / read, Mute
   (1 hour, 8 hours, 24 hours, until you turn it back on), Archive, and on a direct chat Restrict and Block.
   The ⋯ is a sibling of the tappable row, never a button inside a button, and it is what a mouse, a keyboard
   or a screen reader uses: the swipe is touch only. App (ClimbMatch.jsx) does the work in `onAct`; `convo`
   (lib/conversationState.js) answers what each thread's state is. */
const chip={minHeight:44,padding:"0 12px",borderRadius:8,border:"1px solid "+C.border,background:C.card,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"};
function ThreadMenu({d,convo,onAct,unreadish,restricted,onDone}){
  const [muteOpen,setMuteOpen]=useState(false);
  const muted=convo.isMuted(d.key),archived=d.archived;
  const go=function(what,arg){onDone();onAct(what,d,arg);};
  if(muteOpen)return <div role="group" aria-label={"Mute "+d.name} style={{display:"flex",flexWrap:"wrap",gap:8,padding:"8px 0 2px 52px"}}>
    {MUTE_CHOICES.map(function(m){return <button key={m[0]} onClick={function(){go("mute",m[1]);}} style={chip}>{m[0]}</button>;})}
    <button onClick={function(){setMuteOpen(false);}} style={{...chip,color:C.textMuted}}>Cancel</button>
  </div>;
  return <div role="group" aria-label={"Options for "+d.name} style={{display:"flex",flexWrap:"wrap",gap:8,padding:"8px 0 2px 52px"}}>
    <button onClick={function(){go(unreadish?"read":"unread");}} style={chip}>{unreadish?"Mark as read":"Mark as unread"}</button>
    {muted?<button onClick={function(){go("unmute");}} style={chip}>Unmute</button>:<button onClick={function(){setMuteOpen(true);}} aria-expanded={false} style={{...chip,minHeight:44}}>Mute…</button>}
    <button onClick={function(){go(archived?"unarchive":"archive");}} style={chip}>{archived?"Unarchive":"Archive"}</button>
    {d.kind==="dm"&&d.real?<button onClick={function(){go(restricted?"unrestrict":"restrict");}} style={chip}>{restricted?"Unrestrict":"Restrict"}</button>:null}
    {d.kind==="dm"?<button onClick={function(){go("block");}} style={chip}>Block</button>:null}
    <button onClick={function(){go("delete");}} style={{...chip,color:C.red}}>Delete</button>
  </div>;
}
/* No conversation state given (a guard rendering the inbox alone): every thread is plain, and the actions do nothing. */
const NO_CONVO={isArchived:()=>false,isMuted:()=>false,isMarkedUnread:()=>false,isAccepted:()=>false};
export default function Inbox({restrictedIds,dmUnavailable,crewUnavailable,dmLoading,msgs,crews,crewMsgs,connections,onOpenDM,onOpenCrew,onClose,onAct:_onAct,convo:_convo,msgFrom,crewUnread,dmUnread,placeOf,routeById,pane,onExpand,onDismiss,activeCrews,stageOf,memberOf,events,onOpenEvent,uid,hiddenIds,onOpenSearchHit,openKey}){
  /* The drop-down leaves on a click outside it or Esc, as a website's menus do. The chat icon that
     opens it is not "outside": it toggles the drop-down itself. */
  const rootRef=useRef(null);
  useEffect(function(){if(pane!=="drop"||!onDismiss)return undefined;const down=function(e){var t=e.target;if(rootRef.current&&!rootRef.current.contains(t)&&!(t.closest&&t.closest('[aria-label="Messages"]'))&&!(t.closest&&/* a tap inside a page or sheet opened from here (Archived chats, a confirm) is not "outside" */t.closest('[role=dialog]')))onDismiss();};const key=function(e){if(e.key==="Escape")onDismiss();};document.addEventListener("mousedown",down);document.addEventListener("keydown",key);return function(){document.removeEventListener("mousedown",down);document.removeEventListener("keydown",key);};},[pane,onDismiss]);
  const [itab,setItab]=useState("all");usePaneTop(rootRef,itab);const [msgQ,setMsgQ]=useState("");const mqOk=str=>!msgQ.trim()||(str||"").toLowerCase().includes(msgQ.trim().toLowerCase());
  const [menuFor,setMenuFor]=useState(null);const [archOpen,setArchOpen]=useState(false);const [reqOpen,setReqOpen]=useState(false);const [archQ,setArchQ]=useState("");
  const convo=_convo||NO_CONVO,onAct=_onAct||function(){};
  /* SEARCH WHAT WAS WRITTEN (0566, owner 2026-12-02): names filter the list as before; from 2 characters the
     database also searches every message you can read, older history included (search_my_messages). Debounced. */
  const [msgTerm,setMsgTerm]=useState("");useEffect(function(){var t=setTimeout(function(){setMsgTerm(msgQ.trim());},300);return function(){clearTimeout(t);};},[msgQ]);
  const hitsQ=useMessageSearch(uid,msgTerm);
  const hits=((msgTerm.length>=2&&hitsQ.data)||[]).filter(function(h){return !(hiddenIds&&(hiddenIds.has(String(h.sender_id))||(h.kind==="dm"&&hiddenIds.has(String(h.target_id)))));});
  const _hitIds=Array.from(new Set(hits.reduce(function(a,h){a.push(String(h.sender_id));if(h.kind==="dm")a.push(String(h.target_id));return a;},[]).filter(function(id){return id!==String(uid);})));
  const hitPeopleQ=useProfilesByIds(_hitIds);
  const hitPerson=function(id){return ((hitPeopleQ.data||[]).find(function(x){return String(x.id)===String(id);}))||null;};
  /* COMING UP (owner 2026-12-02): a crew still ahead is listed whether or not anyone has written yet -- organising it is what Messages is for. */
  const _activeSet=new Set(activeCrews||[]);const today=localYmd();
  const fD=d=>{return dayText(d,"weekday");};
  const dmIds=Object.keys(msgs||{}).filter(id=>(msgs[id]||[]).length>0);
  const _realDmIds=dmIds.filter(id=>!/^\d+$/.test(id));const dmProfilesQ=useProfilesByIds(_realDmIds);
  /* A THREAD IS DROPPED BELOW UNTIL ITS SENDER'S PROFILE ARRIVES (dmThreads filters on `c`), and the
     profile read starts only once the messages have landed -- a second round trip. In that window the
     messages are loaded, `dmLoading` is false, and the list used to say "No friend chats yet" to a
     climber with a message waiting: check:message-delivery read exactly that on CI when the profile
     read ran past its settle window (runs 43108689522, 43110748702). The names still loading is
     loading, and a failed names read is a failed read, not an empty inbox. */
  const _dmUnnamed=_realDmIds.some(id=>!(dmProfilesQ.data||[]).some(p=>p.id===id));
  const dmNamesLoading=_dmUnnamed&&dmProfilesQ.isLoading;const dmNamesUnavailable=_dmUnnamed&&dmProfilesQ.isError;
  const dmThreads=dmIds.map(id=>{const c=/^\d+$/.test(id)?(+id===0?ME:null):((dmProfilesQ.data||[]).find(p=>p.id===id));const arr=msgs[id]||[];return c?{c:c,last:arr[arr.length-1]}:null;}).filter(Boolean).sort((a,b)=>((b.last&&b.last.ts)||0)-((a.last&&a.last.ts)||0));
  /* A CREW'S LAST MESSAGE, READ FROM THE DATABASE when its chat has not been opened this visit (walk 2026-12-25): without it a past
     crew left this list the moment its chat was read, so the one place to write to people you had climbed with was gone. A message
     loaded on this device wins; one at or before a Delete stays deleted. */
  const crewLastQ=useCrewLastMessages(uid?(crews||[]).map(cr=>cr._dbId):[]);
  const crewLastOf=function(cr){const m=cr._dbId&&crewLastQ.data?crewLastQ.data[cr._dbId]:null;if(!m)return null;const ts=+new Date(m.created_at);if(convo.clearedBefore&&ts<=convo.clearedBefore(crewKey(cr.id)))return null;/* crewMsgs arrives with blocked climbers taken out; this fallback reads the database, so it leaves their words out itself. The thread stays listed, at its time. */if(hiddenIds&&hiddenIds.has(String(m.user_id)))return {from:null,text:"",ts};return {from:m.user_id===uid?"me":m.user_id,text:m.body||"",image:m.image_url||undefined,videoPath:m.video_path||undefined,ts};};
  const crewThreads=(crews||[]).map(cr=>{/* ONE place, a route or an area (0302): the thread is named for either. */const r=(placeOf?placeOf(cr):crewPlace(cr,{}))||{};const arr=(crewMsgs&&crewMsgs[cr.id])||[];const st=stageOf?stageOf(cr):null;return {cr:cr,r:r,last:arr.length?arr[arr.length-1]:crewLastOf(cr),count:arr.length,un:(crewUnread&&crewUnread[cr.id])||0,active:_activeSet.has(cr),st:st,date:(st&&st.agreed)||null};}).filter(t=>t.count||t.last||t.un||(t.active&&!(t.date&&t.date<today))).sort((a,b)=>(b.un-a.un)||(((b.last&&b.last.ts)||0)-((a.last&&a.last.ts)||0)));
  /* What onAct needs to know about a thread: which one (key), whose (name, c / dbId) and its newest message's
     time — Delete hides up to exactly that message, Archive lasts until a newer one. */
  /* COMING UP: a crew still ahead -- not past its day, not filed away (activeCrews). */
  const isSoon=t=>!!t.active&&!(t.date&&t.date<today);
  const soonCrews=crewThreads.filter(isSoon).map(t=>({cr:t.cr,name:t.r.name||"Crew",agreed:t.date})).sort((a,b)=>a.agreed&&b.agreed?(a.agreed<b.agreed?-1:1):a.agreed?-1:b.agreed?1:0);
  const dmDesc=t=>{const key=dmKey(t.c.id),lastTs=(t.last&&t.last.ts)||0;return {kind:"dm",key:key,id:t.c.id,c:t.c,real:!/^\d+$/.test(String(t.c.id)),name:pubName(t.c),lastTs:lastTs,archived:convo.isArchived(key,lastTs)};};
  const crewDesc=t=>{const key=crewKey(t.cr.id),lastTs=(t.last&&t.last.ts)||0;return {kind:"crew",key:key,id:t.cr.id,dbId:t.cr._dbId,name:(t.r.name||"Crew")+" crew",lastTs:lastTs,archived:convo.isArchived(key,lastTs)};};
  const dmLive=dmThreads.filter(t=>!dmDesc(t).archived),dmArch=dmThreads.filter(t=>dmDesc(t).archived&&!(restrictedIds&&restrictedIds.has(String(t.c.id))));
  const crewLive=crewThreads.filter(t=>!crewDesc(t).archived),crewArch=crewThreads.filter(t=>crewDesc(t).archived);
  /* WHO IS A FRIEND, A CREWMATE, A REQUEST. */
  const isFr=t=>(connections||[]).some(c=>c.id===t.c.id);const crewMateIds=new Set();(crews||[]).forEach(c=>(c.members||[]).forEach(m=>{if(m&&m.status==="confirmed"&&m.climberId!=null)crewMateIds.add(String(m.climberId));}));const isCrewMate=t=>crewMateIds.has(String(t.c.id));/* RESTRICTED (0270): always in Message requests, in every filter -- reachable, never in the main list, never badged. */const isRes=t=>!!(restrictedIds&&restrictedIds.has(String(t.c.id)));/* A MESSAGE REQUEST (0546) is a chat from someone who is not your friend or crewmate, until you ACCEPT it or reply -- no friend request needed, as Messenger. An accepted chat is yours in every filter. */const iReplied=t=>(msgs[t.c.id]||[]).some(m=>m&&m.from==="me");const isReq=t=>isMessageRequest({msgFrom:msgFrom,isFriend:isFr(t),isCrewMate:isCrewMate(t),accepted:convo.isAccepted(dmKey(t.c.id)),iReplied:iReplied(t)});const isMine=t=>isFr(t)||isCrewMate(t)||convo.isAccepted(dmKey(t.c.id))||iReplied(t);const reqT=(msgFrom==="requests"?dmThreads.filter(t=>isReq(t)&&!isRes(t)):[]).concat(dmThreads.filter(isRes));
  /* The Archived chats page closes with its last row: left set, the next Archive reopened it by itself (2026-11-23). */
  const _archN=(itab==="crews"?0:dmArch.length)+(itab==="direct"?0:crewArch.length);useEffect(function(){if(!_archN)setArchOpen(false);},[_archN,itab]);
  /* ...and the Message requests page with its last request. */
  const _reqN=reqT.length;useEffect(function(){if(!_reqN)setReqOpen(false);},[_reqN]);

  const friendsNoDM=(connections||[]).filter(f=>dmIds.indexOf(String(f.id))<0);
  const lastTxt=previewText;
  const row={padding:"12px 0",marginBottom:0,borderBottom:"1px solid "+C.borderLight};
  const rowTop={display:"flex",alignItems:"center",gap:12};
  const lbl={fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2,marginBottom:4};
  const prev={fontSize:13,color:C.textSub,fontWeight:400,letterSpacing:0.1,marginTop:1,...PREVIEW_LINE};
  const hint=<div style={{fontSize:12,color:C.textMuted,margin:"0 2px 8px"}}>{tx("Swipe right to archive · swipe left to delete · or tap ⋯")}</div>;
  /* One thread row, a direct chat or a crew's. `body` is what the row shows; `nu` its unread count. A MUTED
     thread keeps its count but draws it grey with a struck bell, and it leaves every badge; MARKED UNREAD draws
     a dot and counts once, until the thread is opened. */
  const Thread=function(d,nu,open,body,restricted){
    const muted=convo.isMuted(d.key),marked=convo.isMarkedUnread(d.key),unreadish=nu>0||marked;
    /* No `hover` on the SwipeRow: its Archive / Delete column kept ~156px beside every row on the website, which left a
       name one letter wide (owner 2026-12-24, "you can't see what is what"). The row's own ⋯ does both. */
    const here=openKey!=null&&d.key===openKey;/* the chat open beside the list on the website: outlined, not filled, since its climb line is blue text */
    return <SwipeRow key={d.key} onDelete={()=>onAct("delete",d)} onArchive={d.archived?undefined:()=>onAct("archive",d)}><div aria-current={here?"true":undefined} style={here?{...row,border:"1px solid "+C.blue,boxShadow:"inset 0 0 0 1px "+C.blue}:row}><div style={rowTop}>
      <div {...clickable(function(){/* a chat opened from the Archived chats page lands under it otherwise */setArchOpen(false);open();})} style={SZ5}>{body(unreadish)}</div>
      {muted?<span role="img" aria-label="Muted" style={{display:"inline-flex",flexShrink:0}}><ActionIcon name="bell-off" size={14} color={C.textMuted}/></span>:null}
      {nu>0?<span aria-label={nu+" unread"} style={{flexShrink:0,minWidth:18,height:18,borderRadius:9,background:muted?C.border:C.actionSolid,color:muted?C.textSub:C.onSolid,fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 4px"}}>{nu}</span>:marked?<span role="img" aria-label="Marked unread" style={{flexShrink:0,width:10,height:10,borderRadius:5,background:muted?C.textMuted:C.actionSolid}}/>:null}
      <button onClick={()=>setMenuFor(m=>m===d.key?null:d.key)} aria-label={"Options for "+d.name} aria-expanded={menuFor===d.key} style={{minHeight:44,flexShrink:0,alignSelf:"stretch",minWidth:36,background:"none",border:"none",color:C.textMuted,fontSize:18,fontWeight:700,cursor:"pointer",padding:"0 8px"}}>⋯</button>
    </div>{menuFor===d.key?<ThreadMenu d={d} convo={convo} onAct={onAct} unreadish={unreadish} restricted={restricted} onDone={()=>setMenuFor(null)}/>:null}</div></SwipeRow>;
  };
  const dmRow=function(t){var d=dmDesc(t);var nu=(dmUnread||{})[t.c.id]||0;return Thread(d,nu,()=>onOpenDM(t.c),function(bold){return <><Av src={t.c.avatar} size={42} online={t.c.online}/><div style={{flex:1,minWidth:0}}><div style={{display:"flex",alignItems:"center",gap:4,minWidth:0}}><span style={{fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{pubName(t.c)}</span></div>{(()=>{/* ONE climb per direct chat (owner 2026-12-02): an upcoming crew you are both on, else the last climb shared here, else an objective you share (lib/inboxOrder.js). */var sh=(t.c.objectiveIds||[]).filter(function(id){return (ME.objectiveIds||[]).indexOf(id)>=0;});var sr=sh.length?((routeById&&routeById(sh[0]))||ROUTES.find(function(r){return r.id===sh[0];})||null):null;var line=dmClimbLine(dmClimbOf(t.c.id,soonCrews,sharedRouteOf(msgs[t.c.id],routeById),sr),fD);return line?<div style={{fontSize:11,color:C.blue,fontWeight:600,marginTop:1,...PREVIEW_LINE}}>{"↳ "+line}</div>:null;})()}<div style={bold?Object.assign({},prev,{color:C.text,fontWeight:600}):prev}>{lastTxt(t.last)||tx("Tap to open")}</div></div></>;},!!(restrictedIds&&restrictedIds.has(String(t.c.id))));};
  /* A CREW ROW (owner 2026-12-02): who (their faces), the climb and its DAY, the last message, and -- for a crew still
     ahead -- the crew card's current step, amber when it waits on you. The unread count sits at the right, as on a
     direct row. A crew whose day has gone shows no step: the row cannot know what is left of Log and Vouch.
     A CREW STILL AHEAD leads with its DAY TAG (DayTag, design board 2026-12-16), not the faces: the stage's `agreed`
     day -- the one the crew card prints as "Locked in" -- or a dashed "PICK ? A DAY". The tag is hidden from a
     screen reader, so the day is said in words after the name instead. A past crew keeps its faces and its date. */
  const crewFaces=function(cr){var ids=[];((cr&&cr.members)||[]).forEach(function(m){if(m&&m.status==="confirmed"&&m.climberId!==0&&ids.indexOf(m.climberId)<0)ids.push(m.climberId);});var ps=ids.map(function(id){return memberOf?memberOf(id):null;}).filter(function(p){return p&&p.avatar;}).slice(0,3);
    if(!ps.length)return <div style={{width:42,height:42,borderRadius:8,background:C.card,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><ActionIcon name="crews" size={20} color={C.blue}/></div>;
    var sz=ps.length===1?42:28;return <div aria-hidden="true" style={{position:"relative",width:42,height:42,flexShrink:0}}>{ps.map(function(p,i){return <img key={p.id} decoding="async" alt="" src={photoThumb(p.avatar,sz)} onError={onImgErr(FALLBACK_AV)} style={{position:"absolute",width:sz,height:sz,borderRadius:"50%",objectFit:"cover",border:"2px solid "+C.card,boxSizing:"border-box",left:ps.length===1?0:[0,14,7][i],top:ps.length===1?0:[0,0,14][i]}}/>;})}</div>;};
  const crewRow=function(t){var d=crewDesc(t);var ahead=isSoon(t);var step=ahead?crewStepLine(t.st):null;return Thread(d,t.un,()=>onOpenCrew(t.cr),function(bold){return <>{ahead?<DayTag date={t.date}/>:crewFaces(t.cr)}<div style={{flex:1,minWidth:0}}><div style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}><span style={{fontSize:14,fontWeight:700,...PREVIEW_LINE,flexShrink:1,minWidth:0}}>{t.r.name||"Crew"}</span>{ahead?<span style={SR_ONLY}>{", "+(t.date?fD(t.date):"Picking a day")}</span>:<span style={{fontSize:12,fontWeight:700,whiteSpace:"nowrap",flexShrink:0,color:t.date?C.textSub:C.textMuted}}>{t.date?fD(t.date):""}</span>}</div><div style={bold?Object.assign({},prev,{color:C.text,fontWeight:600}):prev}>{lastTxt(t.last)||(t.un?(t.un+" new message"+(t.un===1?"":"s")):(crewSize(t.cr)+" climber"+(crewSize(t.cr)===1?"":"s")+tx(" · tap to open")))}</div>{step?<div style={{fontSize:12,fontWeight:700,marginTop:2,color:step.mine?C.amber:C.textMuted,...PREVIEW_LINE}}>{step.text}</div>:null}</div></>;});};
  /* ONE MESSAGE SEARCH RESULT: the chat it is in, who wrote it and when, and the words around the match (the match
     in bold). It opens the chat AT that message (App's onOpenSearchHit). A crew you have since left is listed, not opened. */
  const snippet=function(body,term){var b=String(body||"").replace(/\s+/g," ");var i=b.toLowerCase().indexOf(term.toLowerCase());if(i<0)return b.slice(0,90);var a=Math.max(0,i-30),z=Math.min(b.length,i+term.length+60);return <>{a>0?"…":""}{b.slice(a,i)}<b style={{color:C.text}}>{b.slice(i,i+term.length)}</b>{b.slice(i+term.length,z)}{z<b.length?"…":""}</>;};
  const hitRow=function(h){var cr=h.kind==="crew"?(crews||[]).find(function(c){return String(c._dbId)===String(h.target_id);})||null:null;var other=h.kind==="dm"?hitPerson(h.target_id):null;var name=h.kind==="dm"?(other?pubName(other):"A climber"):(cr?(((placeOf?placeOf(cr):crewPlace(cr,{}))||{}).name||"Crew")+" crew":"A crew you left");var who=String(h.sender_id)===String(uid)?"You":(function(){var p=hitPerson(h.sender_id);return p?pubFirst(p):"Someone";})();var when=(function(){try{return new Date(h.created_at).toLocaleDateString(DLOCALE,{month:"short",day:"numeric",year:"numeric"});}catch(e){return "";}})();var target=h.kind==="dm"?other:cr;var inner=<><div style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}><span style={{fontSize:14,fontWeight:700,...PREVIEW_LINE,flexShrink:1,minWidth:0}}>{name}</span><span style={{fontSize:12,color:C.textMuted,whiteSpace:"nowrap",flexShrink:0}}>{when}</span></div><div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginTop:2,overflowWrap:"anywhere"}}><span style={{fontWeight:700}}>{who+": "}</span>{snippet(h.body,msgTerm)}</div></>;
    return target&&onOpenSearchHit?<button key={h.message_id} type="button" onClick={function(){onOpenSearchHit(h,target);}} style={{...row,display:"block",width:"100%",textAlign:"left",color:C.text,cursor:"pointer",padding:"12px 0",background:"none",border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight}}>{inner}</button>:<div key={h.message_id} style={{...row,color:C.text}}>{inner}</div>;};
  /* A GROUP EVENT YOU ARE GOING TO is Coming up as well (owner 2026-12-02): a day and the people going. It opens the event.
     Its day is a DAY TAG, as a crew's (2026-12-16); the button's name says the day in words. */
  const eventRow=function(ev){return <button key={"ev"+ev.groupId+"_"+ev.id} type="button" onClick={()=>onOpenEvent&&onOpenEvent(ev.groupId,ev.id)} style={{...row,display:"flex",alignItems:"center",gap:12,width:"100%",textAlign:"left",color:C.text,cursor:"pointer",background:"none",border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight}}><DayTag date={ev.date}/><div style={{flex:1,minWidth:0}}><div style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}><span style={{fontSize:14,fontWeight:700,...PREVIEW_LINE,flexShrink:1,minWidth:0}}>{ev.title}</span><span style={SR_ONLY}>{", "+fD(ev.date)}</span></div><div style={prev}>{(ev.groupName||"Group event")+" · you’re going"}</div></div><span aria-hidden="true" style={{color:C.textMuted,fontSize:16,paddingRight:4}}>›</span></button>;};
  /* One MESSAGE REQUEST (0546): who, and one clean line of what they sent; then Accept or Decline. Accept moves the
     chat to your chats with no friend request; Decline deletes your copy (it asks first). A RESTRICTED climber's
     chat (0270) offers Unrestrict instead of Accept, since restricting is what keeps it here. */
  const reqRow=function(t){var d=dmDesc(t);var res=isRes(t);var b={minHeight:44,padding:"0 16px",borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"};return <div key={d.key} style={{...row,padding:"12px 12px",marginBottom:8}}>
    <div {...clickable(()=>{setReqOpen(false);onOpenDM(t.c);})} style={SZ5}><Av src={t.c.avatar} size={42} online={t.c.online}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,...PREVIEW_LINE}}>{pubName(t.c)}</div><div style={prev}>{lastTxt(t.last)||"Wants to message you"}</div></div></div>
    <div style={{display:"flex",gap:8,marginTop:8,paddingLeft:52}}>{res?<button onClick={()=>onAct("unrestrict",d)} style={{...b,border:"none",background:C.actionSolid,color:C.onSolid}}>Unrestrict</button>:<button onClick={()=>onAct("accept",d)} style={{...b,border:"none",background:C.actionSolid,color:C.onSolid}}>Accept</button>}<button onClick={()=>onAct("decline",d)} style={{...b,border:"1px solid "+C.border,background:"transparent",color:C.text}}>Decline</button></div>
  </div>;};
  /* Archived chats sit under their own heading, closed until asked for, as Messenger keeps them out of the
     list without deleting anything. A new message brings a thread back by itself. Since 2026-11-19 (owner) the heading is a button and the
     archived threads are a page with a search box: it was a dropdown at the foot of the tab. */
  const archBlock=function(list,render,nameOf){if(!list.length)return null;const ql=archQ.trim().toLowerCase();const rows=list.filter(function(t){return !ql||String(nameOf(t)||"").toLowerCase().includes(ql);});return <div style={{marginTop:16}}><button type="button" aria-haspopup="dialog" onClick={()=>setArchOpen(true)} style={{display:"inline-flex",alignItems:"center",minHeight:44,background:"none",border:"none",padding:"0 2px",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer"}}>{"Archived chats ("+list.length+") →"}</button>{archOpen?<ListPage zIndex={1150} title={"Archived chats ("+list.length+")"} onClose={()=>setArchOpen(false)} search={{value:archQ,onChange:setArchQ,label:"Search archived chats",placeholder:"Search archived chats by name"}}>{rows.map(render)}{!rows.length?<ListPageEmpty>{"No archived chats match “"+archQ.trim()+"”."}</ListPageEmpty>:null}</ListPage>:null}</div>;};
  return (<div ref={rootRef} style={pane?PANE_STYLE[pane]:{position:"fixed",inset:0,background:C.bg,zIndex:1100,overflowY:"auto",overscrollBehavior:"contain",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}}>
    <div style={{position:"sticky",top:0,background:C.surface,borderBottom:"1px solid "+C.border,padding:"calc(12px + env(safe-area-inset-top)) 16px 12px",display:"flex",alignItems:"center",gap:12,zIndex:2}}>
      {pane==="drop"?null:<button title="Back" aria-label="Back" onClick={onClose} style={POP_BACK}>{"←"}</button>}
      <div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,color:C.text,flex:pane==="drop"?1:undefined,...knotHead(C.brand)}}>Messages</div>
      {pane==="drop"&&onExpand?<button onClick={onExpand} style={{background:"none",border:"none",padding:"4px 2px",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer"}}>Open messages</button>:null}
    </div>
    <div style={{maxWidth:560,margin:"0 auto",padding:"16px 16px 40px",color:C.text}}>
      {/* ONE LIST (owner 2026-12-02): Coming up -- crews still ahead and events you are going to, soonest first -- then every other chat, newest first. The chips narrow it; they replaced the Friends / Crews tabs. */}
      {/* THE SWITCH IS WORDS, ON HOME'S BAND (2026-12-26, the more-branding pass carried to Messages): All · Crews · Direct are orange-underlined words (VIEW_TAB), as on every main page, not three boxes; on a phone the contour lines sit behind them. The website's panes draw the words without the band. */}
      <div style={pane?undefined:{background:HOME_GLOW,margin:"-16px -16px 12px",padding:"8px 16px 0"}}><div role="group" aria-label="Show" style={{display:"flex",gap:24,marginBottom:pane?12:0}}>{[["all","All"],["crews","Crews"],["direct","Direct"]].map(z=><button key={z[0]} onClick={()=>{setItab(z[0]);setMenuFor(null);}} aria-pressed={itab===z[0]} style={VIEW_TAB(C,itab===z[0])}>{z[1]}</button>)}</div></div>
      {(dmThreads.length||crewThreads.length)?<div style={{display:"flex",alignItems:"center",gap:8,background:C.card,border:"1px solid "+C.border,borderRadius:8,padding:"0 12px",marginBottom:12}}><span style={{display:"inline-flex",color:C.textMuted}}><ActionIcon name="search" size={13} color={C.textMuted}/></span><input aria-label="Search messages" value={msgQ} onChange={e=>setMsgQ(e.target.value)} placeholder="Search messages…" style={{flex:1,padding:"9px 0",border:"none",background:"transparent",color:C.text,fontSize:14,outline:"none"}}/></div>:null}
      {(()=>{
        const showDm=itab!=="crews",showCrew=itab!=="direct";
        const dmShown=t=>mqOk(pubName(t.c)+" @"+(t.c.username||""));const crewShown=t=>(!msgQ.trim()||searchMatches(msgQ,t.r.name));
        const mainDm=showDm?(msgFrom==="everyone"?dmLive:msgFrom==="requests"?dmLive.filter(t=>!isReq(t)):dmLive.filter(isMine)).filter(t=>!isRes(t)).filter(dmShown):[];
        const crewL=showCrew?crewLive.filter(crewShown):[];
        const evL=(itab==="all"?(events||[]).filter(ev=>ev&&ev.date&&ev.date>=today&&mqOk(ev.title)):[]);
        const lastTs=t=>(t.last&&t.last.ts)||0;
        const {soon,rest}=orderInbox([].concat(crewL.map(t=>({kind:"crew",t:t,date:t.active?t.date:null,past:!t.active,ts:lastTs(t)})),mainDm.map(t=>({kind:"dm",t:t,date:null,ts:lastTs(t)})),evL.map(ev=>({kind:"event",ev:ev,date:ev.date,ts:0}))),today);
        const draw=x=>x.kind==="dm"?dmRow(x.t):x.kind==="crew"?crewRow(x.t):eventRow(x.ev);
        const archL=[].concat(showDm?dmArch.filter(dmShown).map(t=>({kind:"dm",t:t})):[],showCrew?crewArch.filter(crewShown).map(t=>({kind:"crew",t:t})):[]).sort((a,b)=>lastTs(b.t)-lastTs(a.t));
        const reqShown=showDm&&reqT.length;const startShown=showDm&&friendsNoDM.length&&!msgQ.trim();
        const dmBad=showDm&&(dmUnavailable||dmNamesUnavailable),dmWait=((showDm&&(dmLoading||dmNamesLoading))||(showCrew&&crewLastQ.isLoading))&&!dmBad;/* a failed read of the crews' last messages is not "No chats yet" either */const crewLastUnavailable=showCrew&&crewLastQ.isError;
        return <div>
          {reqShown?<button type="button" aria-haspopup="dialog" onClick={()=>setReqOpen(true)} aria-label={"Message requests, "+reqT.length} style={{display:"flex",alignItems:"center",gap:12,width:"100%",minHeight:52,marginBottom:12,padding:"8px 12px",background:C.card,border:"1px solid "+C.border,borderRadius:8,color:C.text,cursor:"pointer",textAlign:"left"}}><ActionIcon name="chat" size={20} color={C.blue}/><span style={{flex:1,fontSize:14,fontWeight:700}}>Message requests</span><span style={{minWidth:20,height:20,borderRadius:10,background:C.actionSolid,color:C.onSolid,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 8px"}}>{reqT.length}</span><span aria-hidden="true" style={{color:C.textMuted,fontSize:16}}>›</span></button>:null}
          {reqOpen&&reqT.length?<ListPage zIndex={1150} title={"Message requests ("+reqT.length+")"} onClose={()=>setReqOpen(false)} intro={<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginBottom:12}}>{"From climbers you aren’t friends with. Open one to read it, then accept it into your chats or decline it. Settings › Privacy & safety chooses who lands here."}</div>}>{reqT.map(reqRow)}</ListPage>:null}
          {showCrew&&(crewUnavailable||crewLastUnavailable)?<div style={{fontSize:13,color:C.textMuted,lineHeight:1.6,padding:"8px 0 12px"}}>Couldn’t check your crew chats for new messages — the counts here may be behind until the connection returns.</div>:null}
          {(soon.length||rest.length)?hint:null}
          {soon.length&&!msgQ.trim()?<section aria-label="Coming up" style={{marginBottom:16}}><div style={lbl}>Coming up</div><div className="cm-stagger" style={{display:"flex",flexDirection:"column"}}>{<FirstFew items={soon} first={4} noun="upcoming chats">{draw}</FirstFew>}</div></section>:null}
          {(msgQ.trim()?soon.length+rest.length:rest.length)?<section aria-label="Chats">{(soon.length||msgQ.trim())?<div style={lbl}>Chats</div>:null}<div className="cm-stagger" style={{display:"flex",flexDirection:"column"}}>{(msgQ.trim()?soon.concat(rest):rest).map(draw)}</div></section>:null}
          {startShown?<div style={{marginTop:(soon.length||rest.length)?16:0}}><div style={lbl}>Start a chat</div><div style={{display:"flex",gap:12,flexWrap:"wrap"}}>{<FirstFew items={friendsNoDM} first={8} noun="friends">{f=><button key={f.id} onClick={()=>onOpenDM(f)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,background:"transparent",border:"none",cursor:"pointer",width:64}}><Av src={f.avatar} size={46} online={f.online}/><span style={{fontSize:12,color:C.textSub,maxWidth:64,overflowWrap:"anywhere"}}>{pubFirst(f)}</span></button>}</FirstFew>}</div></div>:null}
          {(!soon.length&&!rest.length&&!reqShown&&!startShown&&!(msgTerm.length>=2&&uid))?<div style={{textAlign:"center",padding:archL.length?"28px 20px 8px":"48px 20px",color:C.textMuted}}>{/* A search with no result draws the cairn (EmptyDrawing); a failed or loading read keeps the chat mark. */!dmBad&&!dmWait&&msgQ.trim()?<EmptyDrawing kind="cairn" style={{marginBottom:12}}/>:<div style={{display:"flex",justifyContent:"center",marginBottom:12}}><ActionIcon name="chat" size={34} color={C.textMuted}/></div>}<div style={{fontSize:12,color:C.textMuted,fontWeight:600,marginBottom:4}}>{dmBad?"Couldn't load your chats":dmWait?"Loading your chats…":msgQ.trim()?"No chats match “"+msgQ.trim()+"”":archL.length?"Every chat is archived":itab==="crews"?"No crew chats yet":itab==="direct"?"No direct chats yet":"No chats yet"}</div>{dmWait||msgQ.trim()?null:<div style={{fontSize:13,lineHeight:1.6}}>{dmBad?"Your conversations are still here — this list just couldn't be loaded. Try again in a moment.":archL.length?"They come back here when someone writes. Open Archived chats to read them now.":itab==="crews"?"Start a crew on a climb and the conversation shows up here.":"Message a partner from their profile, or start a crew on a climb, and your chats will live here."}</div>}</div>:null}
          {msgTerm.length>=2&&uid?<section aria-label="Messages" style={{marginTop:16}}><div style={lbl}>Messages</div>{hitsQ.isError?<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5}}>Couldn’t search your messages just now. Try again in a moment.</div>:hitsQ.isLoading?<div style={{fontSize:13,color:C.textMuted}}>Searching your messages…</div>:!hits.length?<div style={{fontSize:13,color:C.textMuted}}>{"No messages contain “"+msgTerm+"”."}</div>:<div style={{display:"flex",flexDirection:"column",gap:8}}>{hits.map(hitRow)}</div>}</section>:null}
          {archBlock(archL,x=>x.kind==="dm"?dmRow(x.t):crewRow(x.t),x=>x.kind==="dm"?pubName(x.t.c):((x.t.r&&x.t.r.name)||"Crew"))}
        </div>;
      })()}
    </div>
  </div>);
}
