import { useState, type CSSProperties, type ReactNode } from "react";
import { SkillGuideSheet } from "../../lib/lazyScreens.js";
import { hasSkillGuide } from "../../lib/skillGuideKeys.js";

export interface SkillGuideLinkProps {
  /** A SKILLS key. A skill with no guide draws `children` as plain text, with nothing to tap. */
  skillKey?: string;
  /** The words to draw (the skill's label). */
  children: ReactNode;
  /** The accessible name, e.g. "Guide: Crevasse rescue". */
  label: string;
  style?: CSSProperties;
}

/* A tappable skill name that opens its card (SkillGuideSheet). It keeps its own open state, so any surface that
   names a skill (a profile, the route's Partners panel) can offer the guide without threading state through App. */
export default function SkillGuideLink({skillKey, children, label, style}: SkillGuideLinkProps){
  const [open, setOpen] = useState(false);
  /* Asked of the small key list, not of the cards: their text (lib/skillGuides.js) arrives with the sheet, which loads on the tap. */
  if (!hasSkillGuide(skillKey)) return <span style={style}>{children}</span>;
  return <><button type="button" aria-label={label} onClick={() => setOpen(true)} style={{background:"none",border:"none",padding:0,font:"inherit",color:"inherit",textDecoration:"underline",textUnderlineOffset:2,cursor:"pointer",...style}}>{children}</button>{open ? <SkillGuideSheet skillKey={skillKey} onClose={() => setOpen(false)}/> : null}</>;
}
