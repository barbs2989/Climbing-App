import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { C } from "../../ClimbMatchCore.jsx";

export interface PushAskCardProps {
  /** "ask": this browser can take pushes — Turn on calls the browser's prompt. "home-screen": an iPhone in a Safari tab,
   *  where pushes need the site added to the Home Screen first, so the card says how instead. */
  variant: "ask" | "home-screen";
  /** The browser prompt or the subscription write is in flight. */
  busy?: boolean;
  onTurnOn: () => void;
  /** "Not now": hidden for 30 days (lib/push.js snoozeAsk). */
  onLater: () => void;
  /** Stacking order: App passes one below the toast, so the outcome toast stays readable over the card. */
  z?: number;
}

/* THE APP'S OWN ASK, BEFORE THE BROWSER'S (owner, 2026-12-02, decision 4).

   A browser shows its notification prompt ONCE: a "Block" there can only be undone in the browser's settings, so
   asking at the wrong moment loses push for good. App shows this card right after a climber does something that
   expects a reply — a friend request, a crew started or asked to join, a message, a day proposed — and only this
   card's Turn on (or Settings › Notifications) calls the browser.

   Not a dialog: it covers nothing that matters for long and is dismissed in one tap, so it sits at the bottom like
   the policy notice, without that notice's space reservation (check:bottom-panels declares it as dismissible). */
export default function PushAskCard({variant,busy,onTurnOn,onLater,z}: PushAskCardProps){
  const btn={flex:"1 1 auto",padding:"12px 12px",borderRadius:12,fontSize:13,fontWeight:700,cursor:busy?"default":"pointer"} as const;
  return <div role="region" aria-label="Phone notifications" aria-live="polite" style={{position:"fixed",left:0,right:0,bottom:"calc(72px + env(safe-area-inset-bottom))",zIndex:z,maxWidth:496,margin:"0 auto",boxSizing:"border-box",background:C.surface,border:"1px solid "+C.border,borderRadius:12,boxShadow:"0 10px 40px rgba(0,0,0,0.45)",padding:"16px 16px"}}>
    <div style={{fontSize:14.5,fontWeight:700,color:C.text,marginBottom:4}}>Get a buzz when someone replies?</div>
    {variant==="ask"
      ?<div style={{fontSize:12.5,color:C.textSub,lineHeight:1.5,marginBottom:12}}>Messages, crew invites, a day to confirm and friend requests, on this device, even with ClimbMatch closed. Choose which kinds in Settings › Notifications.</div>
      :<div style={{fontSize:12.5,color:C.textSub,lineHeight:1.5,marginBottom:12}}>On iPhone, notifications need ClimbMatch on your Home Screen. Tap Share at the bottom of Safari, then Add to Home Screen. Open it from there and turn notifications on in Settings › Notifications.</div>}
    <div style={{display:"flex",gap:8}}>
      <button disabled={busy} onClick={onLater} style={{...btn,border:"1px solid "+C.border,background:C.card,color:C.text}}>Not now</button>
      {variant==="ask"?<button disabled={busy} onClick={onTurnOn} style={{...btn,border:"1px solid rgba(0,0,0,0.22)",...SOLID_FILL(C),color:C.onSolid,opacity:busy?0.6:1}}>{busy?"Turning on…":"Turn on"}</button>:null}
    </div>
  </div>;
}
