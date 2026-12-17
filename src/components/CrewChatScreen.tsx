import { POP_BACK } from "../../lib/popupChrome.js";
import { photoThumb } from "../../lib/photoThumb";
import { clickable } from "../../lib/clickable";
import { pubName, onImgErr, FALLBACK_AV, C, crewChatParticipantLine, pubFirst } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";
import MessageRow from "./MessageRow.tsx";
import TypingIndicator from "./TypingIndicator.tsx";
import ChatComposer, { type ChatSendOpts } from "./ChatComposer.tsx";
import CrewPlanStrip, { type CrewStage } from "./CrewPlanStrip.tsx";
import { useFocusMessage } from "../../lib/useFocusMessage.js";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { ChatMessage, ReactKey } from "./MessageRow.tsx";

interface CrewChatScreenPerson {
  id: string | number;
  name?: string | null;
  username?: string | null;
  showName?: boolean | null;
  avatar?: string | null;
}
/** A crew chat bubble: the shared message shape plus the sender's avatar. */
interface CrewChatScreenMsg extends ChatMessage { avatar?: string | null }
/** What crewPlace() resolves a crew to; `kind` is "route", "area" or "missing". */
interface CrewChatScreenPlace {
  kind: string;
  name?: string;
  areaId?: string | null;
  disc?: string;
  parentName?: string | null;
  grade?: string | null;
}
/** The crew's route when it has one; `{}` when it has none. */
interface CrewChatScreenRoute { id?: string | number; name?: string; cover?: string; grade?: string | null }

export interface CrewChatScreenProps {
  /** A Messages search result opened this chat at one message (its database id): scrolled to and outlined. */
  focusMsgId: string | null;
  /** The crew's 7 steps (App's crewStageFor, the crew card's own crewStage): drives the pinned plan strip. */
  stage: CrewStage | null;
  /** Opens the crew card at one step's sheet (null: the card); closing it returns here. */
  onOpenStep: (k: string | null) => void;
  activeCrew: { _dbId?: unknown } | null | undefined;
  activeCrewMembers: ReadonlyArray<CrewChatScreenPerson>;
  activeCrewMsgs: ReadonlyArray<CrewChatScreenMsg>;
  /** The members other than the climber. */
  activeCrewOthers: ReadonlyArray<CrewChatScreenPerson>;
  activeCrewPlace: CrewChatScreenPlace | null;
  activeCrewRoute: CrewChatScreenRoute;
  chatCrew: string | number;
  chatEndRef: MutableRefObject<HTMLDivElement | null>;
  chatFromInbox: boolean;
  /** Per-crew: false once the oldest stored message is loaded. */
  crewMsgMore: Record<string, boolean | undefined>;
  /** Per-crew: the names of members typing right now. */
  crewTyping: Record<string, ReadonlyArray<string> | undefined>;
  loadMoreCrewMsgs: () => void;
  msgBack: string;
  msgPaging: boolean;
  notifyCrewTyping: () => void;
  openAreaById: (id: string | null | undefined) => void;
  openRoute: (route: CrewChatScreenRoute) => void;
  reactAt: ReactKey | null;
  reactTimer: MutableRefObject<ReturnType<typeof setTimeout> | undefined>;
  saveFloatPlanFromChat: (crewId: string | number, text: string, from: string | null | undefined) => void;
  sendCrewMsg: (crewId: string | number, text: string, opts?: ChatSendOpts) => void;
  setChatCrew: (c: null) => void;
  setChatFromInbox: (v: boolean) => void;
  setCrewMsgs: Dispatch<SetStateAction<Record<string, CrewChatScreenMsg[] | undefined>>>;
  setInboxOpen: (open: boolean) => void;
  setProfileModal: (p: CrewChatScreenPerson) => void;
  setReactAt: (key: ReactKey | null) => void;
  setTab: (tab: string) => void;
  uid: string | null;
}

