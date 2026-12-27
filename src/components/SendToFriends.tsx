import { useState } from "react";
import { C, pubName } from "../../ClimbMatchCore.jsx";
import Av from "./Av.tsx";
import SendButton from "./SendButton.tsx";

/** A friend something can be sent to. */
export interface SendToFriendsPerson { id: string | number; name?: string; username?: string; avatar?: string }
export interface SendToFriendsProps {
  /** Your friends, without anyone you blocked. */
  friends: SendToFriendsPerson[];
  /** The friends read failed: an empty list then says so. */
  unavailable: boolean;
  /** Said when you have no friends yet. */
  emptyText: string;
  /** false: refused, and said. */
  onSend: (friendId: string | number) => unknown;
}

/** Friends listed before the search box has to find the rest. */
const SEND_FRIENDS_SHOWN=8;
/** With this many or fewer, every friend is in sight and there is nothing to search. */
const SEND_FRIENDS_NO_SEARCH=6;

/* YOUR FRIENDS, EACH WITH A SEND BUTTON: how a post, a list or a climb goes straight into a friend's Messages. */
export default function SendToFriends({friends,unavailable,emptyText,onSend}: SendToFriendsProps){
  const [search,setSearch]=useState("");
  const [sentTo,setSentTo]=useState<Record<string, boolean>>({});
  const wanted=search.trim().toLowerCase();
  const found=wanted?friends.filter(f=>(pubName(f)||"").toLowerCase().indexOf(wanted)>=0):friends;
  const more=found.length-SEND_FRIENDS_SHOWN;
  return <>
    {friends.length>SEND_FRIENDS_NO_SEARCH?<input aria-label="Search your friends" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search your friends" style={{width:"100%",padding:"8px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,boxSizing:"border-box",outline:"none",marginBottom:4}}/>:null}
    {found.slice(0,SEND_FRIENDS_SHOWN).map(f=><div key={f.id} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0"}}>
      <Av src={f.avatar} size={36}/>
      <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{pubName(f)}</div>
      <SendButton to={pubName(f)} sent={!!sentTo[f.id]} onSend={()=>{if(onSend(f.id)!==false)setSentTo(s=>({...s,[f.id]:true}));}}/>
    </div>)}
    {more>0?<div style={{fontSize:12,color:C.textMuted,padding:"4px 0 8px"}}>{"and "+more+" more: search by name above"}</div>:null}
    {found.length?null:<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5}}>{wanted?"No friends match “"+search+"”.":unavailable?"Couldn’t load your friends just now.":emptyText}</div>}
  </>;
}
