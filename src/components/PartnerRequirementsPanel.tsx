import Head from "./Head.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import { SKILLS, skillKeyOf } from "../../ClimbMatchCore.jsx";
import { requiredSkillKeys, splitSkillList, hasPartnerRequirements } from "../../lib/requiredSkills.js";
import type ActionIconType from "./ActionIcon.tsx";
import SkillGuideLink from "./SkillGuideLink.tsx";
import EditIconButton from "./EditIconButton.tsx";
import { SectionFlag } from "../../lib/confidence.jsx";

export interface PartnerRequirementsPanelProps {
  route: { partnerRequirements?: { experienceLevel?: string | null; fitnessSpec?: string | Record<string, string | number> | null; requiredSkills?: string[] | string | null; approachTime?: string | null } | null; skills?: ReadonlyArray<string> | null };
  C: typeof Palette;
  ActionIcon: typeof ActionIconType;
  /** The viewer's profile skills (labels, as profiles.skills stores them). Omitted = no "Your skills" comparison. */
  mySkills?: ReadonlyArray<string> | null;
  /** Opens the route edit sheet at What a partner needs. The edit sheet offers it on every discipline (lib/fieldScope.js), so the card that shows it carries its pencil. Omitted = no pencil. */
  onEdit?: (() => void) | null;
  /** The heading. On a peak route's Overview it reads "What it takes" (the panel answers what the climb asks of YOU); Find keeps the default. */
  title?: string;
}

/* A stored FIELD NAME is not words (owner check 2026-11-18): Baker's North Ridge printed "packWeight: 35-45 lb" in Fitness specs.
   A spec stored as fields gets one line per field under a readable label (packWeight -> Pack weight, hiking -> Hiking), and a
   camelCase label written inside a plain-text spec is turned into words the same way. */
export function fieldLabel(k: string): string { const w = String(k).replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase(); return w ? w.charAt(0).toUpperCase() + w.slice(1) : k; }
export function fitnessText(t: string): string { return String(t).replace(/\b([a-z]+[A-Z][A-Za-z]*):/g, function (_m: string, k: string) { return fieldLabel(k) + ":"; }); }

