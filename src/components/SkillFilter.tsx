import { C, SKILLS } from "../../ClimbMatchCore.jsx";
import type { SkillNeed } from "../../lib/disciplineSkills.js";

export interface SkillFilterProps {
  /** The skills on offer: the picked discipline's, or on a route's Find tab the route's own (skillNeedFor). Null = no discipline yet. */
  need: SkillNeed | null;
  picked: string[];
  onToggle: (key: string) => void;
}

const skillNames: Record<string, { label: string } | undefined> = SKILLS;

/** SKILLS in Find's Filters panel (owner, 2026-12-24, from an approved mockup): the buttons follow the discipline, and a climber must list EVERY one picked. */
export default function SkillFilter({ need, picked, onToggle }: SkillFilterProps) {
  return <div role="group" aria-label="Filter by skill" data-skill-filter="" style={{marginBottom:12}}>
    <div style={{fontSize:12,color:C.label,marginBottom:8,fontWeight:700,textTransform:"uppercase"}}>{need?need.title:"Skills"}</div>
    {need?<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:8}}>{need.keys.map(function(k){const on=picked.includes(k);return <button key={k} type="button" aria-pressed={on} onClick={function(){onToggle(k);}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:on?C.text:C.textMuted,fontSize:12,cursor:"pointer",fontWeight:on?"700":"400"}}>{(skillNames[k]?.label||k).replace(/\s*\(.*\)$/,"")}</button>;})}</div>:null}
    <div style={{fontSize:12,color:C.textMuted,lineHeight:1.5}}>{!need?"Pick a discipline above to filter by skill.":picked.length?"Shows climbers who list every skill you pick. Climbers who haven’t listed them are hidden.":"Pick one or more. None picked shows everyone."}</div>
  </div>;
}
