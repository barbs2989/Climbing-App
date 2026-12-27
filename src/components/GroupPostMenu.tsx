import type { CSSProperties, ReactNode } from "react";
import { C, pubFirst } from "../../ClimbMatchCore.jsx";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import PopupFrame from "./PopupFrame.tsx";

/** Someone who can be blocked from their post. */
export interface GroupPostMenuPerson { id: string | number; name: string; avatar?: string; [k: string]: unknown }
export interface GroupPostMenuProps {
  /** Your own post: it can be edited and deleted. */
  mine: boolean;
  /** You run the group: any post can be pinned or removed. */
  isMod: boolean;
  saved: boolean;
  pinned: boolean;
  /** A real group's posts can be reported to its organizers. */
  canReport: boolean;
  /** The author, when they are a real account to block; null for your own post and for a former member with no account. */
  blockable: GroupPostMenuPerson | null;
  onSave: () => void;
  onPin: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReport: () => void;
  onBlock: (person: GroupPostMenuPerson) => void;
  onClose: () => void;
}

const GROUP_POST_MENU_ROW: CSSProperties={width:"100%",textAlign:"left",padding:"12px 16px",background:"none",border:"none",fontSize:14,fontWeight:600,cursor:"pointer"};

/* A POST'S ⋯ MENU. Each choice closes the menu first, then acts, so a confirm never opens behind it. */
export default function GroupPostMenu({mine,isMod,saved,pinned,canReport,blockable,onSave,onPin,onEdit,onDelete,onReport,onBlock,onClose}: GroupPostMenuProps){
  const row=(label: ReactNode,act: () => void,color: string=C.text)=><button onClick={()=>{onClose();act();}} style={{...GROUP_POST_MENU_ROW,color}}>{label}</button>;
  /* BLOCK FROM THE POST: Apple asks that anyone can block an abusive user from the content itself (guideline 1.2). */
  const block=(person: GroupPostMenuPerson)=>{
    void askConfirm({title:"Block "+pubFirst(person)+"?",body:"You won’t see their posts in your groups. This also removes them as a friend and clears any friend requests between you.",confirmLabel:"Block"}).then((ok: boolean)=>{if(ok)onBlock(person);});
  };
  return <PopupFrame C={C} kind="sheet" z={400} onClick={onClose} role="dialog" aria-modal="true" aria-label="Post options" data-sheet="menu">
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,borderRadius:"16px 16px 0 0",padding:8,border:"1px solid "+C.border}}>
      {row(saved?"Unsave post":"Save post",onSave)}
      {isMod?row(pinned?"Unpin post":"Pin post",onPin):null}
      {mine?row("Edit post",onEdit):null}
      {mine||isMod?row(mine?"Delete post":"Remove post",onDelete,C.red):null}
      {canReport&&!mine?row("Report post",onReport):null}
      {blockable?row("Block "+pubFirst(blockable),()=>block(blockable)):null}
      <button onClick={onClose} style={{width:"100%",textAlign:"center",padding:"12px 16px",background:"none",border:"none",color:C.textMuted,fontSize:14,fontWeight:700,cursor:"pointer",marginTop:4,borderTop:"1px solid "+C.borderLight}}>Cancel</button>
    </div>
  </PopupFrame>;
}
