import { createPortal } from "react-dom";
import { C, appLink, listLink, listShareText, listSheetHtml, printSheet } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { tx } from "../../lib/tapWords.js";
import PopupFrame from "./PopupFrame.tsx";
import SendToFriends from "./SendToFriends.tsx";
import type { SendToFriendsPerson } from "./SendToFriends.tsx";
import ShareVia from "./ShareVia.tsx";

/** A list of climbs, or a few climbs picked out of one (`_part`). */
export interface ListShareSheetList { id: string; name: string; _part?: boolean; [k: string]: unknown }
export interface ListShareSheetProps {
  list: ListShareSheetList;
  climbs: unknown[];
  /** Anyone may open the live list. */
  isPublic: boolean;
  /** Your friends, without anyone you blocked. */
  friends: SendToFriendsPerson[];
  friendsUnavailable: boolean;
  signedIn: boolean;
  sendToFriend: (friendId: string | number, message: string) => void;
  showToast: (text: string, ms?: number) => void;
  onClose: () => void;
}

/* SHARE A LIST (owner, 2026-10-23): your friends first, so it goes straight into their Messages as a chat from you, then
   Text, Email, Copy link and the phone's share sheet for anyone else, then a PDF. A PUBLIC list goes as ONE link to
   the live list; a private one as each climb with its own link, because the list link opens "this list is private" for
   everyone but its owner (listShareText). */
export default function ListShareSheet({list,climbs,isPublic,friends,friendsUnavailable,signedIn,sendToFriend,showToast,onClose}: ListShareSheetProps){
  const text=listShareText(list,climbs,isPublic);
  const whatGoes=list._part?"Each climb you picked goes with its own link — anyone can open it, with or without an account.":isPublic?"One link to the list as it stands — anyone can open it, with or without an account.":"This list is private, so what you send names each climb with its own link. Turn on Show on my profile to send one link to the live list instead.";
  return createPortal(<PopupFrame C={C} kind="sheet" z={400} onClick={onClose} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")onClose();}} role="dialog" aria-modal="true" aria-label="Share list">
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,maxHeight:"86vh",overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box",borderRadius:"16px 16px 0 0",padding:"16px 16px 16px",border:"1px solid "+C.border,borderBottom:"none"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
        <div style={{fontSize:18,fontWeight:800,color:C.text,minWidth:0,overflowWrap:"anywhere",...knotHead(C.brand)}}>{"Share "+list.name}</div>
        <button onClick={onClose} aria-label="Close share" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginTop:4}}>{whatGoes}</div>

      <div style={{fontSize:13,fontWeight:800,color:C.text,margin:"16px 0 2px"}}>Send to a friend in ClimbMatch</div>
      <div style={{fontSize:12,color:C.textMuted,lineHeight:1.45,marginBottom:8}}>It arrives in their Messages as a chat from you.</div>
      <SendToFriends friends={friends} unavailable={friendsUnavailable} emptyText="Add friends to send lists straight into their Messages." onSend={id=>{
        if(!signedIn){showToast("Sign in to send lists to friends");return false;}
        sendToFriend(id,text);
      }}/>

      <div style={{fontSize:13,fontWeight:800,color:C.text,margin:"16px 0 8px"}}>Send another way</div>
      <ShareVia title={list.name} text={text} link={isPublic?listLink(list.id):appLink("")} onToast={showToast}/>
      <button onClick={()=>printSheet(list.name,listSheetHtml(list,climbs,isPublic),showToast)} aria-label={"Save "+list.name+" as a PDF"} style={{width:"100%",marginTop:12,minHeight:44,padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer"}}>Save as PDF</button>
      <div style={{fontSize:12,color:C.textMuted,marginTop:4,lineHeight:1.4}}>{tx("Opens in a new tab — close it, or tap ← Back to ClimbMatch on it, and you are back here.")}</div>
    </div>
  </PopupFrame>,document.body);
}
