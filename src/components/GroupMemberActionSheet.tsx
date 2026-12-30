import { useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { banGroupMember, declineGroupRequest, removeGroupMember } from "../../lib/db";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import PopupFrame from "./PopupFrame.tsx";

/** What the sheet was opened to do, and to whom. */
export interface GroupMemberAction {
  kind: "remove" | "decline";
  groupId: string;
  userId: string | number;
  name: string;
  /** remove: they are a moderator, so only the owner may ban them. */
  targetIsMod?: boolean;
  /** A real account in a real group: the change is written, not only shown. */
  db?: boolean;
  /** remove, opened from a report: ban already ticked, with the report's reason; the report closes with it. */
  ban?: boolean;
  reason?: string;
  reportId?: string;
}
export interface GroupMemberActionSheetProps {
  action: GroupMemberAction;
  groupName: string;
  /** A group in the database. */
  isStored: boolean;
  isOwner: boolean;
  signedIn: boolean;
  /** Takes them off the list on screen. */
  dropFromList: () => void;
  /** The write went through: read the group again, and close the report it answered. */
  onDone: () => void;
  save: (o: { send: () => Promise<unknown>; couldnt: string; undo?: () => void; done?: () => void }) => unknown;
  showToast: (text: string) => void;
  onClose: () => void;
}

/* REMOVE A MEMBER (AND OPTIONALLY BAN THEM), OR DECLINE A REQUEST WITH A MESSAGE (0260). One sheet: each is a manager
   acting on one person, with one optional thing to say. A decline's message is the only thing the declined climber is
   told; a ban's reason is seen by the group's managers alone. */
export default function GroupMemberActionSheet({action,groupName,isStored,isOwner,signedIn,dropFromList,onDone,save,showToast,onClose}: GroupMemberActionSheetProps){
  const [message,setMessage]=useState("");
  const [reason,setReason]=useState(action.reason||"");
  const [wantBan,setWantBan]=useState(!!action.ban);
  const [busy,setBusy]=useState(false);
  const {groupId,userId,name}=action;
  const isDecline=action.kind==="decline";
  /* ban_group_member() refuses a moderator banning a moderator, so the box is offered only where it would succeed */
  const canBan=!isDecline&&!!action.db&&isStored&&(!action.targetIsMod||isOwner);
  const ban=canBan&&wantBan;
  const close=()=>{if(!busy)onClose();};
  const stopWaiting=()=>setBusy(false);

  const decline=()=>{
    setBusy(true);
    save({send:()=>declineGroupRequest(groupId,userId,message.trim()),couldnt:"decline that request",undo:stopWaiting,done:()=>{onDone();onClose();}});
  };
  const remove=()=>{
    if(!action.db){
      dropFromList();onClose();
      if(!signedIn)showToast("Removed "+name+" from the group on this device — sign in to keep it");
      return;
    }
    setBusy(true);
    save({send:()=>ban?banGroupMember(groupId,userId,reason.trim()):removeGroupMember(groupId,userId),couldnt:"remove "+name,undo:stopWaiting,done:()=>{
      dropFromList();onDone();onClose();
      if(ban)showToast("Banned "+name+" — they can’t ask to join again");
    }});
  };

  return <PopupFrame C={C} kind="sheet" z={860} onClick={close} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")close();}} role="dialog" aria-modal="true" aria-label={isDecline?"Decline request":"Remove member"}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"90vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{fontSize:16,fontWeight:700,minWidth:0,...knotHead(C.brand)}}>{isDecline?"Decline "+name+"’s request":"Remove "+name+"?"}</div>
        <button onClick={close} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"12px 16px 16px"}}>
        {isDecline?<div>
          <div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:12}}>{action.db?"Add a message if you like — only they will see it. They can ask again later.":"They can ask again later."}</div>
          {action.db?<textarea aria-label="Message to them (optional)" value={message} maxLength={500} onChange={e=>setMessage(e.target.value)} rows={3} placeholder="e.g. We’re full until spring — try again in March." style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none",resize:"vertical",fontFamily:"inherit"}}/>:null}
        </div>:<div>
          <div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:12}}>{"They leave "+groupName+" and lose its discussion and events."+(canBan?" They could ask to join again unless you ban them.":"")}</div>
          {canBan?<label style={{display:"flex",alignItems:"flex-start",gap:8,fontSize:13,color:C.text,cursor:"pointer",lineHeight:1.4}}>
            <input type="checkbox" checked={ban} onChange={e=>setWantBan(e.target.checked)} style={{marginTop:2}}/>
            <span>Also ban them — they can’t ask to join or be invited again</span>
          </label>:null}
          {ban?<input aria-label="Reason for the ban (only moderators see it)" value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} placeholder="Reason (only moderators see it)" style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none",marginTop:8}}/>:null}
        </div>}
        <button disabled={busy} onClick={isDecline?decline:remove} style={{width:"100%",marginTop:16,padding:"12px",borderRadius:8,border:"none",background:busy?C.surface:C.redSolid,color:busy?C.textMuted:C.onSolid,fontSize:16,fontWeight:700,cursor:busy?"default":"pointer"}}>{busy?"Working…":isDecline?"Decline request":ban?"Remove and ban":"Remove from group"}</button>
      </div>
    </div>
  </PopupFrame>;
}
