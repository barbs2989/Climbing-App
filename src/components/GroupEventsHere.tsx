import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { useUpcomingGroupEventsInArea } from "../../lib/db";
import { clickable } from "../../lib/clickable";

/** One row of upcoming_group_events_in_area (0570). */
interface GroupEventHere { id: string; group_id: string; group_name: string; title: string; event_date: string; event_time: string | null; area_id: string; area_name: string | null }

export interface GroupEventsHereProps {
  /** The crag or area whose events (its own and every one under it) are listed. */
  areaId: string;
  /** The signed-in climber; signed out the read is not made and nothing is drawn. */
  uid: string | null | undefined;
  /** Opens the event, or its group for someone not in it yet. */
  onOpen: (groupId: string, eventId: string, groupName: string) => void;
}

/* UPCOMING GROUP EVENTS HERE (owner 2026-12-02, Groups redesign part 2): the events still ahead at this place or
   anywhere under it, from PUBLIC groups, soonest first, so a climber who is not in the group learns that one meets
   here. Nothing is drawn when there are none -- the card it sits in says nothing about groups being absent -- and
   a failed read says it failed. Who is going is never shown here: that stays with the group's members. */
export default function GroupEventsHere({areaId,uid,onOpen}: GroupEventsHereProps){
  const q=useUpcomingGroupEventsInArea(areaId,!!uid);
  if(!uid)return null;
  if(q.isError)return <div role="status" style={{fontSize:12.5,color:C.textMuted,lineHeight:1.45,padding:"8px 0"}}>{"Couldn’t load group events here just now."}</div>;
  const today=new Date();const todayISO=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");
  const rows=((q.data||[]) as GroupEventHere[]).filter(function(r){return r&&r.event_date>=todayISO;}).slice(0,5);
  if(!rows.length)return null;
  return <div style={{marginTop:10}}>
    <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.4,marginBottom:6}}>{"Upcoming group events here"}</div>
    <div style={{display:"flex",flexDirection:"column",gap:6}}>{rows.map(function(r){const d=new Date(r.event_date+"T12:00:00");const when=(isNaN(d.getTime())?r.event_date:d.toLocaleDateString(DLOCALE,{weekday:"short",month:"short",day:"numeric"}))+(r.event_time?" · "+r.event_time:"");return <div key={r.id} {...clickable(function(){onOpen(r.group_id,r.id,r.group_name);})} aria-label={r.title+", "+when+", "+r.group_name+(r.area_name&&r.area_id!==areaId?", at "+r.area_name:"")} style={{background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"9px 12px",minHeight:44,boxSizing:"border-box",cursor:"pointer"}}><div style={{fontSize:13.5,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{r.title}</div><div style={{fontSize:12,color:C.textMuted,marginTop:2,overflowWrap:"anywhere"}}>{when+" · "+r.group_name+(r.area_name&&r.area_id!==areaId?" · at "+r.area_name:"")}</div></div>;})}</div>
  </div>;
}
