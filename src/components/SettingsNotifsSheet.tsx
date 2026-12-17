import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { C, SL } from "../../ClimbMatchCore.jsx";
import { POP_BACK } from "../../lib/popupChrome.js";
import { saveNotifPrefs } from "../../lib/notif-pref";

/* settingsNotifsOpen&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export interface SettingsNotifsSheetProps {
  /** Which notification kinds are switched on, keyed by kind. */
  notifPrefs: Record<string, boolean>;
  setNotifPrefs: Dispatch<SetStateAction<Record<string, boolean>>>;
  setSettingsNotifsOpen: Dispatch<SetStateAction<boolean>>;
  /** This device's phone notifications (lib/push.js usePush). Nothing is drawn for them until `allowed` (the 0562 rollout allow-list). */
  push: PushState;
  /** The browser prompt or the subscription write is in flight. */
  pushBusy: boolean;
  onPushOn: () => void;
  onPushOff: () => void;
  /** Read the push settings again, after a failed read (`push.failed`). */
  onPushRetry: () => unknown;
}
export interface PushState { ready: boolean; allowed: boolean; failed?: boolean; key: string | null; on: boolean; permission: string; support: string }
export default function SettingsNotifsSheet({notifPrefs,setNotifPrefs,setSettingsNotifsOpen,push,pushBusy,onPushOn,onPushOff,onPushRetry}: SettingsNotifsSheetProps){
  return <div onClick={()=>setSettingsNotifsOpen(false)} onKeyDown={e=>{if(e.key==="Escape")setSettingsNotifsOpen(false);}} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Notifications" style={{position:"fixed",inset:0,background:C.bg,zIndex:1250,overflowY:"auto",overscrollBehavior:"contain",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}}><div onClick={e=>e.stopPropagation()} style={{minHeight:"100%"}}><div style={{position:"sticky",top:0,background:C.surface,borderBottom:"1px solid "+C.border,padding:"calc(12px + env(safe-area-inset-top)) 16px 12px",display:"flex",alignItems:"center",gap:12,zIndex:2}}><button title="Back" aria-label="Back" onClick={()=>setSettingsNotifsOpen(false)} style={POP_BACK}>{"←"}</button><div style={{fontSize:15,fontWeight:700}}>Notifications</div></div><div style={{padding:"16px 16px 40px"}}>{/* on: a device still registered when the rollout was closed again (push_open off) keeps its switch, so it can be turned off */}{push.ready&&(push.allowed||push.failed||push.on)&&push.support!=="unsupported"?<PhoneRow push={push} busy={pushBusy} onOn={onPushOn} onOff={onPushOff} onRetry={onPushRetry}/>:null}<div style={{marginBottom:16}}><SL>Notifications</SL>{[["crew","Crew updates","Messages, crew invites, a day to confirm, members joining, how it went"],["conditions","Condition reports","Someone reports conditions on a climb you logged"],["objectives","Your objectives","Someone logs a climb you saved, one you didn’t send is back in season, or a target day you set has passed"],["requests","Requests & vouches","Friend / crew requests and vouches"],["discussion","Discussion","Replies to you, @mentions, and new comments where you posted"]].map(function(o){const on=notifPrefs[o[0]];return <div key={o[0]} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,background:C.card,borderRadius:12,padding:"12px 12px",border:"1px solid "+C.border,marginBottom:8}}><div style={{minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>{o[1]}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:1,lineHeight:1.35}}>{o[2]}</div></div><button onClick={function(){setNotifPrefs(function(p){const n=Object.assign({},p);n[o[0]]=!p[o[0]];saveNotifPrefs(n);return n;});}} aria-label={"Toggle "+o[1]} role="switch" aria-checked={on} style={{flexShrink:0,position:"relative",width:46,height:26,borderRadius:13,border:"none",background:on?C.green:C.border,cursor:"pointer"}}><span style={{position:"absolute",top:3,left:on?23:3,width:20,height:20,borderRadius:"50%",background:C.onSolid}}/></button></div>;})}</div></div></div></div>;
}

/* PHONE NOTIFICATIONS on THIS device (0562, owner 2026-12-02). The category switches below decide WHAT a climber hears
   about, in the bell and on the phone alike; this one decides whether this device buzzes at all. Per device, because
   it is this browser's subscription: turning it on on a laptop says nothing about the phone. */
function PhoneRow({push,busy,onOn,onOff,onRetry}:{push:PushState;busy:boolean;onOn:()=>void;onOff:()=>void;onRetry:()=>unknown}){
  const [checking,setChecking]=useState(false);
  const box={background:C.card,borderRadius:12,padding:"12px 12px",border:"1px solid "+C.border,marginBottom:8} as const;
  if(push.failed) return <div style={{marginBottom:16}}><SL>Phone notifications</SL><div style={{...box,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div style={{minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Couldn’t check phone notifications</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2,lineHeight:1.45}}>Check your connection and try again.</div></div><button disabled={checking} onClick={function(){setChecking(true);Promise.resolve(onRetry()).finally(function(){setChecking(false);});}} style={{flexShrink:0,minHeight:44,opacity:checking?0.6:1,padding:"0 14px",borderRadius:10,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:checking?"default":"pointer"}}>{checking?"Checking…":"Try again"}</button></div></div>;
  if(push.support==="home-screen") return <div style={{marginBottom:16}}><SL>Phone notifications</SL><div style={box}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Add ClimbMatch to your Home Screen first</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2,lineHeight:1.45}}>On iPhone, notifications only reach ClimbMatch from the Home Screen. In Safari tap Share, then Add to Home Screen, open ClimbMatch from there and come back to this page.</div></div></div>;
  if(push.permission==="denied") return <div style={{marginBottom:16}}><SL>Phone notifications</SL><div style={box}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Blocked in this browser</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2,lineHeight:1.45}}>Notifications for ClimbMatch were turned off in this browser’s settings. Allow them for this site there, then come back here.</div></div></div>;
  const on=push.on;
  return <div style={{marginBottom:16}}><SL>Phone notifications</SL><div style={{...box,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div style={{minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>On this device</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:1,lineHeight:1.35}}>A buzz for messages, invites and requests, even with ClimbMatch closed</div></div><button disabled={busy} onClick={on?onOff:onOn} aria-label="Phone notifications on this device" role="switch" aria-checked={on} style={{flexShrink:0,position:"relative",width:46,height:26,borderRadius:13,border:"none",background:on?C.green:C.border,cursor:busy?"default":"pointer",opacity:busy?0.6:1}}><span style={{position:"absolute",top:3,left:on?23:3,width:20,height:20,borderRadius:"50%",background:C.onSolid}}/></button></div></div>;
}