/* tab==="crew"&&chatCrew&&activeCrew? — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function CrewChatScreen({focusMsgId,stage,onOpenStep,activeCrew,activeCrewMembers,activeCrewMsgs,activeCrewOthers,activeCrewPlace,activeCrewRoute,chatCrew,chatEndRef,chatFromInbox,crewMsgMore,crewTyping,loadMoreCrewMsgs,msgBack,msgPaging,notifyCrewTyping,openAreaById,openRoute,reactAt,reactTimer,saveFloatPlanFromChat,sendCrewMsg,setChatCrew,setChatFromInbox,setCrewMsgs,setInboxOpen,setProfileModal,setReactAt,setTab,uid}: CrewChatScreenProps){
  useFocusMessage(focusMsgId,activeCrewMsgs.length,crewMsgMore[chatCrew],msgPaging,loadMoreCrewMsgs);
  return <div style={{display:"flex",flexDirection:"column",height:"100%",padding:"16px 16px max(14px, env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,flexShrink:0}}><button title="Back" onClick={()=>{setChatCrew(null);if(chatFromInbox){setInboxOpen(true);}else{setTab(msgBack);}setChatFromInbox(false);}} aria-label="Back" style={POP_BACK}>{"←"}</button><div style={{display:"flex"}}>{activeCrewMembers.slice(0,4).map((c,i)=><img decoding="async" key={c.id} src={photoThumb(c.avatar,30)} {...clickable(()=>setProfileModal(c))} aria-label={"View "+pubName(c)+"’s profile"} onError={onImgErr(FALLBACK_AV)} style={{width:30,height:30,borderRadius:"50%",objectFit:"cover",border:`2px solid ${C.bg}`,marginLeft:i?-8:0,cursor:"pointer"}}/>)}</div><div style={{minWidth:0}}><div style={{fontWeight:700,fontSize:15}}>{(activeCrewPlace&&activeCrewPlace.name)||"Your"} crew</div><div style={{fontSize:12,color:C.textMuted}}>{crewChatParticipantLine(activeCrewOthers.length)}</div></div></div><div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:10,flexShrink:0}}><span style={{fontSize:12,fontWeight:600,color:C.textSub,background:C.surface,border:"1px solid "+C.border,borderRadius:20,padding:"3px 8px"}}>You</span>{activeCrewOthers.map(c=><span key={c.id} {...clickable(()=>setProfileModal(c))} style={{fontSize:12,fontWeight:600,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:20,padding:"3px 8px",cursor:"pointer"}}>{pubFirst(c)}</span>)}</div>
        {stage?<CrewPlanStrip stage={stage} placeName={(activeCrewRoute&&activeCrewRoute.name)||(activeCrewPlace&&activeCrewPlace.name)||"Your climb"} onOpenPlace={activeCrewRoute&&activeCrewRoute.id?(()=>openRoute(activeCrewRoute)):(activeCrewPlace&&activeCrewPlace.kind==="area")?(()=>openAreaById(activeCrewPlace.areaId)):null} onOpenStep={onOpenStep}/>:null}
        <div style={{flex:1,minHeight:0,overflowY:"auto",overscrollBehavior:"contain",display:"flex",flexDirection:"column",gap:8,marginBottom:8}}>{!activeCrewMsgs.length?<div style={{textAlign:"center",padding:20,color:C.textMuted,fontSize:13}}><div style={{display:"flex",justifyContent:"center",marginBottom:6}}><ActionIcon name="crews" size={29} color={C.textMuted}/></div>Plan the trip with your whole crew.</div>:null}{(uid&&activeCrew&&activeCrew._dbId&&crewMsgMore[chatCrew]!==false&&activeCrewMsgs.length>0)?<button onClick={loadMoreCrewMsgs} disabled={msgPaging} style={{padding:"8px 12px",fontSize:12,background:C.surface,border:"1px solid "+C.border,borderRadius:8,color:C.textSub,cursor:"pointer",alignSelf:"center",marginBottom:4,opacity:msgPaging?0.5:1}}>{msgPaging?"Loading…":"Load earlier messages"}</button>:null}{activeCrewMsgs.map((m,i)=><MessageRow focused={focusMsgId!=null&&m._dbId!=null&&String(m._dbId)===focusMsgId} key={i} m={m} reportKind="crew_message" onSaveFloatPlan={t=>saveFloatPlanFromChat(chatCrew,t,m.name)} avatarSrc={m.avatar} showName={true} reactKey={"c"+i} reactAt={reactAt} reactTimer={reactTimer} onSetReactAt={setReactAt} isLast={i===activeCrewMsgs.length-1} onReact={e=>{setCrewMsgs(function(mm){const arr=(mm[chatCrew]||[]).slice();if(arr[i])arr[i]=Object.assign({},arr[i],{reaction:arr[i].reaction===e?null:e});return Object.assign({},mm,{[chatCrew]:arr});});}}/>)}<TypingIndicator names={crewTyping[chatCrew]||[]}/><div ref={chatEndRef}/></div>
        <ChatComposer key={"c"+chatCrew} variant="crew" quickReplies={["On my way ","Sounds good!","Running late","Let’s lock a day","Who’s driving?","What time are we meeting?","I’m in","Can’t make it, sorry","I’ll bring the rack","I’ll bring snacks","Check the forecast?","Need a ride","Have room for one more","At the trailhead","Back safe, thanks!"]} placeholder="Message the crew…" onSend={(t,opts)=>sendCrewMsg(chatCrew,t,opts)} onTyping={notifyCrewTyping}/>
      </div>;
}
