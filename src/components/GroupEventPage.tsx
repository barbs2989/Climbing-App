import type { CSSProperties, ReactNode } from "react";
import { C, DLOCALE, ME, appLink, daysUntil, localYmd } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { clickable } from "../../lib/clickable";
import { seriesExtension, seriesLater } from "../../lib/eventSeries.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { groupVisOf } from "../../lib/groupRules.js";
import { POP_BACK } from "../../lib/popupChrome.js";
import useGroupEventActions from "../../lib/useGroupEventActions.js";
import Av from "./Av.tsx";
import FirstFew from "./FirstFew.tsx";
import GroupComments from "./GroupComments.tsx";
import type { GroupCommentsReport, GroupCommentsThread } from "./GroupComments.tsx";
import GroupEventPlace from "./GroupEventPlace.tsx";
import PopupFrame from "./PopupFrame.tsx";
import ShareVia from "./ShareVia.tsx";

type GroupEventId = string | number;
export interface GroupEventPerson { id: GroupEventId; name: string; avatar?: string; [k: string]: unknown }
/** An event as the screens read it (lib/useGroupFeeds.js). In its lists of people, 0 is you. */
export interface GroupEventRecord {
  id: string;
  _db?: boolean;
  title: string;
  /** YYYY-MM-DD. */
  date: string;
  time?: string | null;
  /** The catalog place it is at, if any; `location` is then the meeting spot there. */
  areaId?: string | null;
  areaName?: string | null;
  location?: string | null;
  desc?: string | null;
  /** 0: no limit. */
  capacity?: number | null;
  hostId: GroupEventId;
  going?: GroupEventId[];
  /** First to ask first. */
  waitlist?: GroupEventId[];
  invited?: GroupEventId[];
  repeat?: string | null;
  seriesId?: string | null;
}
interface GroupEventPageGroup { id: string; name: string; _db?: boolean; ownerId?: GroupEventId | null; moderatorIds?: GroupEventId[]; visibility?: string }
/** The create-event form's draft, filled in from this event. */
interface GroupEventEdit { editId: string; editDb: boolean; groupId: string; title: string; date: string; time: string; areaId: string | null; areaName: string | null; location: string; desc: string; capacity: string; laterIds: string[]; allLater: boolean }

export interface GroupEventPageProps {
  ev: GroupEventRecord;
  groupId: string;
  /** Every event on this group's calendar: the series is worked out from it. */
  groupEvents: GroupEventRecord[];
  /** The group, when you can see it. */
  group: GroupEventPageGroup | undefined;
  joined: boolean;
  /** The group's organizers, as changed in this visit; without an entry, the group's own. */
  moderatorIds: GroupEventId[] | undefined;
  groupVis: Record<string, string>;
  uid: string | null | undefined;
  groupPerson: (id: GroupEventId) => GroupEventPerson | null | undefined;
  /** Moves your RSVP on screen at once; hands back the undo. */
  patchRsvp: (eventId: string, going: boolean, status: string) => () => void;
  groupEventsQ: { refetch?: () => unknown };
  setEvents: Parameters<typeof useGroupEventActions>[0]["setEvents"];
  thread: GroupCommentsThread;
  onClose: () => void;
  onOpenGroup: (groupId: string) => void;
  onOpenPlace: (areaId: string) => void;
  onViewProfile: (person: GroupEventPerson) => void;
  onInvite: () => void;
  onEdit: (draft: GroupEventEdit) => void;
  onReport: (report: GroupCommentsReport) => void;
  onFormCrew: (from: { name: string; private: boolean; people: GroupEventPerson[]; meId: 0; event: { title: string; date: string; areaId: string | null; areaName: string | null } }) => void;
  showToast: (text: string) => void;
  save: Parameters<typeof useGroupEventActions>[0]["save"];
}

