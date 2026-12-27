import { useState } from "react";
import { C, SKILLS, skillKeyOf } from "../../ClimbMatchCore.jsx";
import type { SkillNeed } from "../../lib/disciplineSkills.js";
import { isPracticedMonth, practicedLabel } from "../../lib/skillPractice.js";

export interface DisciplineSkillsProps {
  /** The skills to look for: the searched discipline's, or on a route's Find tab the route's own (skillNeedFor). */
  need: SkillNeed;
  /** The skills this climber saved on their profile. UNDEFINED means not read yet, and draws nothing: unread is not "none listed". */
  skills?: string[] | null;
  /** The read failed: say so, never "none listed". */
  failed?: boolean;
  /** The month they say they last practiced each skill, {skillKey: "YYYY-MM"} (profiles.skill_practiced). Printed beside the skill; a skill with no month prints alone. */
  practiced?: Record<string, string> | null;
  /** Whether they list this discipline at all; when they do not, an empty skill list goes unsaid. */
  listsDisc: boolean;
}

const SHOWN = 3;
const labels: Record<string, { label: string } | undefined> = SKILLS;

/** THE SKILLS THAT MATTER FOR THE DISCIPLINE BEING SEARCHED, or for the route whose Find tab this is, on a climber's card (owner, 2026-12-24, from an approved mockup). What climbers say about themselves, so it always reads "self-reported"; it scores nothing. Skills picked under Filters come first. */
export default function DisciplineSkills({ need, skills, failed, listsDisc, practiced }: DisciplineSkillsProps) {
  const [open, setOpen] = useState(false);
  const read = Array.isArray(skills);
  if (!read && !failed) return null;
  const have = new Set((skills || []).map(skillKeyOf));
  const mine = need.keys.filter((k) => have.has(k));
  if (read && !mine.length && !listsDisc && !need.route) return null;
  const more = mine.length - SHOWN;
  return <div data-discipline-skills="" style={{borderTop:"1px solid "+C.borderLight,paddingTop:12,marginBottom:12}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",minHeight:20,marginBottom:8}}>
      <div style={{fontSize:12}}><span style={{fontWeight:700,color:C.text}}>{need.title}</span><span style={{color:C.textMuted}}>{" · self-reported"}</span></div>
      {more>0?<button type="button" onClick={function(){setOpen(function(o){return !o;});}} aria-expanded={open} style={{minHeight:44,margin:"-12px -8px -12px 0",padding:"0 8px",background:"none",border:"none",color:C.blue,fontFamily:"inherit",fontSize:12,fontWeight:700,cursor:"pointer",flexShrink:0}}>{open?"Show fewer":"+"+more+" more"}</button>:null}
    </div>
    {mine.length?<div style={{display:"flex",flexWrap:"wrap",gap:8}}>{(open?mine:mine.slice(0,SHOWN)).map(function(k){const ym=practiced?practiced[k]:null;const when=isPracticedMonth(ym)?practicedLabel(ym):"";/* The part in brackets ("cams & nuts") is for the profile's own list; the card has room for the name. */return <span key={k} style={{fontSize:12,fontWeight:600,color:C.text,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"4px 8px"}}>{(labels[k]?.label||k).replace(/\s*\(.*\)$/,"")}{/* LAST PRACTICED (owner, 2026-12-26: "what does last practiced skill actually do in the app?"): until now the month a climber gave showed on their profile only. Here is where a partner weighs the skill, so it prints beside it: the month alone, self-reported like the skill, coloured and scored by nothing. */when?<span data-skill-practiced="" style={{fontWeight:500,color:C.textMuted}}>{" · "+when}</span>:null}</span>;})}</div>
      :<div style={{fontSize:12,color:failed&&!read?C.amber:C.textSub,lineHeight:1.45}}>{failed&&!read?"Couldn’t load their skills.":need.route?"None of these listed yet. Ask before you climb together.":"None listed yet. Ask before you climb together."}</div>}
  </div>;
}
