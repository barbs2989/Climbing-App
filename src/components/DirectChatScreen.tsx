import { FONT_DISPLAY } from "../../lib/fonts.js";
import { POP_BACK, POP_CLOSE } from "../../lib/popupChrome.js";
import { clickable } from "../../lib/clickable";
import Av from "./Av.tsx";
import { pubName, C, DLOCALE } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";
import MessageRow from "./MessageRow.tsx";
import TypingIndicator from "./TypingIndicator.tsx";
import ChatComposer, { type ChatSendOpts } from "./ChatComposer.tsx";
import { useFocusMessage } from "../../lib/useFocusMessage.js";

function fmtDay(d: string): string {
  try { return new Date(d + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" }); } catch (_e) { return d; }
}
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { ChatMessage, ReactKey } from "./MessageRow.tsx";

interface DirectChatScreenPerson {
  id: string | number;
  name: string;
  username?: string | null;
  showName?: boolean | null;
  avatar?: string | null;
  online?: boolean;
  objectiveIds?: ReadonlyArray<string> | null;
}
interface DirectChatScreenRoute { id: string | number; name: string }
/** What dmClimbOf returns: an upcoming crew you are both on, a climb shared in the chat, or a shared objective. */
interface DirectChatClimb {
  kind: "crew" | "shared" | "both";
  name: string;
  crew?: { id: string | number } | null;
  route?: DirectChatScreenRoute | null;
  routeId?: string | number | null;
  agreed?: string | null;
}
interface DirectChatScreenCrew { id: string | number; routeId?: string | number | null }
/** The popups (a profile, a resume, the friends list...) to reopen when Back returns from a chat opened over them: a pageTrail snapshot. */
interface DirectChatScreenOverlay { open: ReadonlyArray<{ name: string; value: unknown }>; stack: ReadonlyArray<unknown> }

export interface DirectChatScreenProps {
  /** A Messages search result opened this chat at one message (its database id): scrolled to and outlined. */
  focusMsgId: string | null;
  /** The ONE climb this chat is about (lib/inboxOrder.js dmClimbOf, the rule its Messages row uses); null: no card. */
  climb: DirectChatClimb | null;
  /** Opens a climb by id, as a shared link does (a climb shared in a chat may not be loaded). */
  openClimbId: (id: string | number) => void;
  activeCrews: ReadonlyArray<DirectChatScreenCrew>;
  /** Climber ids whose reply is being typed right now. */
  aiTyping: Record<string, boolean | undefined>;
  chatEndRef: MutableRefObject<HTMLDivElement | null>;
  chatFromInbox: boolean;
  chatWith: DirectChatScreenPerson;
  /** Per-climber: false once the oldest stored message is loaded. */
  dmMore: Record<string, boolean | undefined>;
  formCrew: (routeId: string | number, partners: unknown[]) => void;
  loadMoreDMs: () => void;
  msgBack: string;
  msgBackOverlay: DirectChatScreenOverlay | null;
  msgPaging: boolean;
  msgs: Record<string, ChatMessage[] | undefined>;
  notifyDmTyping: () => void;
  openRoute: (route: DirectChatScreenRoute) => void;
  reactAt: ReactKey | null;
  reactTimer: MutableRefObject<ReturnType<typeof setTimeout> | undefined>;
  sendMsg: (climberId: string | number, text: string, opts?: ChatSendOpts) => void;
  setChatFromInbox: Dispatch<SetStateAction<boolean>>;
  setChatWith: (c: null) => void;
  setInboxOpen: (open: boolean) => void;
  setMsgBackOverlay: (o: null) => void;
  setMsgs: Dispatch<SetStateAction<Record<string, ChatMessage[] | undefined>>>;
  openCrewCard: (id: string | number) => void;
  /** Opens a climber's profile (the header names them). */
  openProfile: (p: DirectChatScreenPerson) => void;
  /** Reopens the popups the chat was opened from (lib/pageTrail.js). */
  reopenPages: (p: DirectChatScreenOverlay | null) => void;
  setReactAt: (key: ReactKey | null) => void;
  setSoHidden: Dispatch<SetStateAction<Record<string, boolean | undefined>>>;
  setTab: (tab: string) => void;
  soHidden: Record<string, boolean | undefined>;
  uid: string | null;
  /** Set while this chat is a MESSAGE REQUEST (0546): the climber is not a friend or crewmate, and you have not
   *  accepted it or replied. Accept moves it to your chats with no friend request; replying accepts it too. */
  request?: { onAccept: () => void; onDecline: () => void; onBlock: () => void } | null;
}

/* tab==="crew"&&chatWith? — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function DirectChatScreen({focusMsgId,climb,openClimbId,activeCrews,aiTyping,chatEndRef,chatFromInbox,chatWith,dmMore,formCrew,loadMoreDMs,msgBack,msgBackOverlay,msgPaging,msgs,notifyDmTyping,openRoute,reactAt,reactTimer,sendMsg,setChatFromInbox,setChatWith,setInboxOpen,setMsgBackOverlay,setMsgs,openCrewCard,openProfile,reopenPages,setReactAt,setSoHidden,setTab,soHidden,uid,request}: DirectChatScreenProps){
  useFocusMessage(focusMsgId,(msgs[chatWith.id]||[]).length,dmMore[chatWith.id],msgPaging,loadMoreDMs);
  return <div style={{display:"flex",flexDirection:"column",height:"100%",padding:"16px 16px max(14px, env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,flexShrink:0}}><button title="Back" onClick={()=>{setChatWith(null);if(chatFromInbox){setInboxOpen(true);}else{setTab(msgBack);reopenPages(msgBackOverlay);}setMsgBackOverlay(null);setChatFromInbox(false);}} aria-label="Back" style={POP_BACK}>{"←"}</button><div {...clickable(()=>openProfile(chatWith))} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",flex:1,minWidth:0}}><Av src={chatWith.avatar} size={34} online={chatWith.online}/><div style={{minWidth:0}}><div style={{fontWeight:600,fontSize:15}}>{pubName(chatWith)}</div><div style={{display:"flex",alignItems:"center",gap:8,marginTop:2}}>{chatWith.online?<span style={{fontSize:11,color:C.green,fontWeight:600}}>● Active now</span>:<span style={{fontSize:11,color:C.textMuted}}>Active recently</span>}</div></div></div></div>{(()=>{/* THE CHAT'S CLIMB (owner 2026-12-02): the same one climb its Messages row names. A crew you are both on opens; otherwise the climb can start a crew with this climber already invited. Dismissable, as before. */if(!climb||soHidden[chatWith.id])return null;const rid=climb.routeId!=null?climb.routeId:null;const ec=climb.kind==="crew"&&climb.crew?climb.crew:(rid!=null?activeCrews.find(function(c){return c.routeId!=null&&String(c.routeId)===String(rid);}):null)||null;const head=climb.kind==="crew"?("Your crew · "+(climb.agreed?fmtDay(climb.agreed):"picking a day")):climb.kind==="shared"?"Shared in this chat":"You both want";const first=pubName(chatWith).split(" ")[0];const btn={flex:1,minHeight:44,padding:"0 8px",borderRadius:8,fontSize:12.5,fontWeight:700,cursor:"pointer"};return <div style={{background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 54px 12px 12px",minHeight:52,boxSizing:"border-box",marginBottom:8,flexShrink:0,position:"relative"}}><button onClick={()=>setSoHidden(function(h){const n=Object.assign({},h);n[chatWith.id]=true;return n;})} aria-label="Dismiss this climb" style={Object.assign({},POP_CLOSE,{position:"absolute",top:4,right:4})}>✕</button><div style={{fontFamily:FONT_DISPLAY,fontSize:16,lineHeight:1.15,color:C.text,fontWeight:600,textTransform:"uppercase",letterSpacing:0.7,marginBottom:4,paddingRight:18}}>{head}</div><div style={{fontSize:13.5,fontWeight:700,color:C.text,marginBottom:8,overflowWrap:"anywhere"}}>{climb.name}</div><div style={{display:"flex",gap:8}}>{rid!=null?<button onClick={()=>{if(climb.route)openRoute(climb.route);else openClimbId(rid);}} style={{...btn,border:"1px solid "+C.border,background:C.card,color:C.text}}>View climb</button>:null}{ec?<button onClick={()=>{openCrewCard(ec.id);}} style={{...btn,border:"1px solid "+C.blueDim,background:C.blueBg,color:C.onSolid}}>Open crew ›</button>:rid!=null?<button onClick={()=>{formCrew(rid,[chatWith]);}} style={{...btn,border:"1px solid "+C.blueDim,background:C.blueBg,color:C.onSolid}}>{"Start a crew with "+first}</button>:null}</div></div>;})()}
        <div style={{flex:1,minHeight:0,overflowY:"auto",overscrollBehavior:"contain",display:"flex",flexDirection:"column",gap:8,marginBottom:8}}>{!(msgs[chatWith.id]&&(msgs[chatWith.id] as ChatMessage[]).length)?<div style={{textAlign:"center",padding:20,color:C.textMuted,fontSize:13}}><div style={{display:"flex",justifyContent:"center",marginBottom:6}}><ActionIcon name="chat" size={29} color={C.textMuted}/></div>Start planning your climb.</div>:null}{(uid&&dmMore[chatWith.id]!==false&&(msgs[chatWith.id]||[]).length>0)?<button onClick={loadMoreDMs} disabled={msgPaging} style={{padding:"8px 12px",fontSize:12,background:C.surface,border:"1px solid "+C.border,borderRadius:8,color:C.textSub,cursor:"pointer",alignSelf:"center",marginBottom:4,opacity:msgPaging?0.5:1}}>{msgPaging?"Loading…":"Load earlier messages"}</button>:null}{(msgs[chatWith.id]||[]).map((m,i)=><MessageRow focused={focusMsgId!=null&&m._dbId!=null&&String(m._dbId)===focusMsgId} key={i} m={m} reportKind="message" avatarSrc={chatWith.avatar} showName={false} reactKey={i} reactAt={reactAt} reactTimer={reactTimer} onSetReactAt={setReactAt} isLast={i===(msgs[chatWith.id]||[]).length-1} onReact={e=>{setMsgs(function(mm){const arr=(mm[chatWith.id]||[]).slice();if(arr[i])arr[i]=Object.assign({},arr[i],{reaction:arr[i].reaction===e?null:e});return Object.assign({},mm,{[chatWith.id]:arr});});}}/>)}<TypingIndicator names={aiTyping[chatWith.id]?[chatWith.name]:[]}/><div ref={chatEndRef}/></div>
        {request?<div role="region" aria-label="Message request" style={{flexShrink:0,background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}><div style={{fontSize:13,color:C.text,fontWeight:700,marginBottom:3}}>{pubName(chatWith)+" wants to message you"}</div><div style={{fontSize:12.5,color:C.textMuted,lineHeight:1.5,marginBottom:9}}>You aren’t friends. Accept to move this chat to your chats; replying accepts it too.</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button onClick={request.onAccept} style={{minHeight:44,padding:"0 18px",borderRadius:8,border:"none",background:C.actionSolid,color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer"}}>Accept</button><button onClick={request.onDecline} style={{minHeight:44,padding:"0 16px",borderRadius:8,border:"1px solid "+C.border,background:"transparent",color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"}}>Decline</button><button onClick={request.onBlock} style={{minHeight:44,padding:"0 16px",borderRadius:8,border:"1px solid "+C.border,background:"transparent",color:C.red,fontSize:13,fontWeight:700,cursor:"pointer"}}>Block</button></div></div>:null}
        <ChatComposer key={chatWith.id} variant="dm" quickReplies={["Sounds good ","What time?","I'll bring the rack","Let's pick a day","Thanks!","I’m in","Can’t make it, sorry","Where should we meet?","Want to climb this weekend?","How were conditions?","Send me the beta","Nice work!","Running late"]} placeholder="Message…" onSend={(t,opts)=>sendMsg(chatWith.id,t,opts)} onTyping={notifyDmTyping}/>
      </div>;
}
