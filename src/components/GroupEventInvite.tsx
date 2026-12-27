import { C, daysUntil } from "../../ClimbMatchCore.jsx";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import useGroupEventActions from "../../lib/useGroupEventActions.js";
import type { GroupEventRecord } from "./GroupEventPage.tsx";
import GroupFriendPicker from "./GroupFriendPicker.tsx";
import type { GroupFriendPickerFriend } from "./GroupFriendPicker.tsx";

export interface GroupEventInviteProps extends Pick<Parameters<typeof useGroupEventActions>[0], "groupEventsQ" | "save" | "setEvents" | "showToast" | "uid"> {
  ev: GroupEventRecord;
  groupId: string;
  friends: GroupFriendPickerFriend[];
  /** The friends read failed: the sheet then says so, never that everyone is invited. */
  friendsUnavailable: boolean;
  onClose: () => void;
}

/* INVITE A FRIEND TO AN EVENT: your friends who are neither going nor invited yet. */
export default function GroupEventInvite({ev,groupId,friends,friendsUnavailable,uid,groupEventsQ,setEvents,showToast,save,onClose}: GroupEventInviteProps){
  const {inviteFriend}=useGroupEventActions({uid,groupId,ev,groupEventsQ,setEvents,showToast,save});
  /* a past event takes no invite */
  const daysAway=daysUntil(ev.date) as number | null;
  if(daysAway!==null&&daysAway<0)return null;
  const asked=(ev.going||[]).concat(ev.waitlist||[],ev.invited||[]);
  const emptyText=friends.length?"Everyone you know is already going or invited.":friendsUnavailable?"Couldn’t load your friends — try again in a moment.":"No friends to invite yet. Connect with climbers first.";
  return <GroupFriendPicker label="Invite to event" heading={<span style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600}}>Invite to event</span>} z={815} friends={friends.filter(f=>asked.indexOf(f.id)<0)} emptyText={emptyText} onClose={onClose} action={friend=><button onClick={()=>inviteFriend(friend)} style={{padding:"8px 16px",borderRadius:8,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer"}}>Invite</button>}/>;
}
