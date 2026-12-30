import { C } from "../../ClimbMatchCore.jsx";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import GroupFriendPicker from "./GroupFriendPicker.tsx";
import type { GroupFriendPickerFriend } from "./GroupFriendPicker.tsx";

export interface GroupInviteSheetProps {
  groupName: string;
  /** Your friends; those already in the group are left out. */
  friends: GroupFriendPickerFriend[];
  friendsUnavailable: boolean;
  memberIds: Array<string | number>;
  isInvited: (friendId: string | number) => boolean;
  /** Invites them, or takes the invitation back. */
  onToggle: (friend: GroupFriendPickerFriend) => void;
  onClose: () => void;
}

/* INVITE A FRIEND TO A GROUP. The button stays on the row afterwards, to undo it. */
export default function GroupInviteSheet({groupName,friends,friendsUnavailable,memberIds,isInvited,onToggle,onClose}: GroupInviteSheetProps){
  const emptyText=friends.length?"All your friends are already in this group.":friendsUnavailable?"Couldn’t load your friends — try again in a moment.":"No friends to invite yet. Connect with climbers first.";
  const inviteButton=(friend: GroupFriendPickerFriend)=>{
    const invited=isInvited(friend.id);
    return <button aria-pressed={invited} onClick={()=>onToggle(friend)} style={{padding:"8px 16px",borderRadius:8,border:invited?"1px solid "+C.border:"none",background:invited?C.surface:C.actionSolid,boxShadow:invited?"none":SOLID_LEDGE(C),color:invited?C.textMuted:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{invited?"Invited · undo":"Invite"}</button>;
  };
  return <GroupFriendPicker label="Invite to group" heading={"Invite to "+groupName} z={820} friends={friends.filter(f=>memberIds.indexOf(f.id)<0)} emptyText={emptyText} onClose={onClose} action={inviteButton}/>;
}
