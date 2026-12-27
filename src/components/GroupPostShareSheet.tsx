import { useState } from "react";
import type { CSSProperties } from "react";
import { C, groupPostLink } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import ActionIcon from "./ActionIcon.tsx";
import PopupFrame from "./PopupFrame.tsx";
import SendButton from "./SendButton.tsx";
import SendToFriends from "./SendToFriends.tsx";
import type { SendToFriendsPerson } from "./SendToFriends.tsx";

type GroupPostShareId = string | number;
export interface GroupPostShareSheetProps {
  groupId: string;
  groupName: string;
  postId: GroupPostShareId;
  /** Your friends, without anyone you blocked. */
  friends: SendToFriendsPerson[];
  /** The friends read failed: an empty list then says so. */
  friendsUnavailable: boolean;
  /** Your crews that are still ahead, by the name of their climb or area. */
  crews: Array<{ id: GroupPostShareId; name: string }>;
  /** Signed out, a send is refused in words. */
  signedIn: boolean;
  /** These two say so themselves when a send is refused or fails. */
  sendToFriend: (friendId: GroupPostShareId, message: string) => void;
  sendToCrew: (crewId: GroupPostShareId, message: string) => void;
  showToast: (text: string) => void;
  onClose: () => void;
}


/* SHARE A POST: copy the link, or send it to a friend or one of your crews. What goes out is the link and the group's
   name, never the post's words -- they are members-only (0230), and a message would hand them to someone the group
   never admitted. */
export default function GroupPostShareSheet({groupId,groupName,postId,friends,friendsUnavailable,crews,signedIn,sendToFriend,sendToCrew,showToast,onClose}: GroupPostShareSheetProps){
  /* the crews it has been sent to from this sheet */
  const [sentTo,setSentTo]=useState<Record<string, boolean>>({});
  const link=groupPostLink(groupId,postId);
  const message="Shared a post from "+groupName+": "+link;
  /* signed out, a send is refused in words and the button stays "Send" */
  const allowed=()=>{if(!signedIn)showToast("Sign in to send posts to friends and crews");return signedIn;};

  const copyLink=()=>{
    const refused=()=>showToast("Couldn’t copy — your browser blocked clipboard access");
    /* navigator.clipboard is missing on an insecure page, whatever its type says */
    let copying: Promise<void> | undefined;
    try{copying=navigator.clipboard&&navigator.clipboard.writeText(link);}catch{/* reported below, as a refusal */}
    if(copying)copying.then(()=>showToast("Link copied"),refused);
    else refused();
  };
  const heading: CSSProperties={fontSize:13,fontWeight:800,color:C.text,margin:"16px 0 8px"};

  return <PopupFrame C={C} kind="sheet" z={400} onClick={onClose} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")onClose();}} role="dialog" aria-modal="true" aria-label="Share post">
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,maxHeight:"86vh",overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box",borderRadius:"16px 16px 0 0",padding:"16px 16px 16px",border:"1px solid "+C.border,borderBottom:"none"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
        <div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,color:C.text,...knotHead(C.brand)}}>Share post</div>
        <button onClick={onClose} aria-label="Close share" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginTop:4}}>{"Only members of "+groupName+" can see this post. What you send is a link and the group’s name, not what the post says."}</div>
      <button onClick={copyLink} style={{width:"100%",display:"flex",alignItems:"center",gap:12,marginTop:16,padding:"12px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.card,color:C.text,fontSize:14,fontWeight:700,cursor:"pointer",textAlign:"left"}}>
        <ActionIcon name="link" size={18} color={C.textSub}/>
        <span>Copy link</span>
      </button>

      <div style={heading}>Send to a friend</div>
      <SendToFriends friends={friends} unavailable={friendsUnavailable} emptyText="Add friends to send posts straight to their messages." onSend={id=>{if(!allowed())return false;sendToFriend(id,message);}}/>

      {crews.length?<div>
        <div style={heading}>Send to a crew</div>
        {crews.map(c=><div key={"c"+c.id} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0"}}>
          <div style={{width:36,height:36,borderRadius:18,background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><ActionIcon name="crews" size={18} color={C.textSub}/></div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{c.name}</div>
            <div style={{fontSize:12,color:C.textMuted}}>Crew chat</div>
          </div>
          <SendButton to={c.name+" crew chat"} sent={!!sentTo[c.id]} onSend={()=>{if(!allowed())return;setSentTo(s=>({...s,[c.id]:true}));sendToCrew(c.id,message);}}/>
        </div>)}
      </div>:null}
    </div>
  </PopupFrame>;
}