const GROUP_EVENT_PILL: CSSProperties={minHeight:36,padding:"8px 16px",borderRadius:18,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"};
const GROUP_EVENT_REPEATS: Record<string, string>={weekly:"weekly",biweekly:"every 2 weeks"};
/** Noon, so no time zone moves the day. null when the date cannot be read. */
const groupEventDay=(date: string)=>{const t=new Date(String(date||"")+"T12:00:00");return isNaN(t.getTime())?null:t;};

/* ONE EVENT, over the group it belongs to: when and where, who is going, RSVP, and for its host the tools to run it.
   What each button changes is lib/useGroupEventActions.js. */
export default function GroupEventPage({ev,groupId,groupEvents,group,joined,moderatorIds,groupVis,uid,groupPerson,patchRsvp,groupEventsQ,setEvents,thread,onClose,onOpenGroup,onOpenPlace,onViewProfile,onInvite,onEdit,onReport,onFormCrew,showToast,save}: GroupEventPageProps){
  const person=(id: GroupEventId)=>id===0?ME as GroupEventPerson:groupPerson(id);
  const host=person(ev.hostId);
  const isHost=ev.hostId===0;
  /* THE GROUP'S OWNER AND MODERATORS RUN ITS EVENTS TOO (owner 2026-12-24): the database has let them cancel any event
     since 0230, and only the host was ever offered it. */
  const meId=group&&group._db?uid:0;
  const isOrganizer=!!group&&joined&&((moderatorIds||group.moderatorIds||[]).indexOf(meId as GroupEventId)>=0||group.ownerId===meId);

  const going=ev.going||[];
  const goingPeople=going.map(person).filter((x): x is GroupEventPerson=>!!x);
  const meGoing=going.indexOf(0)>=0;
  const capacity=ev.capacity||0;
  const spotsLeft=capacity-going.length;
  const isFull=!!capacity&&spotsLeft<=0;
  /* THE WAITLIST (0621) */
  const waitlist=ev.waitlist||[];
  const myPlace=waitlist.indexOf(0)+1;

  /* A PAST EVENT TAKES NO RSVP AND NO INVITE: from the day after its date, the page says it ended and offers neither. */
  const daysAway=daysUntil(ev.date) as number | null;
  const isPast=daysAway!==null&&daysAway<0;
  const day=groupEventDay(ev.date);
  const dayInWords=day?day.toLocaleDateString(DLOCALE,{weekday:"long",month:"long",day:"numeric"}):String(ev.date||"");
  const later=seriesLater(groupEvents,ev) as GroupEventRecord[];

  const actions=useGroupEventActions({uid,groupId,ev,groupEventsQ,setEvents,showToast,save,onGone:onClose});
  const rsvp=(go: boolean)=>actions.setGoing(go,isFull&&!meGoing,patchRsvp);
  const quietPill: CSSProperties={...GROUP_EVENT_PILL,border:"1px solid "+C.border,background:C.surface,color:C.text};

  const rsvpButton=()=>{
    if(isPast)return <div role="status" style={{fontSize:13,fontWeight:700,color:C.textMuted,padding:"8px 0"}}>{meGoing?"This event has ended · you went":"This event has ended"}</div>;
    if(meGoing)return <button onClick={()=>rsvp(false)} style={{...GROUP_EVENT_PILL,border:"1px solid "+C.green,background:C.greenBg,color:C.green}}>{"✓ You’re going"}</button>;
    if(myPlace)return <button onClick={()=>rsvp(false)} aria-label={"You’re number "+myPlace+" on the waitlist. Leave the waitlist"} style={quietPill}>{"#"+myPlace+" on the waitlist · Leave"}</button>;
    if(isFull&&ev._db)return <button onClick={()=>rsvp(true)} style={quietPill}>Join the waitlist</button>;
    if(isFull)return <button disabled style={{...quietPill,cursor:"default",color:C.textMuted}}>Event full</button>;
    return <button onClick={()=>rsvp(true)} style={{...GROUP_EVENT_PILL,border:"none",...SOLID_FILL(C),color:C.onSolid}}>RSVP — I’m going</button>;
  };

  return <PopupFrame C={C} kind="page" z={795} role="dialog" aria-modal="true" aria-label="Event"><div style={{maxWidth:520,margin:"0 auto",minHeight:"100%"}}>
    <div style={{position:"sticky",top:0,zIndex:2,background:C.bg,borderBottom:"1px solid "+C.borderLight,padding:"12px 16px",display:"flex",alignItems:"center",gap:12}}>
      <button title="Back" onClick={onClose} aria-label="Back" style={POP_BACK}>{"←"}</button>
      <span style={{fontSize:13,fontWeight:700,color:C.textSub,...knotHead(C.brand)}}>Event</span>
    </div>
    <div style={{padding:"16px 16px 32px"}}>
      <div style={{display:"flex",gap:12,marginBottom:16}}>
        <div aria-hidden="true" style={{flexShrink:0,width:58,borderRadius:12,border:"1px solid "+C.border,background:C.surface,textAlign:"center",padding:"8px 0"}}>
          <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.5}}>{day?day.toLocaleDateString(DLOCALE,{month:"short"}):""}</div>
          <div style={{fontSize:24,fontWeight:800,color:C.text,lineHeight:1.15}}>{day?day.getDate():""}</div>
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:19,fontWeight:800,lineHeight:1.2}}>{ev.title}</div>
          {group?<div {...clickable(()=>onOpenGroup(group.id))} style={{fontSize:12,color:C.blue,fontWeight:700,marginTop:4,cursor:"pointer"}}>{group.name+" ›"}</div>:null}
        </div>
      </div>

      <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
        <div style={{fontSize:13,color:C.textSub}}>{dayInWords+(ev.time?" · "+ev.time:"")}</div>
        {ev.areaId?<GroupEventPlace areaId={ev.areaId} areaName={ev.areaName||null} date={ev.date} ahead={!isPast} onOpenPlace={()=>{if(ev.areaId)onOpenPlace(ev.areaId);}}/>:null}
        {ev.location?<div style={{fontSize:13,color:C.textSub}}>{(ev.areaId?"Meet at ":"")+ev.location}</div>:null}
        {host?<div {...clickable(()=>{if(host.id!==0)onViewProfile(host);})} style={{display:"flex",alignItems:"center",gap:8,cursor:host.id!==0?"pointer":"default"}}><Av src={host.avatar} size={24}/><span style={{fontSize:13,color:C.textSub}}>{"Hosted by "+(host.id===0?"you":host.name)}</span></div>:null}
        {ev.repeat?<div style={{fontSize:12,color:C.textMuted}}>{"↻ Repeats "+(GROUP_EVENT_REPEATS[ev.repeat]||"monthly")}</div>:null}
      </div>

      <div style={{marginBottom:16,padding:"12px 0 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:capacity?8:0}}>
          <span style={{fontSize:13,fontWeight:700}}>{going.length+(capacity?" of "+capacity:"")+(isPast?" went":" going")+(waitlist.length&&!isPast?" · "+waitlist.length+" on the waitlist":"")}</span>
          {capacity&&!isPast?<span style={{fontSize:12,color:C.textMuted,fontWeight:700}}>{isFull?"Full":spotsLeft+(spotsLeft===1?" spot left":" spots left")}</span>:null}
        </div>
        {capacity?<div style={{height:6,borderRadius:3,background:C.borderLight,overflow:"hidden"}}><div style={{height:"100%",width:Math.min(100,Math.round(going.length/capacity*100))+"%",background:C.blue}}/></div>:null}
      </div>

      {/* FORM A CREW FROM WHO'S GOING: a big meetup becomes rope teams. Offered to someone going, before the day is over, once anyone else is going; the crew takes the event's day and place. */}
      {meGoing&&!isPast&&group&&goingPeople.some(x=>x!==ME&&x.id!==0)?<button onClick={()=>onFormCrew({name:group.name||"this group",private:groupVisOf(group,groupVis)==="private",people:goingPeople,meId:0,event:{title:ev.title,date:ev.date,areaId:ev.areaId||null,areaName:ev.areaName||null}})} style={{width:"100%",minHeight:44,marginBottom:12,padding:"12px 16px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"}}>{"Form a crew from who’s going"}</button>:null}

      <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:16}}>
        {rsvpButton()}
        {joined&&!isPast?<button onClick={onInvite} style={{...quietPill,alignSelf:"center"}}>+ Invite</button>:null}
        {isHost?<button onClick={()=>onEdit({editId:ev.id,editDb:!!ev._db,groupId,title:ev.title||"",date:ev.date||"",time:ev.time||"",areaId:ev.areaId||null,areaName:ev.areaName||null,location:ev.location||"",desc:ev.desc||"",capacity:ev.capacity?String(ev.capacity):"",laterIds:later.map(e=>e.id),allLater:false})} style={quietPill}>Edit</button>:null}
        {isHost||(isOrganizer&&!isPast)?<button onClick={()=>actions.cancelEvent(isHost,isPast)} style={{...GROUP_EVENT_PILL,border:"1px solid "+C.red,background:C.redBg,color:C.red}}>Cancel event</button>:null}
      </div>

      {(isHost||(isOrganizer&&later.length>0&&!isPast))&&ev.seriesId&&ev.repeat?<GroupEventSeries ev={ev} repeat={ev.repeat} series={groupEvents.filter(e=>e.seriesId===ev.seriesId)} laterCount={later.length} isHost={isHost} onExtend={actions.extendSeries} onCancelRest={()=>actions.cancelSeriesFrom(later)}/>:null}

      {/* SHARE AN EVENT: the message carries what a stranger needs -- what, when, where, which group -- because the event itself is members-only (RLS): the link opens the group, and the event once they join. A private group's link opens nothing for an outsider, so it offers + Invite only. */}
      {group&&!isPast&&groupVisOf(group,groupVis)!=="private"?<GroupEventSection title="Share this event">{shareVia(group)}</GroupEventSection>:null}

      {/* THE EVENT'S OWN THREAD (0621): logistics -- running late, who has a 70m, a carpool -- with the event, not buried in the group's Discussion. */}
      {ev._db&&joined?<GroupEventSection title="About this event"><GroupComments thread={thread} targetId={"ge_"+ev.id} maxShown={3} groupId={groupId} canModerate={isOrganizer} canReport={!!group} onReport={onReport} onViewProfile={x=>onViewProfile(x as GroupEventPerson)}/></GroupEventSection>:null}

      {isHost&&goingPeople.length?<div style={{marginBottom:16}}>
        <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.4,marginBottom:8}}>Who’s going</div>
        <div style={{fontSize:12,color:C.textMuted,margin:"-4px 0 8px"}}>Only you, as the host, see these names. The rest of the group sees the count and a few photos.</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
          <FirstFew items={goingPeople} first={12} noun="people">{x=><div key={x.id} {...clickable(()=>{if(x.id!==0)onViewProfile(x);})} style={{display:"inline-flex",alignItems:"center",gap:8,background:C.surface,border:"1px solid "+C.border,borderRadius:20,padding:"3px 12px 3px 3px",cursor:x.id!==0?"pointer":"default"}}><Av src={x.avatar} size={22}/><span style={{fontSize:12,fontWeight:700}}>{x.id===0?"You":x.name.split(" ")[0]}</span></div>}</FirstFew>
        </div>
      </div>:null}

      {ev.desc?<GroupEventSection title="Details"><p style={{fontSize:14,color:C.text,lineHeight:1.6,margin:0,whiteSpace:"pre-wrap"}}>{ev.desc}</p></GroupEventSection>:null}
    </div>
  </div></PopupFrame>;

  function shareVia(g: GroupEventPageGroup){
    const link=appLink("group="+encodeURIComponent(g.id)+"&event="+encodeURIComponent(String(ev.id)));
    const where=(ev.areaName?" · "+ev.areaName:"")+(ev.location?" · "+(ev.areaName?"Meet at ":"")+ev.location:"");
    const text=ev.title+" — "+dayInWords+(ev.time?" · "+ev.time:"")+where+"\nWith "+g.name+" on ClimbMatch. Join the group and RSVP: "+link;
    return <ShareVia title={ev.title} text={text} link={link} onToast={showToast} facebook/>;
  }
}

