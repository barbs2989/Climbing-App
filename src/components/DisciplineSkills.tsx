import { useState } from "react";
import { C, SKILLS, skillKeyOf } from "../../ClimbMatchCore.jsx";
import { discLabel } from "../../lib/discLabels.js";
import { skillsForDiscipline } from "../../lib/disciplineSkills.js";

export interface DisciplineSkillsProps {
  /** The discipline Find is searching (never "All"). */
  disc: string;
  /** The skills this climber saved on their profile. UNDEFINED means not read yet, and draws nothing: unread is not "none listed". */
  skills?: string[] | null;
  /** The read failed: say so, never "none listed". */
  failed?: boolean;
  /** Whether they list this discipline at all; when they do not, an empty skill list goes unsaid. */
  listsDisc: boolean;
}

const SHOWN = 3;
const labels: Record<string, { label: string } | undefined> = SKILLS;

/** THE SKILLS THAT MATTER FOR THE DISCIPLINE BEING SEARCHED, on a climber's card in Find (owner, 2026-12-24, from an approved mockup). What climbers say about themselves, so it always reads "self-reported"; it filters and scores nothing. */
export default function DisciplineSkills({ disc, skills, failed, listsDisc }: DisciplineSkillsProps) {
  const [open, setOpen] = useState(false);
  const read = Array.isArray(skills);
  if (!read && !failed) return null;
  const mine = read ? skillsForDiscipline(disc, skills.map(skillKeyOf)) : [];
  if (read && !mine.length && !listsDisc) return null;
  const more = mine.length - SHOWN;
  return <div data-discipline-skills="" style={{borderTop:"1px solid "+C.borderLight,paddingTop:10,marginBottom:12}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",minHeight:20,marginBottom:7}}>
      <div style={{fontSize:12}}><span style={{fontWeight:700,color:C.text}}>{discLabel(disc)+" skills"}</span><span style={{color:C.textMuted}}>{" · self-reported"}</span></div>
      {more>0?<button type="button" onClick={function(){setOpen(function(o){return !o;});}} aria-expanded={open} style={{minHeight:44,margin:"-12px -8px -12px 0",padding:"0 8px",background:"none",border:"none",color:C.blue,fontFamily:"inherit",fontSize:12,fontWeight:700,cursor:"pointer",flexShrink:0}}>{open?"Show fewer":"+"+more+" more"}</button>:null}
    </div>
    {mine.length?<div style={{display:"flex",flexWrap:"wrap",gap:6}}>{(open?mine:mine.slice(0,SHOWN)).map(function(k){/* The part in brackets ("cams & nuts") is for the profile's own list; the card has room for the name. */return <span key={k} style={{fontSize:12,fontWeight:600,color:C.text,background:C.blueBg,border:"1px solid "+C.blueDim,borderRadius:8,padding:"4px 8px"}}>{(labels[k]?.label||k).replace(/\s*\(.*\)$/,"")}</span>;})}</div>
      :<div style={{fontSize:12,color:failed&&!read?C.amber:C.textSub,lineHeight:1.45}}>{failed&&!read?"Couldn’t load their skills.":"None listed yet. Ask before you climb together."}</div>}
  </div>;
}
