import { useState } from "react";
import type { CSSProperties } from "react";
import { C, FALLBACK_COVER, climberLine, crewAskedToJoin, crewIsFull, crewMax, crewMayInvite, crewSize, mtnOf, onImgErr, pubFirst, pubName } from "../../ClimbMatchCore.jsx";
import { knotMark } from "../../lib/accents.js";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { clickable } from "../../lib/clickable";
import type { Climb } from "../types/app.ts";
import Av from "./Av.tsx";

type CrewInviteId = string | number;
interface CrewInviteClimber { id: CrewInviteId; name: string; avatar?: string; online?: boolean; [k: string]: unknown }
interface CrewInviteRoute extends Pick<Climb, "id" | "name" | "grade"> { cover?: string }
interface CrewInviteCrew { id: CrewInviteId; routeId?: CrewInviteId | null; members: Array<{ climberId: CrewInviteId; status?: string }>; [k: string]: unknown }
export interface CrewInvitePromptProps {
  climber: CrewInviteClimber;
  route: CrewInviteRoute;
  /** Your crews that are still ahead. */
  crews: CrewInviteCrew[];
  /** false: refused, and said; the prompt stays open under the toast. */
  addToCrew: (crewId: CrewInviteId, note: string) => unknown;
  /** Starts a crew for this climb with them invited. */
  startCrew: (note: string) => void;
  /** Opens the crew they are already in or have asked to join. */
  goToCrew: (crewId: CrewInviteId) => void;
  onClose: () => void;
}

/* "CLIMB THIS TOGETHER?": invite one climber for one climb, into the crew you already have for it or a new one. */
export default function CrewInvitePrompt({climber,route,crews,addToCrew,startCrew,goToCrew,onClose}: CrewInvitePromptProps){
  const [note,setNote]=useState("");
  const first=pubFirst(climber);
  /* a crew you can invite into, else one they are already on; somebody else's crew you joined is not one you can add
     them to (crewMayInvite) */
  const forThisClimb=crews.filter(c=>c.routeId===route.id);
  const crew=forThisClimb.find(c=>crewMayInvite(c))||forThisClimb.find(c=>(c.members||[]).some(m=>m.climberId===climber.id));
  const seat=crew&&crew.members.find(m=>m.climberId===climber.id);
  const most=crewMax(route);
  const start=()=>{startCrew(note);onClose();};
  const main: CSSProperties={flex:1.3,padding:"12px",border:"none",borderRadius:8,fontSize:14,fontWeight:700,cursor:"pointer"};
  const solid: CSSProperties={...main,...SOLID_FILL(C),color:C.onSolid};
  const plainLine: CSSProperties={fontSize:13,color:C.textSub,lineHeight:1.6,marginBottom:16};

  /* what there is to say and do: they are in it, it is full, it has room, or there is no crew yet */
  const state=!crew?"none":seat?"in":crewIsFull(crew,climber.id)?"full":"room";
  const line=()=>{
    if(!crew)return <div style={plainLine}>{first+" gets an invite and joins the crew when they accept. You stay the organizer — crews for this climb cap at "+most+" climbers."}</div>;
    if(seat)return <div style={plainLine}>{crewAskedToJoin(crew,climber.id)?first+" has asked to join your crew for this climb — accept or decline them there.":seat.status==="invited"?first+" already has your invite to the crew for this climb.":first+" is already in your crew for this climb."}</div>;
    if(state==="full")return <div style={{fontSize:13,color:C.amber,lineHeight:1.6,marginBottom:16,background:C.amberBg,borderRadius:12,padding:"12px 12px"}}>{"Your crew for this climb is full — "+(crew.cap||most)+" climbers max. You can still start a separate crew."}</div>;
    return <div style={plainLine}><span style={{color:C.green,fontWeight:600}}>{"You already have a crew for this climb — "+crewSize(crew)+"/"+(crew.cap||most)+" climbers. "}</span>{"Add "+first+" to it instead of starting a second one?"}</div>;
  };
  const mainButton=()=>{
    if(!crew)return <button onClick={start} style={solid}>Send invite</button>;
    if(state==="in")return <button onClick={()=>{onClose();goToCrew(crew.id);}} style={solid}>Go to crew</button>;
    if(state==="full")return <button onClick={start} style={solid}>Start a separate crew</button>;
    return <button onClick={()=>{if(addToCrew(crew.id,note)!==false)onClose();}} style={{...main,background:C.green,color:C.onBright}}>{"Add "+first+" to crew"}</button>;
  };

  return <div onClick={onClose} role="dialog" aria-label="Create or join a crew" aria-modal="true" style={{position:"fixed",inset:0,background:C.scrimStrong,zIndex:1200,display:"flex",alignItems:"center",justifyContent:"center",padding:"16px"}}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.surface,borderRadius:16,width:"100%",maxWidth:420,border:"1px solid "+C.border,overflow:"hidden"}}>
      <div style={{padding:"16px 16px",borderBottom:"1px solid "+C.border,fontSize:16,fontWeight:700,display:"flex",alignItems:"center",gap:8}}><span aria-hidden="true" style={knotMark(C.brand)}/>{crew?"Add to your crew":"Form a crew"}</div>
      <div style={{padding:"16px 16px"}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
          <Av src={climber.avatar} size={44} online={climber.online}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:16,fontWeight:700}}>{pubName(climber)}</div>
            <div style={{fontSize:12,color:C.textMuted}}>{climberLine(climber)}</div>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,background:C.card,borderRadius:12,padding:"8px 12px",marginBottom:12,border:"1px solid "+C.border}}>
          <img loading="lazy" decoding="async" src={route.cover} className="cover-x" alt="" onError={onImgErr(FALLBACK_COVER)} style={{width:34,height:34,borderRadius:8,objectFit:"cover",flexShrink:0}}/>
          <div style={{minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700}}>{route.name}</div>
            <div style={{fontSize:12,color:C.textMuted}}>{[mtnOf(route),route.grade].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        {line()}
        {seat?null:<div style={{marginBottom:12}}>
          <div style={{fontSize:12,color:C.textMuted,fontWeight:600,marginBottom:4}}>Add a note (optional)</div>
          <textarea aria-label="Add a note (optional)" value={note} onChange={e=>setNote(e.target.value)} placeholder={"Say hi to "+first+" — share timing or your experience on the grade"} rows={2} style={{width:"100%",resize:"none",padding:"8px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.card,color:C.text,fontSize:13,outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}/>
        </div>}
        <div style={{display:"flex",gap:12}}>
          <button onClick={onClose} style={{flex:1,padding:"12px",background:C.card,color:C.textSub,border:"1px solid "+C.border,borderRadius:8,fontSize:14,fontWeight:700,cursor:"pointer"}}>Cancel</button>
          {mainButton()}
        </div>
        {state==="room"?<div {...clickable(start)} style={{textAlign:"center",marginTop:12,fontSize:12,color:C.textMuted,cursor:"pointer"}}>Start a separate crew instead</div>:null}
      </div>
    </div>
  </div>;
}