function GroupEventSection({title,children}: {title: string; children: ReactNode}){
  return <div style={{marginBottom:16}}>
    <div style={{marginBottom:8,fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{title}</div>
    {children}
  </div>;
}

interface GroupEventSeriesProps {
  ev: GroupEventRecord;
  repeat: string;
  /** Every event of the series that is still on the calendar. */
  series: GroupEventRecord[];
  laterCount: number;
  isHost: boolean;
  onExtend: (last: GroupEventRecord, dates: string[], runsTo: string) => void;
  onCancelRest: () => void;
}
/* THE HOST'S SERIES TOOLS (owner 2026-11-19). A series is a fixed run of separate events, so it RUNS OUT: this says how
   many are left and when the last one is, adds the next round after the last date (lib/eventSeries.js, the create
   form's own date rule), and cancels this event with every later one in one confirm. */
function GroupEventSeries({ev,repeat,series,laterCount,isHost,onExtend,onCancelRest}: GroupEventSeriesProps){
  const last=series.slice().sort((a,b)=>a.date<b.date?-1:1)[series.length-1]||ev;
  const inWords=(date: string)=>{const t=groupEventDay(date);return t?t.toLocaleDateString(DLOCALE,{month:"short",day:"numeric",year:"numeric"}):String(date);};
  const next=seriesExtension(series.map(e=>e.date),repeat,localYmd());
  const runsTo=next.length?inWords(next[next.length-1]):"";
  const button: CSSProperties={minHeight:44,padding:"8px 16px",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",border:"1px solid "+C.border,background:C.card,color:C.text};
  return <div style={{background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:16}}>
    <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.4,marginBottom:8}}>This series</div>
    <div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginBottom:12}}>{laterCount?laterCount+" more after this one. The last is "+inWords(last.date)+", and the series ends there unless you add more.":"This is the last event in the series. It ends here unless you add more."}</div>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
      {isHost&&next.length?<button onClick={()=>onExtend(last,next,runsTo)} style={button}>{"Add "+next.length+" more, to "+runsTo}</button>:null}
      {laterCount?<button onClick={onCancelRest} style={{...button,border:"1px solid "+C.red,background:C.redBg,color:C.red}}>{"Cancel this and the "+laterCount+" after it"}</button>:null}
    </div>
  </div>;
}
