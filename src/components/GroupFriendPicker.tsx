import { useState } from "react";
import type { ReactNode } from "react";
import { C, climberLine, pubName } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import Av from "./Av.tsx";
import PopupFrame from "./PopupFrame.tsx";

export interface GroupFriendPickerFriend { id: string | number; name?: string; username?: string; avatar?: string }
export interface GroupFriendPickerProps {
  /** What the sheet is, for a screen reader; the heading may name the group. */
  label: string;
  heading: ReactNode;
  z: number;
  friends: GroupFriendPickerFriend[];
  /** Said when there is nobody to pick. */
  emptyText: string;
  /** The button at the end of a friend's row. */
  action: (friend: GroupFriendPickerFriend) => ReactNode;
  onClose: () => void;
}

/** Friends that fit before the sheet needs a name box (long-list audit, 2026-12-25). */
const GROUP_FRIENDS_FIT=8;

/* PICK FRIENDS TO INVITE, to a group or to one of its events: one sheet for both. */
export default function GroupFriendPicker({label,heading,z,friends,emptyText,action,onClose}: GroupFriendPickerProps){
  const [search,setSearch]=useState("");
  const wanted=search.trim().toLowerCase();
  const found=friends.filter(f=>!wanted||String(pubName(f)||"").toLowerCase().indexOf(wanted)>=0||String(f.username||"").toLowerCase().indexOf(wanted)>=0);
  return <PopupFrame C={C} kind="sheet" z={z} onClick={onClose} role="dialog" aria-modal="true" aria-label={label}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"80vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{fontSize:16,fontWeight:700,...knotHead(C.brand)}}>{heading}</div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"8px 12px 16px"}}>
        {friends.length>GROUP_FRIENDS_FIT?<input type="search" aria-label="Find a friend by name" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a friend by name" style={{width:"100%",boxSizing:"border-box",minHeight:44,padding:"0 12px",margin:"4px 0 8px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,fontFamily:"inherit",outline:"none"}}/>:null}
        {/* about the search box, not a read: a typed name that matches none of the friends listed */}
        {friends.length&&!found.length?<div role="status" style={{fontSize:13,color:C.textMuted,padding:"12px 12px"}}>Try another spelling of that name.</div>:null}
        {friends.length?null:<div style={{padding:"24px",textAlign:"center",color:C.textMuted,fontSize:13}}>{emptyText}</div>}
        {found.map(f=><div key={f.id} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 12px"}}>
          <Av src={f.avatar} size={40}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700}}>{pubName(f)}</div>
            <div style={{fontSize:12,color:C.textMuted}}>{climberLine(f)}</div>
          </div>
          {action(f)}
        </div>)}
      </div>
    </div>
  </PopupFrame>;
}
