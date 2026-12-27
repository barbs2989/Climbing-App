import { C, SZ2, climberLine, pubFirst, pubName } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { clickable } from "../../lib/clickable";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import Av from "./Av.tsx";
import Chevron from "./Chevron.tsx";
import PopupFrame from "./PopupFrame.tsx";

interface MutualFriendsPerson { id: string | number; name: string; username?: string; avatar?: string; online?: boolean; [k: string]: unknown }
export interface MutualFriendsSheetProps {
  /** Whose profile it was opened from. */
  climber: MutualFriendsPerson;
  mutual: MutualFriendsPerson[];
  /** Your friends could not be read, so there is nothing to compare. */
  friendsUnavailable: boolean;
  onOpenProfile: (person: MutualFriendsPerson) => void;
  onClose: () => void;
}

/* THE FRIENDS YOU SHARE WITH A CLIMBER. */
export default function MutualFriendsSheet({climber,mutual,friendsUnavailable,onOpenProfile,onClose}: MutualFriendsSheetProps){
  return <PopupFrame C={C} kind="sheet" z={9900} onClick={onClose} role="dialog" aria-modal="true" aria-label="Mutual connections">
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"82vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{minWidth:0}}>
          <div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,...knotHead(C.brand)}}>Mutual friends</div>
          {mutual.length?<div style={{fontSize:12,color:C.textMuted,marginTop:1}}>{"You and "+pubFirst(climber)+" both know "+mutual.length+" climber"+(mutual.length===1?"":"s")}</div>:null}
        </div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"8px 12px 20px"}}>
        {mutual.map(person=><div key={person.id} {...clickable(()=>onOpenProfile(person))} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 12px",borderRadius:12,cursor:"pointer"}}>
          <Av src={person.avatar} size={42} online={person.online}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={SZ2}>{pubName(person)}</div>
            <div style={{fontSize:12,color:C.textMuted}}>{climberLine(person)}</div>
          </div>
          <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
        </div>)}
        {mutual.length?null:<div style={{padding:"24px 16px",textAlign:"center",color:C.textMuted,fontSize:12}}>{friendsUnavailable?"Couldn't load your friends, so mutual friends can't be worked out right now.":"No mutual friends yet."}</div>}
      </div>
    </div>
  </PopupFrame>;
}
