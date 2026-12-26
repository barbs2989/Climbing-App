import { noteBox } from "../../lib/accents.js";
import { paceBandOf } from "../../lib/paceBands.js";
import { C, uRateN, uRateUnit } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";

export interface SpeedProfileProps {
  /** Whose pace: `hikingSpeedFtHr` in ft/hr as stored. */
  climber: { hikingSpeedFtHr?: number | null };
  /** Your own profile: `override` is the typed value, and a blank pace says where to set it (Edit profile). */
  own?: boolean;
  /** Your typed trail gain rate (ft/hr), when you have set one. */
  override?: number | null;
}

/**
 * SPEED PROFILE on a profile: the trail/approach gain rate in the climber's units with a one-line reading of it, and an honest "not set" when there is
 * no pace — never a verdict on a number nobody supplied.
 */
export default function SpeedProfile({climber,own,override}: SpeedProfileProps){
  const selfReported=own&&override!=null;
  const hikingSpeed=(selfReported?override:climber.hikingSpeedFtHr)||0;
  return <div style={{padding:"12px 0 16px",borderBottom:"1px solid "+C.borderLight}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}><span style={{fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{/* Never " (logged GPS)": nothing derives a speed from a track. `gpxTrack` is only stored and read back, and hikingSpeedFtHr is a seed constant, a hash-derived filler for demo climbers, or this user's own typed override. The label promised a measurement the app has never taken, for every climber. No "(self-reported)" either (owner 2026-11-11: nothing a climber enters is labelled self-reported). */}{"SPEED PROFILE"}</span></div>{/* No pace on a new account is the honest state, not "Building fitness": every band below
      would be a verdict on a number nobody supplied, and uRateN(undefined) renders NaN. */}
  {hikingSpeed>0?<><div style={{...noteBox(C.green,C.surface),marginBottom:8}}><div style={{fontSize:18,fontWeight:700,color:C.green}}>{uRateN(hikingSpeed).toLocaleString()}</div><div style={{fontSize:12,color:C.textMuted,overflowWrap:"anywhere"}}>{uRateUnit()+" gain · Trail / Approach"}</div></div><div style={{fontSize:12,color:C.textSub}}>{(function(){const b=paceBandOf(hikingSpeed);const k=b?b[0]:"building",l=b?b[1]:"Building fitness";return k==="fast"?l+" — long alpine days":k==="moderate"?l+" — most objectives":l;})()}</div></>:<div style={{fontSize:12,color:C.textSub,lineHeight:1.45}}>{own?"Not set yet. Add your trail pace in Edit profile so partner matches and time estimates use your real pace.":"Not shared yet."}</div>}</div>;
}