export default function PartnerRequirementsPanel({route, C, ActionIcon, mySkills, onEdit, title}: PartnerRequirementsPanelProps) {
  const LBL={fontSize:10,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.6}; /* = core's SUB_LABEL, from this panel's own C prop */
  /* NOTHING ON FILE still draws the card, with the way to add it (owner note 2026-12-25: "when we don't have data ... we
     still need to show the sections so users can add the missing info"). It returned null, so one in four mountain
     routes had no WHAT IT TAKES and nothing said the edit sheet takes it. No `onEdit` (a guard, a printed sheet) = nothing. */
  if (!route.partnerRequirements || !hasPartnerRequirements(route.partnerRequirements)) return onEdit ? <div data-partner-req-empty="1" style={{marginBottom:12,padding:"12px 0 16px",borderBottom:"1px solid "+C.borderLight}}><Head C={C} style={{marginBottom:8}}><span style={{display:"inline-flex",alignItems:"center",gap:8}}><ActionIcon name="partners" size={14} color={C.text}/>{title?title.toUpperCase():"PARTNER REQUIREMENTS"}</span></Head><div style={{fontSize:12,color:C.textMuted,lineHeight:1.55}}>{title?"Nothing says yet what experience, fitness or skills this climb asks for.":"Nothing says yet what a partner needs for this climb: experience, fitness, skills."}</div><button onClick={onEdit} style={{display:"block",marginTop:1,minHeight:24,padding:"4px 0",border:"none",background:"none",color:C.blue,fontSize:12,fontWeight:700,cursor:"pointer",textAlign:"left"}}>Add what you know →</button></div> : null;
  const {experienceLevel, fitnessSpec, approachTime} = route.partnerRequirements;
  /* A list on every stored row, a string after a climber's edit typed before the sheet split it: one reader (lib/requiredSkills.js). */
  const requiredSkills = splitSkillList(route.partnerRequirements.requiredSkills);
  /* The required-skills prose held up against the viewer's profile (owner, 2026-11-14). The phrases stay as written
     above; this only names the profile skills they plainly ask for (lib/requiredSkills.js), plus the seed routes'
     `skills` keys, and says which are on your profile. SKILLS is read HERE, at render time, never at module scope
     (check:no-module-scope-core-reads). No `mySkills` (a guard rendering the panel bare) = no comparison. */
  const SKILL_TABLE: Record<string, { label: string }> = SKILLS;
  const keys = requiredSkillKeys(requiredSkills);
  for (const s of route.skills || []) { const k = skillKeyOf(s); if (k && !keys.includes(k)) keys.push(k); }
  const mine = new Set((mySkills || []).map(skillKeyOf).filter((k): k is string => !!k));
  const have = keys.filter(k => mine.has(k)), lack = keys.filter(k => !mine.has(k));
  const skillRow = (label: string, ks: string[], color: string) => ks.length ? <div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginTop:3}}><span style={{fontWeight:700,color}}>{label}</span> {ks.map((k, i) => { const name = SKILL_TABLE[k] ? SKILL_TABLE[k].label : k; return <span key={k}>{i ? " · " : ""}<SkillGuideLink skillKey={k} label={"Guide: "+name}>{name}</SkillGuideLink></span>; })}</div> : null;
  const skillCheck = mySkills && keys.length ? <div style={{marginBottom:12}}><div style={{...LBL,marginBottom:1}}>Your skills</div>{skillRow("On your profile:", have, C.green)}{skillRow(have.length ? "Not on your profile yet:" : "None of these are on your profile yet:", lack, C.amber)}</div> : null;
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px",marginBottom:12}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:12}}><Head C={C} style={{marginBottom:0}}><span style={{display:"inline-flex",alignItems:"center",gap:8}}><ActionIcon name="partners" size={14} color={C.text}/>{title?title.toUpperCase():"PARTNER REQUIREMENTS"}</span></Head><span style={{display:"inline-flex",alignItems:"center",flexShrink:0}}>{onEdit?<EditIconButton onClick={onEdit} title={title?"Edit what it takes":"Edit partner requirements"}/>:null}<SectionFlag title={title?title.toUpperCase():"PARTNER REQUIREMENTS"} k="partnerRequirements"/></span></div>{experienceLevel?<div style={{marginBottom:12}}><div style={{...LBL,marginBottom:2}}>Experience level</div><div style={{fontSize:13,color:C.textSub}}>{experienceLevel}</div></div>:null}{fitnessSpec?<div style={{marginBottom:12}}><div style={{...LBL,marginBottom:2}}>Fitness specs</div>{typeof fitnessSpec==="string"?<div style={{fontSize:13,color:C.textSub}}>{fitnessText(fitnessSpec)}</div>:<div style={{fontSize:13,color:C.textSub,lineHeight:1.5}}>{Object.entries(fitnessSpec).filter(([,v])=>v!=null&&String(v).trim()!=="").map(([k,v])=><div key={k}><span style={{fontWeight:700,color:C.text}}>{fieldLabel(k)}</span>{" "+fitnessText(String(v))}</div>)}</div>}</div>:null}{requiredSkills&&requiredSkills.length?<div style={{marginBottom:12}}><div style={{...LBL,marginBottom:3}}>Required skills</div>{/* A LIST, not chips (audit 2026-11-26): 828 of the 2,145 stored phrases run past 60 characters (up to 224), so a "chip" held a wrapped sentence. One phrase per line reads as what it is. */}<ul style={{margin:0,paddingLeft:16}}>{requiredSkills.map(s=><li key={s} style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:3}}>{s}</li>)}</ul></div>:null}{skillCheck}{approachTime?<div><div style={{...LBL,marginBottom:2}}>Approach time</div><div style={{fontSize:13,color:C.textSub}}>{approachTime}</div></div>:null}</div>;
}
