import { MONTHS_SHORT } from "../../lib/months.js";
import { C, SKILLS, VOUCH_RATING_LABEL, shortDate, vouchAvg, vouchRated } from "../../ClimbMatchCore.jsx";
import Av from "./Av.tsx";
import Bar from "./Bar.tsx";
import Lbl from "./Lbl.tsx";
import Stars from "./Stars.tsx";
import type { ReactNode } from "react";

/** A vouch as the profile shows it: who gave it, where, the per-skill ratings (`vouchRated` keeps the 1–5 ones) and the words. */
export interface Vouch {
  /** The vouch's row id and its voucher's account id, for a real vouch: what Hide and Report act on. */
  id?: string | null;
  fromId?: string | null;
  /** The receiver hid it (0640). Only the receiver is ever handed a hidden vouch. */
  hidden?: boolean;
  from: string;
  avatar?: string | null;
  route?: string | null;
  /** The catalog id of that climb, when the voucher picked it from the catalog; lets the card open it. */
  routeId?: string | null;
  /** "YYYY-MM" of the climb the vouch rests on (0640). With it the card reads "Climbed X together · Aug 2026"; an example climber's vouch has none and keeps its plain climb line. */
  climbMonth?: string | null;
  date?: string | null;
  wouldClimbAgain?: boolean;
  text?: string | null;
  /** Skill keys (`SKILLS`) the voucher ticked. */
  skills?: string[] | null;
  /** "YYYY-MM-DD" when the voucher says the two practiced the ticked skills together. */
  practicedOn?: string | null;
  ratings?: Record<string, number | string | null> | null;
}

export interface VouchCardProps {
  v: Vouch;
  /** Drawn under the card's words: the receiver's Hide / Show and a reader's Report. */
  actions?: ReactNode;
  /** The receiver hid this vouch: it is drawn dimmed, with a line saying nobody else sees it. */
  hidden?: boolean;
  /** Opens the climb the vouch names. Given only when there is one to open, so the line is a link only then. */
  onOpenRoute?: () => void;
}

/** One vouch on a profile: the voucher, the climb and date, the average stars, each rated skill as a bar, the words, and the skills ticked. */
export default function VouchCard({v,onOpenRoute,actions,hidden}: VouchCardProps){
  /* `SKILLS` keyed by skill id, for the ticked-skill chips' labels. Read HERE, at render time, never at module scope:
     core imports this component back, so a module-scope read of a core export runs before core has finished
     evaluating and throws "Cannot access … before initialization" in the production bundle (the 2026-10-23 outage). */
  const SKILL_LABELS: Record<string, { label?: string }> = SKILLS;
  const rated=vouchRated(v),avg=vouchAvg(v);
  /* "Aug 2026" from "2026-08", built from the two numbers so no time zone can move the month. */
  const _mo=v.climbMonth&&/^\d{4}-\d{2}$/.test(v.climbMonth)?MONTHS_SHORT[Number(v.climbMonth.slice(5,7))-1]+" "+v.climbMonth.slice(0,4):"";
  /* A real vouch names the climb it rests on and that climb's month (0640). An example climber's vouch has no month and keeps its plain climb line, drawn below with a pin. */
  const _climb=v.climbMonth?(v.route?"Climbed "+v.route+" together":"Climbed together")+(_mo?" · "+_mo:""):"";
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:12,border:`1px solid ${C.border}`}}>{hidden?<div style={{fontSize:12,fontWeight:700,color:C.amber,marginBottom:8}}>Hidden from your profile: other climbers don’t see this vouch or count it.</div>:null}<div style={{display:"flex",gap:12,alignItems:"flex-start",marginBottom:12}}><Av src={v.avatar} size={40}/><div style={{flex:1}}><div style={{fontWeight:700,fontSize:14}}>{v.from}</div>{/* The climb they did together. A one-tap or plain-words vouch names none, and used to print a bare pin; a climb picked from the catalog opens. */(_climb||v.route)?(v.route&&onOpenRoute?<button onClick={onOpenRoute} aria-label={"Open "+v.route} style={{display:"block",background:"transparent",border:"none",padding:0,margin:0,textAlign:"left",fontSize:12,color:C.blue,cursor:"pointer",textDecoration:"underline",textUnderlineOffset:2}}>{_climb?_climb:<Lbl s={"📍 "+v.route}/>}</button>:<div style={{fontSize:12,color:C.textMuted}}>{_climb?_climb:<Lbl s={"📍 "+v.route}/>}</div>):null}<div style={{fontSize:12,color:C.textMuted}}>{(v.climbMonth?"Vouched ":"")+shortDate(v.date)}</div></div><div style={{textAlign:"right"}}>{avg!=null?<Stars n={avg}/>:null}{v.wouldClimbAgain?<div style={{fontSize:12,color:C.blue,marginTop:2}}>✓ Would climb again</div>:null}</div></div>{rated.length?<div style={{display:"grid",gridTemplateColumns:"auto minmax(24px,1fr) auto",columnGap:8,rowGap:8,alignItems:"center",marginBottom:12}}>{rated.map(([k,val])=>[<span key={k+"l"} style={{fontSize:12,color:C.textMuted,lineHeight:1.3}}>{VOUCH_RATING_LABEL[k]||k}</span>,<div key={k+"b"}><Bar val={val} max={5} color={val>=4?C.green:val>=3?C.blue:C.amber} h={5}/></div>,<span key={k+"v"} style={{fontSize:12,color:C.textSub,textAlign:"right"}}>{val}</span>])}</div>:null}{v.text?<p style={{fontSize:14,color:C.textSub,lineHeight:1.7,margin:0,fontStyle:"italic"}}>"{v.text}"</p>:null}{v.skills&&v.skills.length?<div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:12}}>{v.practicedOn?<span style={{width:"100%",fontSize:12,fontWeight:700,color:C.green}}>{"Practiced together · "+shortDate(v.practicedOn)}</span>:null}{v.skills.map(k=><span key={k} style={{fontSize:12,fontWeight:600,background:C.surface,border:"1px solid "+C.border,color:C.text,padding:"3px 8px",borderRadius:20}}>{"✓ "+(SKILL_LABELS[k]?SKILL_LABELS[k].label:k)}</span>)}</div>:null}{actions?<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>{actions}</div>:null}</div>;
}
