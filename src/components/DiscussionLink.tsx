import { C } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";

export interface DiscussionLinkProps {
  /** How many comments the route's one thread holds (lib/routeThread.js routeThreadCount). */
  n: number;
  /** Opens Overview at the thread. */
  onOpen: () => void;
}

/* The foot of Plan, Find, Safety and Reports: each tab had its own thread until 2026-12-02, and now LINKS to the
   route's one Discussion at the foot of Overview (owner: one thread, so a question is seen by everyone who reads
   the route). The count is the thread's own, so the link never promises more or fewer than the heading it opens. */
export default function DiscussionLink({n,onOpen}: DiscussionLinkProps){
  const words=n?"Discussion · "+n+(n===1?" comment":" comments"):"Discussion · ask a question or share beta";
  return <div style={{marginTop:10,paddingTop:12,borderTop:"1px solid "+C.border}}><button onClick={onOpen} aria-label={/* the words on the button, then where it goes: a name that left them out failed WCAG 2.5.3 (check:axe 2026-12-03) */words+". Opens it on Overview"} style={{width:"100%",minHeight:44,display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderRadius:12,border:"1px solid "+C.border,background:C.card,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer",textAlign:"left"}}><ActionIcon name="chat" size={18} color={C.textSub}/><span style={{flex:1,minWidth:0}}>{words}</span><span aria-hidden="true" style={{fontSize:20,lineHeight:1,color:C.textMuted}}>›</span></button></div>;
}
